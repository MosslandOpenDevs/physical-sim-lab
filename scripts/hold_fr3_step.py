"""Rescore paired FR3 simulations at different wall-gap thresholds."""

import argparse
import csv
import io
import json
from pathlib import Path

import numpy as np

from fr3_step_runtime import DATA, PHYSICS, Experiment, sha

THRESHOLDS = [-50, -10, -5, -1, 0, 1, 5, 10, 50, 100]


def ordered(raw):
    return list(csv.DictReader(io.StringIO(raw.decode())))


def rerun(name, output):
    raw = (DATA / "native" / (name+".csv")).read_bytes()
    audit = json.loads((DATA/"native/checks.json").read_text())
    if sha(raw) != audit["runs"][name]["sha256"]:
        raise ValueError("Native table mismatch")
    rows = ordered(raw)
    robot = Experiment(PHYSICS[name])
    metrics = np.empty((len(rows), 2), dtype="<f8")
    last = None
    for i, row in enumerate(rows):
        fixture = tuple(float(row[k]) for k in ("clearanceMm", "timeMs", "dxMm", "dyMm"))
        if fixture != last:
            robot.observe(fixture)
            last = fixture
        samples = {}
        result = robot.finish([float(row["shiftX"]), float(row["shiftY"])], samples=samples)
        if result["depthMm"] != float(row["depthMm"]) or result["held"] != (row["held"] == "true"):
            raise ValueError("Native command replay mismatch")
        depth = min(samples["depthMm"])
        gap = min(samples["gapMm"]) if None not in samples["gapMm"] else float("nan")
        if result["held"] != (depth >= 24 and gap >= 0):
            raise ValueError("Invalid scoring samples")
        metrics[i] = depth, gap
        if i % 512 == 511:
            print(name, i+1, len(rows), flush=True)
    (output / ("native-"+name+".f64")).write_bytes(metrics.tobytes())
    print(name, len(rows), "ok")


def report(folder, output):
    checks = json.loads((DATA/"native/checks.json").read_text())
    info = dict(study=checks["study"], modelSha256=checks["modelSha256"], scenarios={},
                columns=["minDepthMm", "minGapMm"], dtype="<f8", engines=["wasm", "native"],
                thresholdUm=THRESHOLDS, missingGap="NaN", startTime=3.8, samplePeriod=.002, samples=101)
    blocks = []
    for name in PHYSICS:
        chunk = checks["runs"][name]
        labels = []
        for sub, source in [("", "wasmSha256"), ("native", "sha256")]:
            raw = (DATA/sub/(name+".csv")).read_bytes()
            if sha(raw) != chunk[source]:
                raise ValueError("Threshold data source mismatch")
            labels.append(np.array([row["held"] == "true" for row in ordered(raw)]))
        x = np.stack([np.fromfile(folder/(engine+"-"+name+".f64"), dtype="<f8").reshape(chunk["rows"], 2)
                      for engine in info["engines"]])
        if not np.isfinite(x[:, :, 0]).all() or not np.isfinite(x[:, :, 1][x[:, :, 0] >= 24]).all():
            raise ValueError("Missing qualifying sample")
        counts = []
        for um in THRESHOLDS:
            held = (x[:, :, 0] >= 24) & (x[:, :, 1] >= um/1000)
            if um == 0 and not np.array_equal(held, np.stack(labels)):
                raise ValueError("Baseline changed")
            a, b = held
            counts.append(dict(um=um, wasm=int(a.sum()), native=int(b.sum()),
                               wasmOnly=int((a & ~b).sum()), nativeOnly=int((b & ~a).sum())))
        info["scenarios"][name] = dict(byteOffset=sum(map(len, blocks)), shape=list(x.shape), counts=counts,
                                       nativeSha256=chunk["sha256"], wasmSha256=chunk["wasmSha256"])
        blocks.append(x.astype("<f8").tobytes())
    raw = b"".join(blocks)
    info["sha256"] = sha(raw)
    output.mkdir(parents=True, exist_ok=True)
    (output/"hold.bin").write_bytes(raw)
    (output/"hold.json").write_text(json.dumps(info, indent=2)+"\n")
    print(info["sha256"], len(raw))


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("scenario", choices=[*PHYSICS, "report"])
    cli.add_argument("folder", type=Path, help="Directory containing the intermediate files")
    cli.add_argument("--output", type=Path, default=DATA, help="Destination for the combined report")
    args = cli.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    if args.scenario == "report":
        report(args.folder, args.output)
    else:
        rerun(args.scenario, args.folder)


if __name__ == "__main__":
    main()
