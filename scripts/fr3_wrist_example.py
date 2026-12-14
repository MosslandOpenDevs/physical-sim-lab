"""Run 'python fr3_wrist_example.py' inside the unzipped kit with NumPy installed.

Change fit() and propose() to try a new predictor. Keep the input contract
and evaluation order intact. Open commands.json locally at
https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#practice
"""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

TRAIN = "67bf2f12fb3744db94a9457a6f95e62c3009218d03841295af9cb50618557626"
INPUTS = "7c46f2032857138724b59efa41709ee27a043878a5cda5ea766b884a1c7c7b01"
CASES = {"full": (25, 0), "tail": (20, 5), "middle": (8, 7), "long": (17, 8)}


def fit(data):
    """4,608 training rows. Columns 0..149 contain 25 readings, each Fx, Fy,
    Fz (N), Tx, Ty, Tz (N mm). Column 150 is side clearance (mm).
    Columns 151 and 152 are the ideal X and Y corrections in mm.
    """
    x, y = data[:, :151], data[:, 151:]
    mean, std = x.mean(0), x.std(0)
    std[std < 1e-6] = 1
    z = ((x-mean)/std).clip(-6, 6)
    offset = y.mean(0)
    # Ridge regression, L2 penalty 0.01 on the mean squared loss.
    w = np.linalg.solve(z.T @ z + (len(x)*.01)*np.eye(z.shape[1]), z.T @ (y-offset))
    return mean, std, w, offset


def propose(model, readings, clearance_mm):
    """A single wrist history (25, 6), from 1.88 to 2.12 s in 10 ms steps,
    and the known side clearance. Return one (dx, dy) correction in mm.
    The model gets no grid index, outage flag, contact time or target.
    """
    mean, std, weights, offset = model
    x = np.append(readings, clearance_mm)
    return ((x-mean)/std).clip(-6, 6) @ weights + offset


def read(path, checksum, shape):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != checksum:
        raise ValueError(f"Unexpected input file {path.name}")
    return np.frombuffer(data, dtype="<f4").reshape(shape).astype(np.float64)


def commands(directory):
    model = fit(read(directory/"train.f32", TRAIN, (4608, 153)))
    x = read(directory/"inputs.f32", INPUTS, (1024, 151))
    results = {}
    for name, (start, length) in CASES.items():
        pairs = results[name] = []
        for row in x:
            values = row[:150].reshape(25, 6).copy()
            if length:
                values[start:start+length] = values[start-1]
            pair = np.asarray(propose(model, values, float(row[150])), dtype=np.float64)
            if pair.shape != (2,) or not np.isfinite(pair).all():
                raise ValueError("propose() must return two finite numbers")
            pairs.append(pair.clip(-5, 5).round(6).tolist())
    return {"format": "fr3-wrist-commands-v1", "inputs": INPUTS, "commands": results}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path(__file__).resolve().parent)
    parser.add_argument("--out", type=Path, default=Path("commands.json"))
    args = parser.parse_args()
    args.out.write_text(json.dumps(commands(args.data), separators=(",", ":"), allow_nan=False)+"\n",
                        encoding="utf-8")
    print(f"Wrote {args.out} with 4 x 1,024 XY corrections in mm")
