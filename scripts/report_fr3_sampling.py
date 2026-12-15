"""Audit the FR3 substep records and quantify the sensitivity of sampled load peaks."""
import argparse
import csv
import json
from pathlib import Path

from report_fr3_shapes import p95, read
from shape_protocol import BLOCKS, SITE, sha, stamp, write_json


def compare(root):
    data, refs, meta = read(root)
    rows = {r["id"]: r for r in (*data.values(), *refs.values())}
    dense = json.loads((root/"sampling.json").read_bytes())
    assert all(dense[k] == v for k, v in stamp().items())
    assert all(dense["commandSource"][k] == meta["files"][k]["sha256"] for k in ("runs.csv", "references.csv"))
    assert sha((root/"sampling.csv").read_bytes()) == dense["samplingSha256"]
    with (root/"sampling.csv").open(encoding="utf-8", newline="") as f:
        raw = list(csv.DictReader(f))
    assert len(raw) == dense["rows"] == len(rows) and {r["id"] for r in raw} == set(rows)
    out = []
    for x in raw:
        r = rows[x["id"]]
        assert (x["packet"], x["integrationUs"]) == (r["packet"], r["integrationUs"])
        us = int(x["integrationUs"])
        assert us in (250, 500, 2000) and int(x["samples"]) == 1+200000//us
        assert 0 <= int(x["denseSeated"]) <= int(x["samples"])
        held = int(x["denseSeated"]) == int(x["samples"])
        assert x["denseHeld"] == str(int(held))
        assert (r["outcome"] == "held") == (
            float(x["minDepthMm"]) >= 24 and x["minGapMm"] != "" and float(x["minGapMm"]) >= 0)
        assert held == (float(x["denseDepthMm"]) >= 24 and x["denseGapMm"] != "" and float(x["denseGapMm"]) >= 0)
        assert float(x["denseDepthMm"]) <= float(x["minDepthMm"])+1e-10
        if x["minGapMm"]:
            assert abs(float(x["minGapMm"])-r["holdGapMm"]) < 1e-10
        if x["denseGapMm"]:
            assert float(x["denseGapMm"]) <= float(x["minGapMm"])+1e-10
        diff = float(x["wallPeakN"])-r["peakContactN"]
        assert diff >= -1e-9 and float(x["wristPeakN"]) >= r["peakWristN"]-1e-9
        if r["firstContactMs"] is not None:
            assert int(x["firstUs"]) <= r["firstContactMs"]*1000
        for key in ("peakUs", "firstUs"):
            if x[key]:
                assert 0 <= int(x[key]) < 4000000 and int(x[key]) % us == 0
        if us == 2000:
            assert abs(diff) < 1e-9 and abs(float(x["impulseNs"])-r["contactImpulseNs"]) < 1e-8
        out.append((r, x, diff, held != (r["outcome"] == "held")))

    def select(items):
        r, x, d, _ = max(items, key=lambda t: t[2])
        return dict(records=len(items), disagreedHolds=sum(v[3] for v in items),
                    over1N=sum(v[2] > 1 for v in items), over10N=sum(v[2] > 10 for v in items),
                    p95DifferenceN=p95([v[2] for v in items]), maxDifferenceN=d,
                    example=dict(id=r["id"], controlPeakN=r["peakContactN"], controlPeakMs=r["peakContactMs"],
                                 densePeakN=float(x["wallPeakN"]), densePeakUs=int(x["peakUs"])) if d > 1e-9 else None)

    tables = {}
    for block in BLOCKS:
        group = [item for item in out if item[0]["block"] == block]
        learned = [v for v in group if "policy" in v[0]]
        tables[block] = dict(learned=select(learned), clean=select([v for v in learned if v[0]["freezeMs"] == "0"]),
                             references=select([v for v in group if "reference" in v[0]]))
    return dict(**dense, blocks=tables)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, nargs="?", default=SITE/"data")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--check", type=Path)
    args = parser.parse_args()
    result = compare(args.folder)
    for b, items in result["blocks"].items():
        for key, r in items.items():
            print(b, key, r["records"], r["disagreedHolds"], r["over1N"], r["over10N"],
                  round(r["p95DifferenceN"], 4), round(r["maxDifferenceN"], 4))
    if args.out:
        write_json(args.out, result)
    if args.check:
        assert result == json.loads(args.check.read_bytes())
