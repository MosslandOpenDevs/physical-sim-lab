"""Cross-check all exported wrist predictions and pooling weights on CPU.

Numerical agreement is measured on shared recorded inputs. This check does
not independently simulate the arm. Use the separate inference-budget study
for a native MuJoCo comparison.
"""

import argparse
import csv
import json

import numpy as np
import torch

from train_fr3_probe import sha
from train_fr3_wrist import DATA, PREVIOUS, MODES, SEEDS, History, dense, evaluate

CASES = {"full": (25, 0), "tail": (20, 5), "middle": (8, 7), "long": (17, 8)}
EXTRA = {f"duration/{k*10}ms": (25-k, k) for k in range(1, 13) if k not in (5, 8)}
RESTORED = {f"restore/{j}": (20, 5) for j in range(20, 25)}


def restore(models, method, item):
    raw = (DATA / item["file"]).read_bytes()
    if sha(raw) != item["sha256"]:
        raise ValueError("Wrong controller")
    flat = np.frombuffer(raw, dtype="<f4")
    temporal = method.startswith("Attention")
    params = {}
    at = 0
    for name, shape in models["layout"]["temporal" if temporal else "dense"]:
        size = int(np.prod(shape))
        params[name] = torch.from_numpy(flat[at:at+size].reshape(shape).copy())
        at += size
    mean, std = params.pop("mean"), params.pop("std")
    if at != len(flat) or not torch.isfinite(std).all() or not torch.all(std > 0):
        raise ValueError("Unexpected parameters")
    model = History() if temporal else dense()
    model.load_state_dict(params, strict=True)
    model.eval()
    return model, temporal, mean, std


def summary(delta):
    return {"maxAbs": float(np.abs(delta).max()), "rms": float(np.sqrt(np.mean(delta**2)))}


@torch.no_grad()
def check(extra=False, replace=False):
    meta = json.loads((DATA / "pooling.json").read_text())
    signals = (PREVIOUS / "evaluation.bin").read_bytes()
    raw_models = (DATA / "models.json").read_bytes()
    weights = (DATA / "pooling.bin").read_bytes()
    if (meta["modelsSha256"] != sha(raw_models) or meta["sha256"] != sha(weights)
            or meta["evaluationSha256"] != sha(signals) or meta["scenarios"] != list(CASES)):
        raise ValueError("Wrist data mismatch")
    models = json.loads(raw_models)
    grid = list(csv.DictReader((PREVIOUS / "grid.csv").read_text().splitlines()))
    if len(grid) != 1024 or [int(r["index"]) for r in grid] != list(range(1024)):
        raise ValueError("Missing fixture")
    recorded = np.frombuffer(signals, dtype="<f4").reshape(2, 1024, 25, 6)[0]
    pools = np.frombuffer(weights, dtype="<f4").reshape(4, 1024, 6, 25)
    if not np.allclose(pools.sum(-1), 1, atol=1e-6, rtol=0) or np.any(pools < 0):
        raise ValueError("Invalid pooling weights")
    gaps = np.array([[float(r["clearanceMm"])] for r in grid], dtype=np.float32)
    saved = {(method, item["seed"]): restore(models, method, item)
             for method in MODES for item in models["models"][method]}
    if list(saved) != [(m, s) for m in MODES for s in SEEDS]:
        raise ValueError("Invalid network order")
    if extra:
        saved = {k: v for k, v in saved.items() if k[0].endswith("Burst")}
    if replace:
        saved = {k: v for k, v in saved.items() if k[0].startswith("Attention")}
    groups, differences, pooling = {}, [], []
    conditions = RESTORED if replace else EXTRA if extra else CASES
    for i, (scenario, (start, length)) in enumerate(conditions.items()):
        blob = (DATA / (scenario+".csv")).read_bytes()
        rows = list(csv.DictReader(blob.decode().splitlines()))
        if len(rows) != len(grid)*len(saved):
            raise ValueError("Missing pairs")
        window = recorded.copy()
        if length:
            window[:, start:start+length] = window[:, start-1:start]
        if replace:
            at = int(scenario.split("/")[1])
            window[:, at] = recorded[:, at]
        x = torch.from_numpy(np.column_stack([window.reshape(1024, 150), gaps]))
        layers = {}
        for j, ((method, seed), (model, temporal, mu, std)) in enumerate(saved.items()):
            selected = rows[j::len(saved)]
            for row, fixture in zip(selected, grid, strict=True):
                if (row["controller"] != method or int(row["seed"]) != seed or
                        any(float(row[k]) != float(fixture[k])
                            for k in ("clearanceMm", "timeMs", "dxMm", "dyMm"))):
                    raise ValueError("Different fixture or policy")
            command = np.array([[float(r["shiftX"]), float(r["shiftY"])] for r in selected])
            y, w = evaluate(model, ((x-mu)/std).clamp(-6, 6), temporal)
            delta = (3*y).clamp(-5, 5).numpy().astype(np.float64)-command
            differences.append(delta)
            metrics = {"commandMm": summary(delta)}
            if w is not None and not extra and not replace:
                if meta["channels"][j-6] != {"method": method, "seed": seed}:
                    raise ValueError("Different pooling layer")
                diff = w.numpy().astype(np.float64) - pools[i, :, j-6]
                pooling.append(diff)
                metrics["pooling"] = summary(diff)
            layers[f"{method}-{seed}"] = metrics
        groups[scenario] = {"sha256": sha(blob), "layers": layers}
    delta = np.concatenate(differences)
    if extra or replace:
        if len(delta) != (30720 if replace else 61440) or not np.abs(delta).max() < .0001:
            raise ValueError("Different command predictions")
        return dict(study=models["study"], modelsSha256=sha(raw_models), evaluationSha256=sha(signals),
                    torch=str(torch.__version__), numpy=np.__version__, runs=len(delta),
                    commandMm=summary(delta), groups=groups)
    attention = np.concatenate(pooling)
    out = dict(study=models["study"], modelsSha256=sha(raw_models), poolingSha256=sha(weights),
               torch=str(torch.__version__), numpy=np.__version__, runs=len(delta), histories=len(attention),
               commandMm=summary(delta), pooling=summary(attention), groups=groups)
    for key in ("commandMm", "pooling"):
        if not out[key]["maxAbs"] < .0001:
            raise ValueError(f"Large or non-finite {key} discrepancy")
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    followup = parser.add_mutually_exclusive_group()
    followup.add_argument("--duration", action="store_true", help="Check ten extra outage lengths")
    followup.add_argument("--restore", action="store_true", help="Check the five single-reading replacements")
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    output = check(args.duration, args.restore)
    dest = DATA / ("restore-checks.json" if args.restore else "duration-checks.json" if args.duration else "torch.json")
    if args.verify:
        reference = json.loads(dest.read_bytes())
        for key in ("study", "modelsSha256", "runs", "evaluationSha256" if args.duration or args.restore else "poolingSha256"):
            if output[key] != reference[key]:
                raise ValueError("Different data")
        if any(output["groups"][s]["sha256"] != reference["groups"][s]["sha256"] for s in output["groups"]):
            raise ValueError("Different study results")
    else:
        dest.write_text(json.dumps(output, indent=2, allow_nan=False)+"\n")
    print(json.dumps({k: v for k, v in output.items() if k != "groups"}))


if __name__ == "__main__":
    main()
