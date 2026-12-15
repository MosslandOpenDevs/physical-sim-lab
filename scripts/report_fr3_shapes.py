"""Recalculate the held-out-socket tables from the two CSVs with Python alone."""
import argparse
import csv
import json
import math
import statistics
from collections import Counter
from itertools import product
from pathlib import Path

from shape_protocol import (BLOCKS, CLEARANCES, CONDITIONS, DEMOS, FAMILIES, SEEDS, SITE, SPEC,
                            case_id, fixtures, model_name, sha, stamp, verify_design, write_json)

OPTIONAL = {"gapMm", "holdGapMm", "firstContactMs", "peakContactMs"}
FLOAT = ("shiftXmm", "shiftYmm", "errorMm", "peakContactN", "peakRetryN", "peakWristN",
         "contactImpulseNs", "depthMm", "gapMm", "holdGapMm")
INT = ("firstContactMs", "peakContactMs", "seatedSamples", "heldMs")
METRICS = (*FLOAT, *INT, "outcome")
OBS = SPEC["freezeMs"]


def numeric(row):
    for key in (*FLOAT, *INT):
        if row[key] == "" and key in OPTIONAL:
            row[key] = None
            continue
        val = (float if key in FLOAT else int)(row[key])
        assert math.isfinite(val)
        row[key] = val
    assert max(abs(row["shiftXmm"]), abs(row["shiftYmm"])) <= 5
    assert 0 <= row["seatedSamples"] <= 101 and 0 <= row["heldMs"] <= 4000 and row["heldMs"] % 2 == 0
    assert row["peakContactN"] >= row["peakRetryN"] >= 0
    assert row["peakWristN"] >= 0 and row["contactImpulseNs"] >= 0
    assert (row["peakContactN"] > 0) == (row["peakContactMs"] is not None)
    for name in ["firstContactMs", "peakContactMs"]:
        if row[name] is not None:
            assert 0 <= row[name] < 4000 and row[name] % 2 == 0
    if row["peakContactN"]:
        assert row["firstContactMs"] <= row["peakContactMs"]
    assert math.isclose(row["errorMm"], math.hypot(float(row["xMm"])+row["shiftXmm"],
                                                   float(row["yMm"])+row["shiftYmm"]), abs_tol=1e-10)
    state = row["outcome"]
    if row["seatedSamples"] == 101:
        assert state == "held" and row["holdGapMm"] >= 0 and row["heldMs"] >= 200
    else:
        assert row["heldMs"] < 200 and state != "held"
    if row["depthMm"] < 24:
        assert state == "shallow"
    elif row["gapMm"] is None:
        assert state == "outside"
    elif row["gapMm"] < 0:
        assert state == "interference"
    else:
        assert state in ("late", "held") and row["seatedSamples"] > 0


