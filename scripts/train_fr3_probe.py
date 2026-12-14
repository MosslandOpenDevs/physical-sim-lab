"""Fit signed two-axis corrections using only training windows and known clearance.

Held-out test files are deliberately outside the trainer's input list. Policies
share their architecture, optimizer, examples, seeds and selection criterion.
"""

import csv
import hashlib
import io
import json
from pathlib import Path

import numpy as np
import torch
from torch import nn

DATA = Path(__file__).resolve().parents[1] / "web/public/lab/probe/data"
SEEDS = [1731, 17, 37]
MODES = ["Snapshot", "Dwell", "Axial", "Sweep"]
STEPS = 16
SCALE = 3.0
EPOCHS = 160
WIDTHS = [154, 128, 96, 64, 2]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def dataset(directory=DATA, *, timed=False):
    meta = json.loads((directory / "observations.json").read_text())
    blobs = {name: (directory / name).read_bytes() for name in ("fixtures.csv", "windows.bin")}
    for name, data in blobs.items():
        if sha(data) != meta["files"][name]:
            raise ValueError("Observation hash mismatch for " + name)
    rows = list(csv.DictReader(io.StringIO(blobs["fixtures.csv"].decode())))
    rows = [r for r in rows if r["windowIndex"]]
    windows = np.frombuffer(blobs["windows.bin"], dtype="<f4").reshape(meta["shape"])
    assert len(rows) == len(windows) and windows.shape[1:] == (2, 25, 20 if timed else 6)
    assert all(int(r["windowIndex"]) == i for i, r in enumerate(rows))
    assert all(r["split"] in ("train", "validation") for r in rows)
    assert all(int(r["timeMs"]) in (10, 20, 30) for r in rows)
    grid = 4 if timed else 2
    assert all(float(r[k]) * grid % 1 != 0 for r in rows for k in ("dxMm", "dyMm"))
    assert all(float(r["clearanceMm"]) in (.25, .5, 1) for r in rows)
    if not timed:
        assert np.array_equal(windows[:, 0, 0], windows[:, 1, 0])
    train = np.array([r["split"] == "train" for r in rows])
    labels = np.array([[float(r["labelX"]), float(r["labelY"])] for r in rows], dtype="float32")
    clearance = np.array([[float(r["clearanceMm"])] for r in rows], dtype="float32")
    return rows, windows, train, torch.from_numpy(labels), clearance, meta


def inputs(mode, windows, fit, clearance):
    # Retain the 151-value input shape when masking time or force channels.
    use_sweep = mode in ("Sweep", "Ridge", "Axial")
    samples = windows[:, int(use_sweep)].copy()
    if mode == "Snapshot":
        samples[:, 1:] = 0
    if mode == "Axial":
        samples[:, :, [0, 1, 3, 4, 5]] = 0
    return normalize(samples, fit, clearance)


def normalize(samples, fit, clearance):
    raw = np.column_stack([samples.reshape(len(samples), -1), clearance])
    mean = raw[fit].mean(0, dtype="float64").astype("float32")
    std = raw[fit].std(0, dtype="float64").astype("float32")
    std[std < 1e-6] = 1
    return torch.from_numpy(np.clip((raw - mean) / std, -6, 6)), [mean, std]


@torch.no_grad()
def predict(model, inputs):
    state = torch.zeros(len(inputs), 2)
    for i in range(STEPS):
        t = torch.full((len(inputs), 1), i / STEPS)
        state += model(torch.cat([inputs, state, t], 1)) / STEPS
    return torch.clamp(state * SCALE, -5, 5)


def train_flow(x, y, train, seed, widths):
    torch.manual_seed(seed)
    network = nn.Sequential(
        nn.Linear(widths[0], widths[1]), nn.SiLU(),
        nn.Linear(widths[1], widths[2]), nn.SiLU(),
        nn.Linear(widths[2], widths[3]), nn.SiLU(),
        nn.Linear(widths[3], widths[4]),
    )
    optimizer = torch.optim.AdamW(network.parameters(), lr=.002, weight_decay=.001)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, EPOCHS, eta_min=.0001)
    context, target = x[train], y[train] / SCALE
    best = float("inf")
    history = []
    for epoch in range(1, EPOCHS + 1):
        for idx in torch.randperm(len(context)).split(256):
            source = torch.randn(len(idx), 2)
            t = torch.rand(len(idx), 1)
            xt = source * (1 - t) + target[idx] * t
            velocity = network(torch.cat([context[idx], xt, t], 1))
            loss = nn.functional.mse_loss(velocity, target[idx] - source)
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
        scheduler.step()
        if epoch % 8:
            continue
        estimate = predict(network, x[~train])
        error = (estimate - y[~train]).norm(dim=1).mean().item()
        history.append([epoch, error])
        if error < best:
            best = error
            chosen = epoch
            predictions = estimate
            weights = [p.detach().numpy().copy() for p in network.parameters()]
    return weights, predictions, {"epoch": chosen, "validationCurve": history}


def ridge(x, y, train):
    design = torch.column_stack([x.double(), torch.ones(len(x), 1)])
    regularizer = torch.eye(design.shape[1], dtype=torch.float64)
    regularizer[-1, -1] = 0
    xt = design[train].T
    solution = torch.linalg.solve(xt @ xt.T + regularizer, xt @ y[train].double()).float()
    predicted = torch.clamp(design[~train].float() @ solution, -5, 5)
    return [solution[:-1].T.numpy(), solution[-1].numpy()], predicted, {"alpha": 1.0}


def fit_models(directory, modes, widths, prepare, data, **metadata):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    _, windows, train, targets, clearance, observations = data
    validation_ids = np.flatnonzero(~train)
    meta = {"version": 1, "torch": str(torch.__version__), "numpy": str(np.__version__),
            "modelSha256": observations["modelSha256"], "inputs": observations["files"],
            "flowWidths": widths, "flowSteps": STEPS, "actionScaleMm": SCALE,
            "seeds": SEEDS, "models": {}, "validationChecks": validation_ids[:6].tolist(), **metadata}
    for mode in modes:
        x, normalization = prepare(mode, windows, train, clearance)
        assert x.shape[1] + 3 == widths[0] and torch.isfinite(x).all()
        group = []
        for seed in SEEDS if mode != "Ridge" else [None]:
            if seed is None:
                params, pred, info = ridge(x, targets, train)
            else:
                params, pred, info = train_flow(x, targets, train, seed, widths)
            delta = (pred - targets[~train]).norm(dim=1)
            params = normalization + params
            binary = b"".join(np.ascontiguousarray(t, dtype="<f4").tobytes() for t in params)
            name = mode.lower() + ("-" + str(seed) if seed is not None else "") + ".bin"
            (directory / name).write_bytes(binary)
            group.append({"seed": seed, "file": name, "sha256": sha(binary),
                          "bytes": len(binary), "validationMeanMm": delta.mean().item(),
                          "checks": pred[:6].tolist(), **info})
            print(name, "validation mean Euclidean error (mm)", round(delta.mean().item(), 5),
                  "epoch", info.get("epoch", "n/a"), flush=True)
        meta["models"][mode] = group
    (directory / "models.json").write_text(json.dumps(meta, indent=2) + "\n")


if __name__ == "__main__":
    fit_models(DATA, MODES + ["Ridge"], WIDTHS, inputs, dataset())
