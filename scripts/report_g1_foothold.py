"""Replay the fitted G1 support predictors and compare them to every native outcome.

Each probability is compared to the 48 binary observations at that placement.
The per-placement error uses their mean. AUROC awards half credit for ties.
"""

import argparse
import csv
import io
import json
import math
from pathlib import Path

import numpy as np
import torch

from g1_foothold import (NAME, DATA, MODES, DT, DRAWS, FIELDS, NOMINAL, TERRAINS, STATES,
                         ANGLES, sites, heights, features, sha)
from prepare_g1_foothold import records
from train_g1_foothold import mlp, SEEDS
from train_g1_sampling import PITCHES, resample


def checked(root, name, digest):
    content = (root / name).read_bytes()
    if sha(content) != digest:
        raise ValueError("Different source "+name)
    return content


def observation(g, pitch=None):
    p = sites(g)
    state = np.tile(NOMINAL, (len(p), 1))
    if pitch is None:
        return features(g, p, state)
    return resample(g, p, state, pitch)


@torch.no_grad()
def infer(root, layout):
    raw = np.vstack([observation(g) for g in TERRAINS])
    models = json.loads((root / "models.json").read_text())
    fitting = json.loads((root / "fitting.json").read_text())
    checked(root, "fitting.bin", fitting["sha256"])
    sampling = json.loads((root / "sampling.json").read_text())
    inputs = {p: np.vstack([observation(g, p) for g in TERRAINS]) for p in PITCHES}
    preds = {"Prior": np.full(len(raw), models["prior"]),
             "Coverage": np.mean(raw[:, :28] >= -.030, axis=1)}
    for family in (models, sampling):
        checked(root, "fitting.json", family["layoutSha256"])
        if (family["study"] != NAME or family["training"] != fitting["sha256"] or
                family["seeds"] != list(SEEDS) or family["epochs"] != 30):
            raise ValueError("Different model family")
        for key, spec in family["weights"].items():
            which = spec.get("pitch")
            params = family["inputs"][str(which)] if which else family
            mean = np.array(params["mean"], dtype=np.float32)
            scale = np.array(params["std"], dtype=np.float32)
            array = (inputs[which] if which else raw).astype(np.float32)
            x = torch.from_numpy(((array-mean)/scale).clip(-6, 6))
            if key.startswith("Height-"):
                x[:, 28:] = 0
            data = checked(root, spec["file"], spec["sha256"])
            floats = torch.from_numpy(np.frombuffer(data, dtype="<f4").copy())
            if key == "Linear":
                logits = x @ floats[:-1]+floats[-1]
            else:
                net = mlp(x.shape[1])
                if sum(p.numel() for p in net.parameters()) != len(floats):
                    raise ValueError("Incorrect network layout")
                torch.nn.utils.vector_to_parameters(floats, net.parameters())
                logits = net.eval()(x).flatten()
            preds[key] = logits.sigmoid().numpy()
    if len(preds) != 18 or len(raw) != layout["initial.bin"]["shape"][0]:
        raise ValueError("Missing probabilities")
    return {k: v.astype(np.float32).astype(np.float64) for k, v in preds.items()}


def measure(p, labels):
    """Proper score per draw and calibration over disjoint bins, at equal site weights."""
    y = labels.mean(axis=1)
    err = p-y
    brier = np.where(labels, (1-p[:, None])**2, p[:, None]**2).mean()
    if not np.isclose(brier, (err**2+y*(1-y)).mean(), atol=1e-12, rtol=0):
        raise ArithmeticError("Bad Brier decomposition")
    if not (np.isfinite(p).all() and np.all((p >= 0) & (p <= 1))):
        raise ValueError("Invalid probability")
    # Group ties in ascending score order. Count positive-negative pairs
    # without expanding every score into 48 repeated entries.
    _, inv = np.unique(p, return_inverse=True)
    good = np.bincount(inv, weights=labels.sum(1))
    bad = np.bincount(inv, weights=(~labels).sum(1))
    pairs = good.sum()*bad.sum()
    auc = np.dot(good, np.cumsum(bad)-.5*bad)/pairs if pairs else None
    bins, ece = [], 0.
    b = np.minimum((p*10).astype(int), 9)
    for j in range(10):
        mask = b == j
        bins.append([int(mask.sum()), float(p[mask].mean()), float(y[mask].mean())] if mask.any() else [0, None, None])
        ece += abs(err[mask].sum())/len(p)
    return dict(sites=len(p), held=int(labels.sum()), mean=float(p.mean()), brier=float(brier),
                mae=float(np.mean(np.abs(err))), auc=auc, ece=float(ece), bins=bins)


