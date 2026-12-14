"""Probe sensor registration error without moving the foot or changing any physical outcomes."""

import argparse
import csv
import io
import json
from pathlib import Path

import numpy as np
import torch

from g1_foothold import DATA, DRAWS, NAME, NOMINAL, TERRAINS, sha, sites
from report_g1_foothold import checked, measure
from train_g1_foothold import mlp, SEEDS
from train_g1_sampling import resample, PITCHES

MM = (-20, -10, 0, 10, 20)
OFFSETS = [(x, y) for y in reversed(MM) for x in MM]


def shift(g, pitch, dx, dy):
    # Positive local X follows the toe. Positive local Y points to the left.
    p = sites(g)
    c, s = np.cos(p[:, 2]), np.sin(p[:, 2])
    p[:, 0] += (c*dx-s*dy)/1000
    p[:, 1] += (s*dx+c*dy)/1000
    return resample(g, p, np.tile(NOMINAL, (len(p), 1)), pitch)


def aggregate(rows):
    def mean(ring):
        return {metric: float(np.mean([row[metric] for row in ring]))
                for metric in ("brier", "mae", "ece")}

    result = {str(r): mean([row for row in rows if max(abs(row["xErrorMm"]), abs(row["yErrorMm"])) == r])
              for r in (0, 10, 20)}
    result["all"] = mean(rows)
    worst = max(rows, key=lambda row: row["brier"])
    result["worst"] = {k: worst[k] for k in ("brier", "mae", "ece", "xErrorMm", "yErrorMm")}
    return result


@torch.no_grad()
def experiment(root, output, verify):
    report = json.loads((root/"report.json").read_bytes())
    family = json.loads(checked(root, "sampling.json", report["samplingSha256"]))
    layout = json.loads(checked(root, "layout.json", report["layoutSha256"]))
    if family["study"] != NAME or family["seeds"] != list(SEEDS):
        raise ValueError("Wrong predictor family")
    flags = checked(root, "flags.bin", layout["flags.bin"]["sha256"])
    y = np.frombuffer(flags, dtype=np.uint8).reshape(2, 4, 2588, DRAWS)[0, 3] == 0
    obs = y.mean(axis=1)
    base = np.frombuffer(checked(root, "predictions.bin", report["predictionsSha256"]), dtype="<f4")
    base = base.reshape(report["shape"])
    models, columns, result, scores = {}, [], {}, []
    for key, item in family["weights"].items():
        net = mlp(330)
        weights = np.frombuffer(checked(root, item["file"], item["sha256"]), dtype="<f4").copy()
        torch.nn.utils.vector_to_parameters(torch.from_numpy(weights), net.parameters())
        models[key] = net.eval()
    order = [f"Pitch{pitch}-{seed}" for pitch in PITCHES for seed in SEEDS]
    if list(models) != order:
        raise ValueError("Wrong model order")
    for pitch in PITCHES:
        params = family["inputs"][str(pitch)]
        mean = np.array(params["mean"], dtype=np.float32)
        std = np.array(params["std"], dtype=np.float32)
        for dx, dy in OFFSETS:
            raw = np.vstack([shift(g, pitch, dx, dy) for g in TERRAINS]).astype(np.float32)
            features = torch.from_numpy(((raw-mean)/std).clip(-6, 6))
            for seed in SEEDS:
                controller = f"Pitch{pitch}"
                name = f"{controller}-{seed}"
                pred = models[name](features).flatten().sigmoid().numpy().astype("<f4")
                if (dx, dy) == (0, 0) and not np.array_equal(pred, base[report["methods"].index(name)]):
                    raise ValueError("Unshifted predictions differ for "+name)
                columns.append(pred)
                p = pred.astype(np.float64)
                stats = measure(p, y)
                site = int(np.argmax(np.abs(p-obs)))
                scores.append(dict(controller=controller, seed=seed, xErrorMm=dx, yErrorMm=dy,
                                   brier=stats["brier"], mae=stats["mae"], ece=stats["ece"], auc=stats["auc"],
                                   site=site, probability=float(p[site]), observed=float(obs[site]),
                                   absoluteError=float(abs(p[site]-obs[site]))))
    for key in order:
        selected = [row for row in scores if row["controller"]+"-"+str(row["seed"]) == key]
        if len(selected) != 25:
            raise ValueError("Missing registration errors")
        result[key] = aggregate(selected)
        print(key, *(round(result[key][k]["brier"], 6) for k in ["0", "10", "20", "all", "worst"]))
    array = np.stack(columns).reshape(3, 25, 3, 2588)
    raw = array.tobytes()
    table = io.StringIO()
    writer = csv.DictWriter(table, fieldnames=list(scores[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(scores)
    lines = table.getvalue().encode()
    meta = dict(study=NAME, reportSha256=sha((root/"report.json").read_bytes()), flagsSha256=sha(flags),
                shape=list(array.shape), dtype="<f4", pitches=PITCHES, offsetsMm=OFFSETS, seeds=SEEDS,
                count=int(array.size), dataSha256=sha(raw), tableSha256=sha(lines), reference="AnkleUpright",
                stepUs=2000, aggregates=result, scores=scores)
    source = (json.dumps(meta, indent=2, allow_nan=False)+"\n").encode()
    if not verify:
        output.mkdir(exist_ok=True, parents=True)
    for file, content in [("registration.json", source), ("registration.bin", raw), ("registration.csv", lines)]:
        if verify:
            if content != (output/file).read_bytes():
                raise ValueError(file+" differs")
        else:
            (output/file).write_bytes(content)
    print("Estimated", meta["count"], "probabilities. SHA-256", sha(raw))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DATA)
    parser.add_argument("--output", type=Path, default=DATA)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    experiment(args.source, args.output, args.verify)
