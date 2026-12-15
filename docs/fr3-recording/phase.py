"""Read one trajectory on eight different 2 ms clocks. Never change a command.

Optional native regeneration for the FR3 recording study. Output a row of per-phase maxima
for each primary trial without a wrist freeze plus the entire highlighted force
trace. Selection is retrospective. No new trials enter the study score.
"""
import argparse
import csv
import multiprocessing as mp
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from shape_protocol import SITE, N, sha
from study_fr3_sampling import Instrument

EXAMPLE = "primary-square-400--3200-0-17-straight-both"
RIG = None


def trials(group):
    global RIG
    if RIG is None:
        torch.set_num_threads(1)
        RIG = Instrument(250)
    first = group[0][0]
    RIG.observe(first["family"], float(first["clearanceMm"]), float(first["xMm"]), 0, "probe")
    records, trace = [], None
    for row, sampled in group:
        dense = RIG.dense(row)
        if (str(dense["peakUs"] or "") != sampled["peakUs"] or
                abs(dense["wallPeakN"] - float(sampled["wallPeakN"])) > 1e-7):
            raise ValueError("Original peak changed: " + row["id"])
        blocks = RIG.dense_force.reshape(N, 8)
        assert np.isfinite(blocks).all() and blocks.min() >= 0
        peak = blocks[:-1].argmax(axis=0)
        for j in range(8):
            n = int(peak[j])
            maximum = float(blocks[n, j])
            # Store the very last 2 ms separately. This lets a reader
            # remove the same terminal interval from all eight clocks.
            time_us = n * 2000 + j * 250 if maximum else ""
            records.append((row["id"], j * 250, time_us, maximum, float(blocks[-1, j])))
        if row["id"] == EXAMPLE:
            trace = [(t * 250, float(v)) for t, v in enumerate(RIG.dense_force)]
    return records, trace


def rows(name):
    with (SITE / "data" / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def generate(folder, workers):
    measured = {r["id"]: r for r in rows("sampling.csv")}
    packets = defaultdict(list)
    for row in rows("runs.csv"):
        if row["block"] == "primary" and row["freezeMs"] == "0":
            assert row["integrationUs"] == "250" and row["path"] == "probe"
            packets[row["packet"]].append((row, measured[row["id"]]))
    assert N == 2000 and len(packets) == 54 and all(len(p) == 12 for p in packets.values())
    folder.mkdir(parents=True, exist_ok=True)
    out, focus = [], []
    with mp.get_context("spawn").Pool(workers) as pool:
        for records, trace in pool.imap(trials, packets.values()):
            out.extend(records)
            if trace:
                focus.extend(trace)
    assert len(out) == 648 * 8 and len(focus) == N * 8
    for name, header, lines in [
        ("phases.csv", ["id", "phaseUs", "earlyPeakUs", "earlyPeakN", "lastN"], out),
        ("force.csv", ["us", "wallN"], focus),
    ]:
        path = folder / name
        with path.open("x", encoding="utf-8", newline="") as stream:
            writer = csv.writer(stream, lineterminator="\n")
            writer.writerow(header)
            writer.writerows(lines)
        print(name, len(lines), sha(path.read_bytes()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dest", type=Path, help="Folder for the two new CSV files")
    parser.add_argument("--workers", type=int, choices=range(1, 9), default=3)
    args = parser.parse_args()
    generate(args.dest, args.workers)