def compare(a, b):
    x, y = a == 0, b == 0
    return dict(trials=a.size, both=int((x & y).sum()), gained=int((~x & y).sum()),
                lost=int((x & ~y).sum()), neither=int((~x & ~y).sum()),
                changed=int((a != b).sum()))


def aliases(g, pitch, votes, shift):
    """Only compare equal heading and equal terrain with exactly equal measured heights."""
    locations = sites(g)
    grid = heights(g, locations, pitch).astype("<f4")
    labels = votes.sum(-1)
    matches, examples = [], []
    count = np.zeros(grid.shape[0], dtype=bool)
    for i, row in enumerate(grid):
        keep = (locations[:i, 2] == locations[i, 2]) & np.all(grid[:i] == row, axis=1)
        for j in np.flatnonzero(keep):
            count[[i, j]] = True
            lo, hi = sorted([int(i), int(j)], key=lambda n: (labels[0, n], n))
            delta = (labels[:, hi]-labels[:, lo]).tolist()
            diff = (votes[:, hi] != votes[:, lo]).sum(-1).tolist()
            matches.append((delta[0], diff[0], -lo, -hi, delta[1], diff[1]))
    matches.sort(reverse=True)
    for a, b, i, j, c, d in matches[:8]:
        examples.append([shift-i, shift-j, a, b, c, d])
    return dict(sites=int(count.sum()), pairs=len(matches), different=sum(t[0] != 0 for t in matches),
                changed=sum(t[1] for t in matches), examples=examples)


