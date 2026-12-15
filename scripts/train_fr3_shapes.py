"""Train equally budgeted corrections from complete pairs of FR3 demonstrations."""
import argparse
import csv
import json
import multiprocessing as mp
import platform
from itertools import product
from pathlib import Path
from time import perf_counter

import numpy as np
import torch
from torch import nn

from shape_policy import WIDTHS, PARAMS, Policy, features, load_policies
from shape_protocol import (CONDITIONS, FAMILIES, SEEDS, TRAIN, SPEC, training_grid, model_name, sha,
                            stamp, verify_design, write_json)


def read_teachers(folder):
    meta = json.loads((folder/"collection.json").read_text(encoding="utf-8"))
    if (any(meta[k] != value for k, value in stamp().items()) or meta["mode"] != "train"
            or meta["dimensions"] != [6144, 25, 20] or meta["dtype"] != "float32-le"
            or meta["units"] != SPEC["observations"]):
        raise ValueError("Unexpected training set")
    for name in ("demonstrations.csv", "sensors.f32"):
        if sha((folder/name).read_bytes()) != meta["files"][name]["sha256"]:
            raise ValueError("Teacher checksum failed")
    with (folder/"demonstrations.csv").open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    # Validate the order against the independently regenerated design. Never
    # use the contact outcomes or conditions as regression inputs.
    for i, (row, expected) in enumerate(zip(rows, training_grid(), strict=True)):
        key = (row["family"], float(row["clearanceMm"]), float(row["xMm"]), float(row["yMm"]),
               row["demo"], row["mirrorGroup"], int(row["mirrorSign"]))
        if int(row["index"]) != i or key != expected or (float(row["shiftXmm"]), float(row["shiftYmm"])) != (-key[2], -key[3]):
            raise ValueError(f"Wrong episode or target at index {i}")
    readings = np.memmap(folder/"sensors.f32", dtype="<f4", mode="r", shape=(6144, 25, 20))
    if not np.isfinite(readings).all():
        raise ValueError("Non-finite readings")
    target = np.array([(row["shiftXmm"], row["shiftYmm"]) for row in rows], dtype=np.float32)
    return rows, readings, target, meta["files"]


def scale_train(x):
    mean = x.mean(axis=0, dtype=np.float64).astype("<f4")
    std = x.std(axis=0, dtype=np.float64).astype("<f4")
    std = np.maximum(std, np.float32(1e-5))
    std[np.all(x == 0, axis=0)] = 1
    limit = TRAIN["featureClip"]
    return mean, std, torch.from_numpy(np.clip((x-mean)/std, -limit, limit))


def network(seed):
    torch.manual_seed(seed)
    layers = []
    for i, (n, m) in enumerate(zip(WIDTHS, WIDTHS[1:])):
        if i:
            layers.append(nn.SiLU())
        layers.append(nn.Linear(n, m))
    return nn.Sequential(*layers)


def parameters(model):
    return b"".join(p.detach().numpy().astype("<f4", copy=False).tobytes() for p in model.parameters())


