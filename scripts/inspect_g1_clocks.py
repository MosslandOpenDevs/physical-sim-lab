"""Recompute the native trajectory singled out by the runtime comparison."""

import argparse
import gzip
import json
from pathlib import Path
import subprocess
import tempfile
import numpy as np

from g1_foothold import DATA, DRAWS, FIELDS, native_compiler, sha
from inspect_g1_foot_contact import area
from run_g1_clocks import PERIODS, STUDY, inputs, checked

SITE, DRAW, MODE = 1947, 4, 4
DEST = DATA.parent/"clocks/data"


def inspect(folder, source, verify):
    layout, rigs, rows = inputs(source)
    us, period = PERIODS[MODE]
    terrain = next(g for g in rigs["terrains"] if layout["offsets"][g["name"]] <= SITE <
                   layout["offsets"][g["name"]]+g["sites"])
    item = "models/"+terrain["name"]+"-ankle.mjb"
    model = checked(source/item, terrain["files"][item])
    row = SITE*DRAWS+DRAW
    summary = json.loads((folder/"summary.json").read_bytes())
    file = f"physics-{us}-feedback-{period}.bin"
    records = checked(folder/file, summary["files"][file])
    history = gzip.decompress(checked(folder/"windows.bin.gz", summary["files"]["windows.bin.gz"]))
    with tempfile.TemporaryDirectory() as temp:
        runner = Path(temp)/"trace"
        native_compiler(runner)
        cmd = [runner, source/item, str(us/1e6), "1", "--hold-2ms", "--trace"]
        proc = subprocess.run(cmd, input=rows[row].astype("<f8").tobytes(), capture_output=True, check=True)
    result = np.frombuffer(proc.stdout, "<f8")
    expected = np.frombuffer(records, "<f4").reshape(-1, 14)[row]
    if not np.array_equal(result.astype("<f4"), expected):
        raise ValueError("Trace changed the drop")
    frames = []
    for i, line in enumerate(proc.stderr.splitlines()):
        x = list(map(float, line.split()))
        if len(x) != 17+3*int(x[15]) or abs(x[0]-us*i/1e6) > 1e-10:
            raise ValueError("Invalid trajectory")
        points = [x[j:j+3] for j in range(16, len(x)-1, 3)]
        if abs(area(points)-x[8]) > 1e-15:
            raise ValueError("Inconsistent triangle")
        if i and i % (period//us) and x[11:15] != frames[-1][5:9]:
            raise ValueError("Early update")
        frames.append([x[1:4], x[4:8], x[8], x[9], int(x[10]), *x[11:15], points, x[-1]])
    start = (MODE*len(rows)+row)*21
    if (len(frames) != 1201 or [f[4] for f in frames[-81::4]] != list(history[start:start+21])
            or max(f[-1] for f in frames) != result[12]):
        raise ValueError("Invalid observation times")
    output = dict(study=STUDY, site=SITE, draw=DRAW, mode=MODE, physicsUs=us, feedbackUs=period,
                  sourceSha256=summary["sourceSha256"], modelSha256=sha(model),
                  historySha256=summary["historySha256"], native=dict(zip(FIELDS, result.tolist())),
                  columns=["center", "quat", "area", "slideM", "flags", "pitchNm", "rollNm",
                           "torqueXNm", "torqueYNm", "points", "normalN"], frames=frames)
    raw = (json.dumps(output, allow_nan=False, separators=(",", ":"))+"\n").encode()
    file = folder/"trace.json"
    if verify:
        if file.read_bytes() != raw:
            raise ValueError("Trace differs")
    else:
        file.write_bytes(raw)
    print(SITE, DRAW, len(frames), frames[-1], sha(raw))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DATA)
    parser.add_argument("--output", type=Path, default=DEST)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    inspect(args.output, args.source, args.verify)