def read(folder):
    meta = json.loads((folder/"evaluation.json").read_text(encoding="utf-8"))
    assert all(meta[k] == v for k, v in stamp().items()) and meta["dimensions"] == [216, 25, 20]
    data, references = {}, {}
    grid = list(product(BLOCKS, fixtures()))
    for name in ("runs.csv", "references.csv", "packets.f32"):
        path = folder/name
        info = meta["files"][name]
        assert path.stat().st_size == info["bytes"] and sha(path.read_bytes()) == info["sha256"]
        if name == "packets.f32":
            assert path.stat().st_size == math.prod(meta["dimensions"])*4
            continue
        with path.open(encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                block, family, c, x, y = (row["block"], row["family"], float(row["clearanceMm"]),
                                         float(row["xMm"]), float(row["yMm"]))
                key = (block, family, c, x)
                assert key[0] in BLOCKS and y == 0 and grid[int(row["packet"])] == (block, (family, c, x, y))
                assert int(row["packet"]) >= 0 and BLOCKS[block] == dict(integrationUs=int(row["integrationUs"]), path=row["path"])
                numeric(row)
                if name == "references.csv":
                    ref = row["reference"]
                    assert ref in SPEC["referenceCases"]
                    assert row["id"] == f"{block}-{family}-{round(c*1000)}-{round(x*1000):+05d}-{ref}"
                    assert row["shiftXmm"] == (-x if ref == "knownOffset" else 0) and row["shiftYmm"] == 0
                    assert (*key, ref) not in references
                    references[(*key, ref)] = row
                else:
                    demo, signals = row["demo"], row["signals"]
                    seed, freeze = int(row["seed"]), int(row["freezeMs"])
                    assert (demo, signals) in CONDITIONS and seed in SEEDS and freeze in OBS
                    assert row["policy"] == model_name(family, demo, signals, seed)
                    assert row["id"] == case_id(*key, freeze, seed, demo, signals)
                    k = (*key, seed, freeze, demo, signals)
                    assert k not in data
                    data[k] = row
    assert len(data) == meta["evaluations"] == 5184 and len(references) == meta["referenceRuns"] == 432
    for (b, f, c, x, s, t, d, mode), row in data.items():
        if mode == "joints" and t:
            clean = data[b, f, c, x, s, 0, d, mode]
            assert all(clean[k] == row[k] for k in METRICS)
    return data, references, meta


def p95(seq):
    return sorted(seq)[math.ceil(.95*len(seq))-1]


def success(row):
    return row["outcome"] == "held"


def group(rows):
    return dict(n=len(rows), held=sum(map(success, rows)), outcomes=dict(sorted(Counter(
                row["outcome"] for row in rows).items())), medianHeldMs=statistics.median(
                r["heldMs"] for r in rows), p95ContactN=p95([r["peakContactN"] for r in rows]),
                p95WristN=p95([r["peakWristN"] for r in rows]),
                p95RetryN=p95([r["peakRetryN"] for r in rows]),
                medianErrorMm=statistics.median(r["errorMm"] for r in rows))


def paired(left, right):
    pairs = list(zip(left, right, strict=True))
    gains = sum(not success(a) and success(b) for a, b in pairs)
    losses = sum(success(a) and not success(b) for a, b in pairs)
    delta = [b["peakContactN"]-a["peakContactN"] for a, b in pairs]
    return dict(n=len(left), gains=gains, losses=losses, net=gains-losses,
                bothHeld=sum(success(a) and success(b) for a, b in pairs),
                bothFailed=sum(not success(a) and not success(b) for a, b in pairs),
                gainsWithHigherPeak=sum(not success(a) and success(b) and d > 1e-9
                                        for (a, b), d in zip(pairs, delta)),
                meanPeakDeltaN=statistics.mean(delta), p95PeakDeltaN=p95(delta))


def compare(data, block, freeze, trials):
    selected = {(demo, signals): [data[block, *p, freeze, demo, signals] for p in trials]
                for demo, signals in CONDITIONS}
    changes = {demo: paired(selected[demo, "joints"], selected[demo, "both"]) for demo in DEMOS}
    for demo in DEMOS:
        for a, b in zip(selected[demo, "joints"], selected[demo, "both"], strict=True):
            assert a["packet"] == b["packet"] and a["seed"] == b["seed"]
    interaction = changes["probe"]["net"]-changes["straight"]["net"]
    return dict(n=len(trials), conditions={f"{d}-{m}": group(rows) for (d, m), rows in selected.items()},
                wrist=changes, interaction=interaction, percentagePoints=100*interaction/len(trials))


def analyze(data, refs, meta):
    trials = [(f, c, x, seed) for (f, c, x, _), seed in product(fixtures(), SEEDS)]
    tables = {}
    for block in BLOCKS:
        results = {}
        for freeze in OBS:
            table = compare(data, block, freeze, trials)
            for name, index, levels in [("byFamily", 0, FAMILIES), ("byClearance", 1, CLEARANCES),
                                        ("bySeed", 3, SEEDS)]:
                sub = {str(val): compare(data, block, freeze, [p for p in trials if p[index] == val])
                       for val in levels}
                assert sum(entry["interaction"] for entry in sub.values()) == table["interaction"]
                table[name] = sub
            results[str(freeze)] = table
        results["frozenVsClean"] = {
            d: paired(*[[data[block, *p, t, d, "both"] for p in trials] for t in OBS]) for d in DEMOS}
        results["references"] = {
            ref: group([refs[block, f, c, x, ref] for f, c, x, _ in fixtures()]) for ref in SPEC["referenceCases"]}
        tables[block] = results
    return dict(**stamp(), files=meta["files"], fitsSha256=meta["fitsSha256"], blocks=tables)


def report(folder):
    verify_design()
    return analyze(*read(folder))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scores", nargs="?", type=Path, default=SITE/"data")
    parser.add_argument("--out", type=Path, help="Write the complete tables to a new JSON file")
    parser.add_argument("--check", type=Path, help="Match a saved table")
    args = parser.parse_args()
    result = report(args.scores)
    if args.out:
        write_json(args.out, result)
    if args.check:
        assert result == json.loads(args.check.read_text(encoding="utf-8"))
    print("block   freeze | straight -/+wrist | probe -/+wrist | contrast | family | seed")
    for name, tab in result["blocks"].items():
        for ms in map(str, OBS):
            t = tab[ms]
            print(f"{name:>7} {ms:>3} ms |", *[x["held"] for x in t["conditions"].values()],
                  "|", t["interaction"], "|", *[x["interaction"] for x in t["byFamily"].values()],
                  "|", *[x["interaction"] for x in t["bySeed"].values()])
        print("References out of 54", {k: v["held"] for k, v in tab["references"].items()})
