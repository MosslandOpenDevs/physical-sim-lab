"""Independent, load-paired Brier scores for mixtures of G1 scan errors.

Read the frozen predictions and support flags. No training or simulation.
The 48 columns are reused across sites, scan offsets and methods.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path

import numpy as np


DATA = Path(__file__).resolve().parents[1]/"web/public/robots/foothold/data"
SITES = 2588
SEEDS = [1731, 17, 37]
PITCHES = [40, 20, 10]
RINGS = [0, 10, 20]


def load(name, digest=None):
    raw = (DATA/name).read_bytes()
    if digest and digest != sha256(raw).hexdigest():
        raise ValueError(name)
    return json.loads(raw) if name.endswith(".json") else raw


def results():
    report = load("registration.json")
    meta = load("report.json", report["reportSha256"])
    layout = load("layout.json", meta["layoutSha256"])
    rigs = load("rigs.json", layout["rigsSha256"])
    if report["seeds"] != SEEDS or report["pitches"] != PITCHES or rigs["modes"][3] != "AnkleUpright":
        raise ValueError("Study protocol changed")
    estimates = np.frombuffer(load("registration.bin", report["dataSha256"]), "<f4").astype(float)
    estimates = estimates.reshape(3, 25, 3, SITES)
    flags = np.frombuffer(load("flags.bin", report["flagsSha256"]), "u1").reshape(2, 4, SITES, 48)
    offsets = np.max(np.abs(report["offsetsMm"]), axis=1)
    group = np.concatenate([np.full(item["sites"], item["name"]) for item in rigs["terrains"]])
    if [sum(offsets == r) for r in RINGS] != [1, 8, 16] or len(group) != SITES:
        raise ValueError("Expected three groups of offsets")
    # Direct squared errors for each binary trial. Avoid treating fractional
    # observed support as if it were a binary outcome.
    table = {}
    for index, us in enumerate(rigs["dtUs"]):
        truth = flags[index, 3] == 0
        for i, pitch in enumerate(PITCHES):
            for j, seed in enumerate(SEEDS):
                for r in RINGS:
                    guesses = estimates[i, offsets == r, j]
                    errors = np.square(guesses[:, :, None]-truth).mean(axis=0)
                    scores = {name: errors[group == name].mean(axis=0) for name in np.unique(group)}
                    scores["terrains"] = np.mean(list(scores.values()), axis=0)
                    scores["sites"] = errors.mean(axis=0)
                    if us == 2000:
                        expected = report["aggregates"][f"Pitch{pitch}-{seed}"][str(r)]["brier"]
                        np.testing.assert_allclose(scores["sites"].mean(), expected, atol=1e-12, rtol=0)
                    for region, values in scores.items():
                        table[f"{us}/{region}/{seed}/{pitch}/{r}"] = values.tolist()
    if len(table) != 486:
        raise ValueError("Incomplete sensitivity table")
    return table


def show(table):
    for region in ("sites", "terrains"):
        for us in [2000, 1000]:
            for seed in SEEDS:
                scores = np.array([[table[f"{us}/{region}/{seed}/{p}/{r}"] for r in RINGS] for p in PITCHES])
                for group, weights in [("aligned", [1, 0, 0]), ("10 mm", [0, 1, 0]), ("20 mm", [0, 0, 1]),
                                       ("all", [1/25, 8/25, 16/25])]:
                    by_draw = np.einsum("ijk,j->ik", scores, weights)
                    means = by_draw.mean(axis=-1)
                    best, second, _ = np.argsort(means)
                    loss = by_draw[second]-by_draw[best]
                    leave_one = (loss.sum()-loss)/47
                    winners = (by_draw.sum(axis=1)[:, None]-by_draw).argmin(axis=0)
                    print(region, us, seed, group, *(round(x, 7) for x in means),
                          PITCHES[best], int((winners == best).sum()), round(loss.mean(), 7),
                          round(leave_one.min(), 7), round(leave_one.max(), 7))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Write the per-load scores to JSON")
    args = parser.parse_args()
    table = results()
    show(table)
    if args.output:
        args.output.write_text(json.dumps(table, sort_keys=True, separators=(",", ":"))+"\n", encoding="utf8")
