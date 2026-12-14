"""Compare native closed-loop experiments with the archived WASM results."""

import argparse
import csv
import io
import json
import math
from pathlib import Path

import numpy as np
import torch

from fr3_step_runtime import DATA, MODEL, MODES, PHYSICS, SEEDS, Experiment, Policies, grid, sha


def parse(content):
    return list(csv.DictReader(io.StringIO(content.decode())))


def case(row):
    return tuple(float(row[k]) for k in ["clearanceMm", "timeMs", "dxMm", "dyMm"])


def compare(rows, native, windows, reference, policies, scenario):
    differences = {k: [] for k in ["shiftX", "shiftY", "peakN", "impulseNs", "depthMm", "marginMm", "errorMm"]}
    # Pair by exact fixture and policy, independently of any numeric closeness.
    faults = []
    counts = {}
    cross = []
    discrepancy = np.abs(reference.astype(np.float64)-windows.astype(np.float64))
    values = {
        "wristWindow": {
            "differentFloat32": int(np.count_nonzero(discrepancy)),
            "forceN": float(discrepancy[:, :, :3].max()),
            "torqueNmm": float(discrepancy[:, :, 3:].max()),
        },
        "missingMarginOnOneSide": 0,
    }
    frozen = scenario == "frozen"
    modes = MODES if frozen else ["Repeat", *MODES, "Oracle"]
    cursor = 0
    # Secondary sensitivity check, separate from the independent native rows.
    # Replay both correction vectors on the same native solver when holds differ.
    robot = None
    for i, fixture in enumerate(grid()):
        packet = policies.inputs(reference[i], fixture[0], frozen)
        for mode in modes:
            for seed in SEEDS if mode in MODES else (None,):
                a, b = rows[cursor], native[cursor]
                for item in (a, b):
                    if case(item) != fixture or item["controller"] != mode or item["seed"] != str(seed or ""):
                        raise ValueError("Mismatched trial")
                    if item["held"] not in ("true", "false") or item["seated"] not in ("true", "false"):
                        raise ValueError("Missing trial verdict")
                for k, delta in differences.items():
                    if k == "marginMm" and (not a[k] or not b[k]):
                        if a[k] != b[k]:
                            values["missingMarginOnOneSide"] += 1
                        continue
                    value = abs(float(a[k])-float(b[k]))
                    if not math.isfinite(value):
                        raise ValueError("Invalid observation")
                    delta.append(value)
                if seed:
                    native_shift = policies.predict(packet, mode, seed)
                    actual = np.array([float(a["shiftX"]), float(a["shiftY"])])
                    cross.append(float(np.abs(native_shift-actual).max()))
                ident = mode + (("-"+str(seed)) if seed else "")
                group = counts.setdefault(ident, dict(n=0, wasmHeld=0, nativeHeld=0, wasmOnly=0, nativeOnly=0))
                left, right = a["held"] == "true", b["held"] == "true"
                group["n"] += 1
                group["wasmHeld"] += left
                group["nativeHeld"] += right
                group["wasmOnly"] += left and not right
                group["nativeOnly"] += right and not left
                if left != right or a["seated"] != b["seated"]:
                    faults.append(dict(gridIndex=i, controller=mode, seed=seed, wasmHeld=left, nativeHeld=right,
                                       wasmSeated=a["seated"] == "true", nativeSeated=b["seated"] == "true"))
                if left != right:
                    if robot is None:
                        robot = Experiment(PHYSICS[scenario])
                    robot.observe(fixture)
                    trials = {}
                    for source, record in [("wasm", a), ("native", b)]:
                        samples = {"commandMm": [float(record[k]) for k in ("shiftX", "shiftY")]}
                        result = robot.finish(samples["commandMm"], samples=samples)
                        if source == "native" and (right != result["held"] or
                                                   float(b["depthMm"]) != result["depthMm"]):
                            raise ValueError("Native boundary case changed")
                        trials[source] = samples
                    faults[-1]["nativeReplay"] = trials
                cursor += 1
    if cursor != len(rows) or cursor != len(native) or len(cross) != 15360 or max(cross) > .0001:
        raise ValueError(f"Failed same-input check across {cursor} rows, maximum difference {max(cross)}")
    values.update(tables=counts, changes=faults,
                  changedHeld=sum(r["wasmHeld"] != r["nativeHeld"] for r in faults),
                  changedSeated=sum(r["wasmSeated"] != r["nativeSeated"] for r in faults),
                  sameWindowActions=len(cross), sameWindowMaxAbsMm=max(cross),
                  maxAbs={k: max(v) for k, v in differences.items()},
                  p95Abs={k: float(np.percentile(v, 95, method="inverted_cdf")) for k, v in differences.items()})
    return values


def export_report(source, output):
    report = {"study": "fr3-inference-v1", "modelSha256": sha(MODEL.read_bytes()),
              "weightsManifestSha256": sha((DATA/"models.json").read_bytes()), "runs": {}}
    info = json.loads((DATA/"evaluation.json").read_text())
    raw = (DATA/"evaluation.bin").read_bytes()
    if sha(raw) != info["files"]["evaluation.bin"]:
        raise ValueError("Unexpected evaluation inputs")
    reference = np.frombuffer(raw, dtype="<f4").reshape(2, 1024, 25, 6)
    policies = Policies()
    files = {}
    for scenario in PHYSICS:
        meta = json.loads((source/(scenario + ".json")).read_text())
        native_file = (source/("native-"+scenario+".csv")).read_bytes()
        wasm = (DATA/(scenario+".csv")).read_bytes()
        recorded = (source/(scenario+".f32")).read_bytes()
        if (meta["modelSha256"] != report["modelSha256"] or sha(native_file) != meta["sha256"] or
                meta["weightsManifestSha256"] != report["weightsManifestSha256"] or
                sha(recorded) != meta["windowSha256"] or meta["stepUs"] != 2000//PHYSICS[scenario]):
            raise ValueError("Method or content mismatch")
        observations = np.frombuffer(recorded, dtype="<f4").reshape(1024, 25, 6)
        result = compare(parse(wasm), parse(native_file), observations, reference[int(scenario == "coarse")],
                         policies, scenario)
        result.update(meta, wasmSha256=sha(wasm))
        report["runs"][scenario] = result
        files[scenario+".csv"] = native_file
        print(scenario, meta["rows"], "held changes", result["changedHeld"], "seated changes", result["changedSeated"],
              "wrist", result["wristWindow"], "maxima", result["maxAbs"], "predictions", result["sameWindowMaxAbsMm"],
              flush=True)
    if (source/"clean.f32").read_bytes() != (source/"frozen.f32").read_bytes():
        raise ValueError("Frozen sensor altered the underlying measurements")
    if output:
        output.mkdir(parents=True, exist_ok=True)
        for name, data in files.items():
            (output/name).write_bytes(data)
        (output/"checks.json").write_text(json.dumps(report, indent=2)+"\n")


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("source", type=Path, help="Output directory of run_fr3_step_native.py")
    cli.add_argument("--output", type=Path, help="Directory for published tables and audit")
    args = cli.parse_args()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    export_report(args.source, args.output)


if __name__ == "__main__":
    main()
