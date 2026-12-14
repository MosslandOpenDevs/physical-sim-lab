"""Train equally sized FR3 networks for a one-evaluation control experiment.

The only inputs are the existing simulated training/validation windows and
labels. The trainer never opens the evaluation grid, results or replays.
"""

import argparse
import json
from pathlib import Path

import numpy as np
import torch
from torch import nn

from train_fr3_probe import EPOCHS, SCALE, SEEDS, dataset, normalize, sha
from train_fr3_transfer import DATA as SOURCE

DATA = SOURCE.parent.parent / "step/data"
WIDTHS = [155, 128, 96, 64, 2]
MODES = ("Regressor", "Flow", "Mean", "Aligned")
H = .001
DIRECTION_WEIGHT = .02
STEPS = 16


def inputs():
    rows, windows, train, target, clearance, obs = dataset(SOURCE, timed=True)
    if len(rows) != 5184 or train.sum() != 4608 or obs["study"] != "timed-probe-v1":
        raise ValueError("Wrong observation archive")
    x, norm = normalize(windows[:, 1, :, :6].copy(), train, clearance)
    return x, norm, target, train, obs


def features(context, state, t, r):
    return torch.cat((context, state, t, t-r), 1)


@torch.no_grad()
def derivative(network, context, state, t, r, velocity):
    # Directional derivative in (z, r, t) along (v, 0, 1). The underlying
    # network takes t and t-r, so BOTH of these inputs move with t.
    higher = features(context, state + H*velocity, t+H, r)
    lower = features(context, state - H*velocity, t-H, r)
    return (network(higher)-network(lower))/(2*H)


def objective(mode, net, x, target):
    n = len(target)
    epsilon = torch.randn_like(target)
    left, right, mask = torch.rand(3, n, 1)
    if mode == "Regressor":
        return nn.functional.mse_loss(net(torch.cat([x, torch.zeros(n, 4)], 1)), target)
    if mode == "Flow":
        t = r = left
    else:
        pair = mask < .25
        t = torch.where(pair, torch.maximum(left, right), left)
        r = torch.where(pair, torch.minimum(left, right), left)
    z = (1-t)*target + t*epsilon
    v = epsilon-target
    pred = net(features(x, z, t, r))
    if mode == "Flow":
        return nn.functional.mse_loss(pred, v)
    goal = (v-(t-r)*derivative(net, x, z, t, r, v)).detach()
    loss = nn.functional.mse_loss(pred, goal)
    if mode == "Aligned":
        cosine = nn.functional.cosine_similarity(pred, v, dim=1, eps=1e-6)
        angle = -torch.log(((1+cosine)/2).clamp(1e-6, 1)).mean()
        loss = loss + DIRECTION_WEIGHT*angle
    return loss


@torch.no_grad()
def infer(model, mode, x, steps=1):
    n = len(x)
    if mode == "Regressor":
        out = model(torch.cat([x, torch.zeros(n, 4)], 1))
    else:
        out = torch.zeros(n, 2)
        for j in range(steps):
            t = torch.full((n, 1), 1-j/steps)
            r = t if mode == "Flow" else torch.zeros_like(t)
            out -= model(features(x, out, t, r))/steps
    return (out*SCALE).clamp(-5, 5)


def check_derivative(net, context, actions):
    # Compare the finite difference used during training to exact forward-mode
    # automatic differentiation on 64 deterministic, held-out validation inputs.
    noise = torch.linspace(-1.5, 1.5, actions.numel()).reshape(actions.shape)
    t = torch.linspace(.1, .99, len(actions)).reshape(-1, 1)
    r = .4*t
    z = (1-t)*actions+t*noise
    v = noise-actions
    approx = derivative(net, context, z, t, r, v)
    with torch.no_grad():
        _, exact = torch.func.jvp(lambda a, b, c: net(features(context, a, c, b)),
                                  (z, r, t), (v, torch.zeros_like(t), torch.ones_like(t)))
    diff = approx-exact
    return {"samples": len(actions), "maxAbs": float(diff.abs().max()),
            "rms": float(diff.square().mean().sqrt()), "scaleRms": float(exact.square().mean().sqrt())}


def fit(mode, x, target, train, seed):
    torch.manual_seed(seed)
    net = nn.Sequential(
        nn.Linear(WIDTHS[0], WIDTHS[1]), nn.SiLU(),
        nn.Linear(WIDTHS[1], WIDTHS[2]), nn.SiLU(),
        nn.Linear(WIDTHS[2], WIDTHS[3]), nn.SiLU(),
        nn.Linear(WIDTHS[3], WIDTHS[4]),
    )
    optimizer = torch.optim.AdamW(net.parameters(), lr=.002, weight_decay=.001)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, EPOCHS, eta_min=.0001)
    context, actions = x[train], target[train]/SCALE
    validation, labels = x[~train], target[~train]
    nfe = STEPS if mode == "Flow" else 1
    best, curve = float("inf"), []
    for epoch in range(1, EPOCHS+1):
        for idx in torch.randperm(len(context)).split(256):
            loss = objective(mode, net, context[idx], actions[idx])
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
        scheduler.step()
        if epoch % 8:
            continue
        pred = infer(net, mode, validation, steps=nfe)
        error = (pred-labels).norm(dim=1).mean().item()
        if not np.isfinite(error):
            raise ArithmeticError("Non-finite prediction")
        curve.append([epoch, error])
        if error < best:
            best, chosen = error, epoch
            saved = {k: value.detach().clone() for k, value in net.state_dict().items()}
    net.load_state_dict(saved)
    expected = infer(net, mode, validation[:8], steps=nfe)
    meta = {"epoch": chosen, "validationMeanMm": best, "validationCurve": curve,
            "checks": expected.tolist(), "selectionSteps": nfe}
    if mode == "Flow":
        one = infer(net, mode, validation)
        meta["oneStepChecks"] = one[:8].tolist()
        meta["oneStepValidationMeanMm"] = (one-labels).norm(dim=1).mean().item()
    if mode in ("Mean", "Aligned"):
        meta["derivativeCheck"] = check_derivative(net, validation[:64], labels[:64]/SCALE)
    return [param.detach().numpy() for param in net.parameters()], meta


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--output", type=Path, default=DATA)
    directory = cli.parse_args().output
    directory.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    x, norm, target, train, obs = inputs()
    info = {
        "version": 1, "study": "fr3-inference-v1", "torch": str(torch.__version__), "numpy": np.__version__,
        "modelSha256": obs["modelSha256"], "inputs": obs["files"], "widths": WIDTHS,
        "seeds": SEEDS, "timePairRate": .25, "differenceStep": H, "directionWeight": DIRECTION_WEIGHT,
        "actionScaleMm": SCALE, "validationChecks": np.flatnonzero(~train)[:8].tolist(), "models": {},
    }
    for mode in MODES:
        group = []
        for seed in SEEDS:
            params, metrics = fit(mode, x, target, train, seed)
            raw = b"".join(np.ascontiguousarray(p, dtype="<f4").tobytes() for p in norm+params)
            name = f"{mode.lower()}-{seed}.bin"
            (directory/name).write_bytes(raw)
            group.append({"seed": seed, "file": name, "sha256": sha(raw), "bytes": len(raw), **metrics})
            print(name, metrics["epoch"], round(metrics["validationMeanMm"], 5),
                  metrics.get("derivativeCheck", ""), flush=True)
        info["models"][mode] = group
    (directory/"models.json").write_text(json.dumps(info, indent=2)+"\n")


if __name__ == "__main__":
    main()
