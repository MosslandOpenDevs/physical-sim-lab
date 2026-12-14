"""Resolution comparison with identical input size, weights at epoch zero and update count."""

import argparse
from functools import partial
import json
from pathlib import Path

import numpy as np
import torch

from g1_foothold import NAME, heights, sha
from train_g1_foothold import SEEDS, EPOCHS, BATCH, WIDTHS, read_fit, fit_mlp, binary

PITCHES = (40, 20, 10)
DIMS = 25*13+5


def interpolate(values, stride, axis):
    n = values.shape[axis]
    x = np.arange((n-1)*stride+1, dtype=np.float64)/stride
    lo, hi = x.astype(int), np.minimum(x.astype(int)+1, n-1)
    shape = [1, 1, 1]
    shape[axis] = len(x)
    fraction = (x-lo).reshape(shape)
    return np.take(values, lo, axis=axis)*(1-fraction)+np.take(values, hi, axis=axis)*fraction


def resample(g, pose, velocity, pitch):
    values = heights(g, pose, pitch).reshape(len(pose), 240//pitch+1, 120//pitch+1)
    stride = pitch//10
    grid = interpolate(interpolate(values, stride, 1), stride, 2)
    if grid.shape[1:] != (25, 13) or not np.array_equal(grid[:, ::stride, ::stride], values):
        raise ValueError("Height grid mismatch")
    return np.column_stack((grid.reshape(len(grid), -1), velocity))


def train(source, output):
    root = output/"weights"
    root.mkdir(exist_ok=True, parents=True)
    info = dict(study=NAME, widths=[DIMS, *WIDTHS[1:]], seeds=SEEDS, epochs=EPOCHS, batch=BATCH,
                torch=str(torch.__version__), numpy=np.__version__, pitches=list(PITCHES), inputs={}, weights={},
                layoutSha256=sha((source/"fitting.json").read_bytes()))
    for pitch in PITCHES:
        raw, fit, labels, layout = read_fit(source, partial(resample, pitch=pitch), DIMS)
        info["training"] = layout["sha256"]
        mean = raw[fit].mean(0).astype(np.float32)
        scale = raw[fit].std(0).astype(np.float32)
        scale[scale < 1e-6] = 1
        x = torch.from_numpy(((raw.astype(np.float32)-mean)/scale).clip(-6, 6))
        y = torch.from_numpy(labels)
        info["inputs"][pitch] = dict(mean=mean.tolist(), std=scale.tolist(),
                                     validationInputs=raw[~fit][:16].tolist())
        del raw
        for seed in SEEDS:
            kind = "Pitch"+str(pitch)
            key = kind+"-"+str(seed)
            arrays, curve, examples = fit_mlp(x, y, fit, kind, seed)
            info["weights"][key] = {**binary(root, key.lower(), arrays), "pitch": pitch,
                                    "curve": curve, "examples": examples}
    (output/"sampling.json").write_text(json.dumps(info, indent=2, allow_nan=False)+"\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    train(args.source, args.output)
