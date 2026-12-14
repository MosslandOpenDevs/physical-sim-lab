"""Compare torque replay, position targets with PD and full feedback on G1."""

import argparse
import base64
import json
from pathlib import Path
import subprocess

import mujoco
import numpy as np

from g1_runtime import CONFIG, DT, ROOT, Walker, load_model, rollout


def floats(data):
    return np.frombuffer(base64.b64decode(data, validate=True), dtype="<f8")


def compare(states, reference, pulse):
    errors = np.linalg.norm(states[:, :3] - reference, axis=1)
    larger = np.flatnonzero(errors > .001)
    fell = np.flatnonzero(states[:, 2] < CONFIG["fallHeight"])
    return {
        "onsetM": float(errors[pulse["first"]]),
        "endPulseM": float(errors[pulse["stop"]]),
        "maxM": float(np.max(errors)), "endM": float(errors[-1]),
        "firstOver1mmS": float(DT * larger[0]) if larger.size else None,
        "fallS": float(DT * fell[0]) if fell.size else None,
    }


def replay(model, walker, record):
    pulse = record["pulse"]
    controls = floats(record["controls"]).reshape((-1, model.nu))
    targets = floats(record["targets"]).reshape((-1, model.nu))
    wasm = np.stack([floats(a) for a in record["positions"]], axis=1)
    if wasm.shape != (4001, 3) or controls.shape != (4000, 12) or targets.shape != (400, 12):
        raise ValueError("Missing samples")
    return {
        **record["fixture"], "wasmFallS": record["summary"]["fallTime"],
        "torque": compare(rollout(model, walker, pulse, controls=controls), wasm, pulse),
        "target": compare(rollout(model, walker, pulse, targets=targets), wasm, pulse),
        "policy": compare(rollout(model, walker, pulse), wasm, pulse),
    }


def aggregate(rows, mode):
    return {
        "maxM": max(r[mode]["maxM"] for r in rows),
        "maxOnsetM": max(r[mode]["onsetM"] for r in rows),
        "maxEndPulseM": max(r[mode]["endPulseM"] for r in rows),
        "within1mm": sum(r[mode]["firstOver1mmS"] is None for r in rows),
        "agreeOnFall": sum((r["wasmFallS"] is None) == (r[mode]["fallS"] is None) for r in rows),
        "falls": sum(r[mode]["fallS"] is not None for r in rows),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    model, walker = load_model(), Walker()
    check = walker.check()
    rows = []
    with subprocess.Popen(["node", "web/export-g1-balance.js"], cwd=ROOT,
                          text=True, stdout=subprocess.PIPE) as stream:
        for line in stream.stdout:
            rows.append(replay(model, walker, json.loads(line)))
        if stream.wait() or len(rows) != 129:
            raise ValueError("Incomplete WASM export")
    report = {
        "modelSha256": CONFIG["modelSha256"], "native": mujoco.__version__,
        "numpy": np.__version__, "policyReferenceMaxAbs": check,
        "trials": len(rows), "stepsPerReplay": 4000,
        "wasmFalls": sum(r["wasmFallS"] is not None for r in rows),
        **{mode: aggregate(rows, mode) for mode in ("torque", "target", "policy")},
        "rows": rows,
    }
    if args.output:
        args.output.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({k: v for k, v in report.items() if k != "rows"}))


if __name__ == "__main__":
    main()