def create(root, verify):
    def put(name, content):
        if verify:
            if (root/name).read_bytes() != content:
                raise ValueError("Different output "+name)
        else:
            (root/name).write_bytes(content)
        return sha(content)

    def table(name, data):
        stream = io.StringIO()
        csv.writer(stream, lineterminator="\n").writerows(data)
        return put(name, stream.getvalue().encode())

    layout = json.loads((root/"layout.json").read_bytes())
    spec = json.loads(checked(root, "rigs.json", layout["rigsSha256"]))
    if spec["study"] != NAME or spec["sites"] != 2588 or spec["rows"] != 993792:
        raise ValueError("Unexpected native protocol")
    flags = np.frombuffer(checked(root, "flags.bin", layout["flags.bin"]["sha256"]), dtype="u1")
    flags = flags.reshape(len(DT), len(MODES), spec["sites"], DRAWS)
    codes = np.where(flags & 1, 3, np.where(flags & 62, 2, np.where(flags & 64, 1, 0)))
    votes = codes[:, -1] == 0
    predictions = infer(root, layout)
    matrix = np.stack(list(predictions.values())).astype("<f4")
    report = dict(study=NAME, layoutSha256=sha((root/"layout.json").read_bytes()),
                  modelsSha256=sha((root/"models.json").read_bytes()),
                  samplingSha256=sha((root/"sampling.json").read_bytes()),
                  methods=list(predictions), dtype="<f4", shape=matrix.shape,
                  predictionsSha256=put("predictions.bin", matrix.tobytes()), metrics={}, sensitivity={},
                  outcomes={}, pairs={}, sampling={})
    support = [["site", "terrain", "yawDeg", "xMm", "yMm", "stepUs", "controller", "draws",
                "holds", "slides", "tips", "falls", "holdRate", "p95SlideMm", "p95PeakN", "example"]]
    estimates = [["site", "terrain", "yawDeg", "xMm", "yMm", "controller", "seed",
                  "probability", "observed", "absoluteError", "brier", "observed1ms", "absoluteError1ms"]]
    groups = {"all": slice(None)}
    for g, item in zip(TERRAINS, spec["terrains"], strict=True):
        name = g["name"]
        start, n = layout["offsets"][name], item["sites"]
        local = groups[name] = slice(start, start+n)
        report["sampling"][name] = {pitch: aliases(g, pitch, votes[:, local], start) for pitch in PITCHES}
        poses = sites(g)
        for j, us in enumerate(DT):
            rec = records(root, item, us)
            if not np.array_equal(rec[..., 0], codes[j, :, local]) or not np.array_equal(rec[..., 1], flags[j, :, local]):
                raise ValueError("Stored outcomes differ")
            threshold = math.ceil(.95*DRAWS)-1
            q = {field: np.sort(rec[..., FIELDS.index(field)], axis=2)[:, :, threshold]
                 for field in ["slideM", "peakN"]}
            for i, (x, y, yaw) in enumerate(poses):
                site = start+i
                values = [site, name, round(math.degrees(yaw)), round(1000*x), round(1000*y)]
                for k, mode in enumerate(MODES):
                    counts = np.bincount(codes[j, k, site], minlength=4)
                    other = k ^ 2  # ankle changed, same load torque
                    split = np.flatnonzero((codes[j, k, site] == 0) != (codes[j, other, site] == 0))
                    example = int(split[0]) if len(split) else 0
                    support.append([*values, us, mode, DRAWS, *counts, counts[0]/DRAWS,
                                    1000*float(q["slideM"][k, i]), float(q["peakN"][k, i]), example])
                if j == 0:
                    measured = votes[:, site].mean(-1)
                    for key, p in predictions.items():
                        controller, _, seed = key.partition("-")
                        diff = abs(p[site]-measured)
                        brier = ((p[site]-votes[0, site])**2).mean()
                        estimates.append([*values, controller, seed, p[site], measured[0], diff[0], brier,
                                          measured[1], diff[1]])
    for name, part in groups.items():
        report["metrics"][name] = {us: {key: measure(p[part], votes[j, part]) for key, p in predictions.items()}
                                   for j, us in enumerate(DT)}
        report["sensitivity"][name] = {mode: compare(*codes[:, k, part]) for k, mode in enumerate(MODES)}
        report["outcomes"][name] = {us: {mode: np.bincount(codes[j, k, part].ravel(), minlength=len(STATES)).tolist()
                                         for k, mode in enumerate(MODES)} for j, us in enumerate(DT)}
        report["pairs"][name] = {us: {MODES[a]+"-"+MODES[b]: compare(codes[j, a, part], codes[j, b, part])
                                      for a, b in [(0, 1), (2, 3), (0, 2), (1, 3)]} for j, us in enumerate(DT)}
    if len(estimates) != 46585 or len(support) != 20705:
        raise ValueError("Unexpected table size")
    report["tables"] = {"estimates.csv": table("estimates.csv", estimates), "support.csv": table("support.csv", support)}
    digest = put("report.json", (json.dumps(report, separators=(",", ":"), allow_nan=False)+"\n").encode())
    print(digest)
    for key, result in report["metrics"]["all"][2000].items():
        print(key, *(round(result[k], 6) for k in ("brier", "mae", "auc", "ece")))
    for pitch in PITCHES:
        values = [s[pitch] for s in report["sampling"].values()]
        print(pitch, *(sum(t[k] for t in values) for k in ("sites", "pairs", "different", "changed")))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path, default=DATA, nargs="?")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    create(args.data, args.verify)
