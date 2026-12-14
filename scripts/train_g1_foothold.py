"""Fit independent foothold classifiers on a separate set of terrain dimensions.

No evaluation maps are read here. Training lasts exactly 30 epochs. The
validation split is reported but never used for model or epoch selection.
"""

import argparse
import json
from pathlib import Path

import numpy as np
import torch
from torch import nn

from g1_foothold import NAME, features, sha

SEEDS = (1731, 17, 37)
EPOCHS = 30
BATCH = 512
METHODS = ("Height", "State")
WIDTHS = (33, 128, 128, 64, 1)


def read_fit(data, inputs=features, dims=33):
    layout = json.loads((data/"fitting.json").read_bytes())
    blob = (data/"fitting.bin").read_bytes()
    if layout["study"] != NAME or layout["sha256"] != sha(blob) or layout["rows"] != 129024:
        raise ValueError("Unexpected training set")
    raw = np.frombuffer(blob, dtype="<f8").reshape(-1, 14)
    x, fit = np.empty((len(raw), dims)), np.zeros(len(raw), dtype=bool)
    n = 0
    for group in layout["groups"]:
        if n != group["offset"]:
            raise ValueError("Unexpected row offset")
        idx = slice(n, n+group["rows"])
        x[idx] = inputs(group["shape"], raw[idx, :3], raw[idx, 3:8])
        fit[idx] = group["split"] == "train"
        n += group["rows"]
    if len(raw) != n or fit.sum() != 122880 or not np.isfinite(x).all():
        raise ValueError("Incomplete training set")
    return x, fit, (raw[:, 12:13] == 0).astype(np.float32), layout


def mlp(dims=33):
    return nn.Sequential(nn.Linear(dims, 128), nn.SiLU(), nn.Linear(128, 128), nn.SiLU(),
                         nn.Linear(128, 64), nn.SiLU(), nn.Linear(64, 1))


def fit_linear(x, y):
    # Standardized features. Penalize weights only, with 0.0001 * ||w||²/2.
    inputs, target = x.double(), y.double()
    w = torch.zeros((33, 1), dtype=torch.float64, requires_grad=True)
    b = torch.zeros(1, dtype=torch.float64, requires_grad=True)
    optimizer = torch.optim.LBFGS([w, b], lr=1, max_iter=240, tolerance_grad=1e-9,
                                  tolerance_change=1e-12, line_search_fn="strong_wolfe")

    def step():
        optimizer.zero_grad()
        loss = nn.functional.binary_cross_entropy_with_logits(inputs @ w+b, target) + .00005*(w*w).sum()
        loss.backward()
        return loss

    optimizer.step(step)
    return w.detach().flatten().float().numpy(), b.detach().float().numpy()


def fit_mlp(x, y, split, mode, seed):
    torch.manual_seed(seed)
    net = mlp(x.shape[1])
    train = x[split].clone()
    val = x[~split].clone()
    if mode == "Height":
        train[:, 28:] = 0
        val[:, 28:] = 0
    y_fit, y_eval = y[split], y[~split]
    optimizer = torch.optim.AdamW(net.parameters(), lr=.002, weight_decay=.001)
    schedule = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, EPOCHS, eta_min=.0001)
    curve = []
    for epoch in range(EPOCHS):
        for idx in torch.randperm(len(train)).split(BATCH):
            loss = nn.functional.binary_cross_entropy_with_logits(net(train[idx]), y_fit[idx])
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
        schedule.step()
        with torch.no_grad():
            logits = net(val)
            bce = nn.functional.binary_cross_entropy_with_logits(logits, y_eval)
            brier = ((logits.sigmoid()-y_eval)**2).mean()
            curve.append([epoch+1, float(bce), float(brier)])
        if (epoch+1) % 10 == 0:
            print(mode, seed, *curve[-1], flush=True)
    return [p.detach().numpy() for p in net.parameters()], curve, logits[:16].sigmoid().flatten().tolist()


def binary(output, key, parts):
    path = output/(key+".bin")
    raw = b"".join(np.asarray(part, dtype="<f4").tobytes() for part in parts)
    path.write_bytes(raw)
    return {"file": "weights/"+path.name, "sha256": sha(raw), "floats": len(raw)//4}


def train(source, destination):
    destination.mkdir(exist_ok=True, parents=True)
    folder = destination/"weights"
    folder.mkdir(exist_ok=True)
    raw, fit, labels, layout = read_fit(source)
    mean = raw[fit].mean(0).astype(np.float32)
    scale = raw[fit].std(0).astype(np.float32)
    scale[scale < 1e-6] = 1
    x = torch.from_numpy(((raw.astype(np.float32)-mean)/scale).clip(-6, 6))
    y = torch.from_numpy(labels)
    w, b = fit_linear(x[fit], y[fit])
    p = (x[~fit] @ torch.from_numpy(w)+float(b[0])).sigmoid()
    info = dict(study=NAME, widths=WIDTHS, seeds=SEEDS, epochs=EPOCHS, batch=BATCH,
                torch=str(torch.__version__), numpy=np.__version__, training=layout["sha256"],
                layoutSha256=sha((source/"fitting.json").read_bytes()),
                prior=float(labels[fit].mean(dtype=np.float64)), mean=mean.tolist(), std=scale.tolist(),
                validationInputs=raw[~fit][:16].tolist(), weights={})
    info["weights"]["Linear"] = {**binary(folder, "linear", [w, b]), "examples": p[:16].tolist()}
    for seed in SEEDS:
        for kind in METHODS:
            key = kind+"-"+str(seed)
            arrays, curve, examples = fit_mlp(x, y, fit, kind, seed)
            info["weights"][key] = {**binary(folder, key.lower(), arrays), "curve": curve, "examples": examples}
    (destination/"models.json").write_text(json.dumps(info, indent=2, allow_nan=False)+"\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    train(args.source, args.output)