def train(train_set, dest, spec):
    family, (path, signals), seed = spec
    key = model_name(family, path, signals, seed)
    rows, sensors, labels, _ = train_set
    indices = [i for i, r in enumerate(rows) if r["family"] != family and r["demo"] == path]
    groups = {rows[i]["mirrorGroup"] for i in indices}
    assert len(indices) == 2048 and len(groups) == 1024
    assert not groups.intersection(r["mirrorGroup"] for r in rows if r["family"] == family)
    inputs = sensors[indices]
    mean, std, x = scale_train(features(inputs, signals))
    y = torch.from_numpy(labels[indices])
    model = network(seed)
    init_sha = sha(parameters(model))
    order = torch.Generator().manual_seed(seed)
    batch, epochs = TRAIN["batchSize"], TRAIN["epochs"]
    opt = torch.optim.AdamW(model.parameters(), lr=TRAIN["learningRate"],
                            weight_decay=TRAIN["weightDecay"], foreach=False)
    # Epoch 1 at the initial rate, epoch 64 at the final rate.
    schedule = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=epochs-1,
                                                         eta_min=TRAIN["finalLearningRate"])
    mse = nn.MSELoss()
    trace = []
    shuffle = bytearray()
    for epoch in range(epochs):
        total = 0.
        perm = torch.randperm(len(x), generator=order)
        shuffle.extend(perm.numpy().astype("<u2").tobytes())
        for ind in perm.split(batch):
            opt.zero_grad(set_to_none=True)
            loss = mse(model(x[ind]), y[ind])
            loss.backward()
            opt.step()
            total += loss.item()*len(ind)
        trace.append(total/len(x))
        if epoch+1 < epochs:
            schedule.step()
    assert abs(opt.param_groups[0]["lr"]-TRAIN["finalLearningRate"]) < 1e-12
    payload = mean.tobytes() + std.tobytes() + parameters(model)
    portable = Policy(payload, signals)
    y_pred = portable.predict(inputs)
    with torch.inference_mode():
        direct = model(x).clamp(-TRAIN["maxShiftMm"], TRAIN["maxShiftMm"]).numpy()
    max_mm = np.max(np.abs(y_pred-direct))
    if not np.isfinite(max_mm) or max_mm > 2e-5:
        raise ValueError("Export does not match the fit")
    if signals == "joints":
        assert np.array_equal(y_pred, portable.predict(inputs, freeze=50))
    with (dest/(key+".bin")).open("xb") as out:
        out.write(payload)
    return key, dict(reserved=family, demo=path, signals=signals, seed=seed,
                     trainFamilies=[k for k in FAMILIES if k != family], demonstrations=len(indices),
                     uniqueMirrorGroups=len(groups), indexSha256=sha(np.array(indices, "<u2").tobytes()),
                     initialSha256=init_sha, shuffleSha256=sha(shuffle),
                     trainingMseMm2=float(np.mean((y_pred-labels[indices])**2)),
                     firstEpochBatchMseMm2=trace[0], finalEpochBatchMseMm2=trace[-1],
                     maxExportDifferenceMm=float(max_mm), sha256=sha(payload))


def initialize(folder):
    global training
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    training = read_teachers(folder)


def worker(args):
    return train(training, *args)


def fit_all(source, dest, workers):
    verify_design()
    _, _, _, files = read_teachers(source)
    jobs = list(product(FAMILIES, CONDITIONS, SEEDS))
    start = perf_counter()
    dest.mkdir(parents=True)
    with mp.get_context("spawn").Pool(workers, initialize, (source,)) as pool:
        results = {}
        for key, item in pool.imap(worker, ((dest, job) for job in jobs)):
            results[key] = item
            print(len(results), key, "train MSE", round(item["trainingMseMm2"], 6),
                  "s", round(perf_counter()-start, 1), flush=True)
    for seed in SEEDS:
        for field in ["initialSha256", "shuffleSha256"]:
            assert len({x[field] for x in results.values() if x["seed"] == seed}) == 1
    for family, demo in product(FAMILIES, SPEC["demoPaths"]):
        assert len({x["indexSha256"] for x in results.values()
                    if x["reserved"] == family and x["demo"] == demo}) == 1
    meta = dict(**stamp(), python=platform.python_version(), numpy=np.__version__,
                torch=torch.__version__, platform=platform.system(), architecture=platform.machine(),
                inputFiles=files, dtype="float32-le", elements=PARAMS, widths=WIDTHS,
                format=["mean[500]", "scale[500]", "repeat: weights[out,in], bias[out]"],
                policies=results)
    write_json(dest/"fits.json", meta)
    assert len(load_policies(dest)) == len(jobs) == 36


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("teachers", type=Path)
    parser.add_argument("dest", type=Path)
    parser.add_argument("--workers", type=int, default=3)
    options = parser.parse_args()
    fit_all(options.teachers, options.dest, options.workers)
