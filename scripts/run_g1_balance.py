"""Repeat each G1 pulse using a NumPy policy and native MuJoCo."""

import argparse
import csv
import json
from pathlib import Path
import subprocess

import mujoco
import numpy as np

from g1_runtime import CONFIG, DT, ROOT, Walker, load_model, rollout


def summarize(states):
    falls = np.flatnonzero(states[:, 2] < CONFIG["fallHeight"])
    velocity = states[round(CONFIG["warmup"]/DT):, 3]
    return {
        "fallTime": float(DT * falls[0]) if falls.size else None,
        "rmse": float(np.sqrt(np.mean((velocity - CONFIG["command"])**2))),
        "minHeight": float(np.min(states[:, 2])),
        "distance": float(states[-1, 0] - states[0, 0]),
        "drift": float(states[-1, 1] - states[0, 1]),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--substeps", type=int, choices=(1, 2, 4, 8), default=1)
    args = parser.parse_args()
    grid = json.loads(subprocess.check_output(
        ["node", "web/export-g1-balance.js", "--grid"], cwd=ROOT))
    if len(grid) != 4097:
        raise ValueError("Incomplete pulse grid")
    model = load_model()
    policy = Walker()
    print("Native MuJoCo", mujoco.__version__, "NumPy", np.__version__,
          "max policy fixture difference", policy.check(), flush=True)
    records = []
    for i, row in enumerate(grid):
        states = rollout(model, policy, row["pulse"], substeps=args.substeps)
        records.append({**row["fixture"], **summarize(states)})
        if i % 256 == 0:
            print(i, "of 4096", records[0] if i == 0 else "", flush=True)
    with args.output.open("w", newline="") as destination:
        writer = csv.DictWriter(destination, fieldnames=list(records[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(records)
    print("Substeps", args.substeps, "falls", sum(r["fallTime"] is not None for r in records[1:]))


if __name__ == "__main__":
    main()
