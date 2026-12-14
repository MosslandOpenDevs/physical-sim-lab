"""Train one-step FR3 controllers under simulated wrist sample outages.

The two network families see identical training examples, batches and (for
the augmented pair) bursts. Policies receive no simulator data at inference.
"""

import argparse
import json
from pathlib import Path

import numpy as np
import torch
from torch import nn

from train_fr3_probe import dataset, normalize, sha
from train_fr3_step import SOURCE, DATA as PREVIOUS

DATA = PREVIOUS.parent.parent / "wrist/data"
MODES = ("Dense", "DenseBurst", "Attention", "AttentionBurst")
SEEDS = (1731, 17, 37)
EPOCHS = 160
BATCH = 256
SIZE = 48
CHECK = 8
HEADS = 4


def dense():
    return nn.Sequential(nn.Linear(155, 128), nn.SiLU(), nn.Linear(128, 96), nn.SiLU(),
                         nn.Linear(96, 64), nn.SiLU(), nn.Linear(64, 2))


class Block(nn.Module):
    """Pre-normalized self-attention on a completed 25-sample history."""

    def __init__(self):
        super().__init__()
        self.pre = nn.LayerNorm(SIZE)
        self.qkv = nn.Linear(SIZE, SIZE*3)
        self.mix = nn.Linear(SIZE, SIZE)
        self.post = nn.LayerNorm(SIZE)
        self.expand = nn.Linear(SIZE, SIZE*2)
        self.shrink = nn.Linear(SIZE*2, SIZE)

    def forward(self, x):
        batch, n, width = x.shape
        head = width//HEADS
        q, k, v = self.qkv(self.pre(x)).reshape(batch, n, 3, HEADS, head).permute(2, 0, 3, 1, 4)
        weights = (q @ k.transpose(-2, -1) * (head ** -.5)).softmax(-1)
        x = x + self.mix((weights @ v).transpose(1, 2).reshape(batch, n, width))
        return x + self.shrink(nn.functional.silu(self.expand(self.post(x))))


class History(nn.Module):
    def __init__(self):
        super().__init__()
        self.embed = nn.Linear(7, SIZE)
        self.position = nn.Parameter(.02*torch.randn(25, SIZE))
        self.blocks = nn.Sequential(Block(), Block())
        self.final = nn.LayerNorm(SIZE)
        self.pool = nn.Linear(SIZE, 1, bias=False)
        self.command = nn.Linear(SIZE, 2)

    def forward(self, features):
        clearance = features[:, 150:151].unsqueeze(1).expand(-1, 25, 1)
        tokens = torch.cat((features[:, :150].reshape(-1, 25, 6), clearance), -1)
        values = self.final(self.blocks(self.embed(tokens) + self.position))
        weights = self.pool(values).softmax(1)
        return self.command((values*weights).sum(1)), weights[:, :, 0]


def training_order(seed, n):
    # Match the earlier regression study. Its objective always drew noise and
    # three uniforms before the branch for the chosen architecture.
    torch.manual_seed(seed)
    dense()
    plans = []
    for _ in range(EPOCHS):
        order = torch.randperm(n)
        plans.append(order)
        for indices in order.split(BATCH):
            torch.randn(len(indices), 2)
            torch.rand(3, len(indices), 1)
    return plans


def outage(raw, rng):
    """Simulate stale packets in raw units before per-time standardization."""
    chance, duration, position = torch.rand(3, len(raw), 1, generator=rng)
    size = (5*duration).long()+1
    start = 1+(position*(25-size)).long()
    t = torch.arange(25).reshape(1, 25)
    replace = (chance < .5) & (t >= start) & (t < start+size)
    indices = torch.where(replace, start-1, t)
    return raw.gather(1, indices.unsqueeze(-1).expand(-1, -1, 6))


def evaluate(net, x, temporal):
    if temporal:
        return net(x)
    return net(torch.cat([x, x.new_zeros((len(x), 4))], 1)), None


def fit(name, seed, destination):
    rows, windows, train, labels, clearance, obs = dataset(SOURCE, timed=True)
    if len(rows) != 5184 or train.sum() != 4608:
        raise ValueError("Unexpected fitting split")
    raw = windows[:, 1, :, :6].copy()
    x, norm = normalize(raw, train, clearance)
    mu, sd = [torch.from_numpy(a[:150]) for a in norm]
    fitting = torch.from_numpy(raw[train])
    x_fit, target = x[train], labels[train]/3
    x_valid, y_valid = x[~train], labels[~train]
    batches = training_order(seed, len(fitting))
    burst_rng = torch.Generator().manual_seed(seed+7000)
    temporal, augmented = name.startswith("Attention"), name.endswith("Burst")
    torch.manual_seed(seed)
    net = History() if temporal else dense()
    optimizer = torch.optim.AdamW(net.parameters(), lr=.002, weight_decay=.001)
    anneal = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, EPOCHS, eta_min=.0001)
    best, curve = float("inf"), []
    for epoch, order in enumerate(batches, start=1):
        for idx in order.split(BATCH):
            features = x_fit[idx]
            if augmented:
                stale = outage(fitting[idx], burst_rng)
                features[:, :150] = ((stale.flatten(1)-mu)/sd).clamp(-6, 6)
            output, _ = evaluate(net, features, temporal)
            loss = nn.functional.mse_loss(output, target[idx])
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
        anneal.step()
        if epoch % CHECK:
            continue
        with torch.no_grad():
            out, _ = evaluate(net, x_valid, temporal)
            score = float(((out*3).clamp(-5, 5)-y_valid).norm(dim=1).mean())
        if not np.isfinite(score):
            raise ArithmeticError("Non-finite prediction")
        curve.append([epoch, score])
        if score < best:
            best, chosen = score, epoch
            checkpoint = {k: v.detach().clone() for k, v in net.state_dict().items()}
        print(name, seed, epoch, round(score, 6), flush=True)
    net.load_state_dict(checkpoint)
    with torch.no_grad():
        out, weights = evaluate(net, x_valid[:CHECK], temporal)
    arrays = {"mean": norm[0], "std": norm[1], **{k: v.numpy() for k, v in checkpoint.items()}}
    raw = b"".join(np.asarray(a, dtype="<f4").tobytes() for a in arrays.values())
    path = destination / (name.lower()+"-"+str(seed)+".bin")
    if name == "Dense":
        if raw != (PREVIOUS/f"regressor-{seed}.bin").read_bytes():
            raise ValueError("Existing reference was not reproduced exactly")
    path.write_bytes(raw)
    info = dict(study="fr3-wrist-v1", method=name, seed=seed, temporal=temporal, outages=augmented,
                file=path.name, sha256=sha(raw), epoch=chosen, validationMeanMm=best, curve=curve,
                inputs=obs["files"], modelSha256=obs["modelSha256"],
                numpy=np.__version__, torch=str(torch.__version__),
                validationChecks=np.flatnonzero(~train)[:CHECK].tolist(),
                layout=[[k, list(a.shape)] for k, a in arrays.items()],
                parameters=sum(p.numel() for p in net.parameters()),
                predictions=(out*3).clamp(-5, 5).tolist(), pooling=weights.tolist() if temporal else None)
    (destination/(path.stem+".json")).write_text(json.dumps(info, indent=2)+"\n")


def merge(directory):
    results = {}
    layout = {}
    for mode in MODES:
        results[mode] = []
        for seed in SEEDS:
            entry = json.loads((directory/(mode.lower()+"-"+str(seed)+".json")).read_text())
            key = "temporal" if entry["temporal"] else "dense"
            if (entry["layout"] != layout.setdefault(key, entry["layout"]) or
                    entry["method"] != mode or entry["seed"] != seed or
                    sha((directory/entry["file"]).read_bytes()) != entry["sha256"]):
                raise ValueError("Stale training artifact")
            fields = ("study", "inputs", "modelSha256", "numpy", "torch", "validationChecks")
            if mode == MODES[0] and seed == SEEDS[0]:
                report = {k: entry[k] for k in fields}
            for k in fields:
                if report[k] != entry[k]:
                    raise ValueError("Different training inputs")
            results[mode].append({k: v for k, v in entry.items() if k not in (*fields, "layout")})
    report.update(models=results, layout=layout, seeds=SEEDS, epochs=EPOCHS, batch=BATCH, width=SIZE,
                  heads=HEADS, minBurst=1, maxBurst=5, chance=.5, actionScaleMm=3)
    (directory/"models.json").write_text(json.dumps(report, indent=2)+"\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=[*MODES, "merge", "all"], nargs="?", default="all")
    parser.add_argument("--seed", type=int, choices=SEEDS)
    parser.add_argument("--output", required=True, type=Path, help="Directory for training artifacts")
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    args.output.mkdir(parents=True, exist_ok=True)
    for mode in MODES:
        if args.mode in [mode, "all"]:
            for seed in SEEDS:
                if args.seed is None or args.seed == seed:
                    fit(mode, seed, args.output)
    if args.mode in ["all", "merge"] and args.seed is None:
        merge(args.output)


if __name__ == "__main__":
    main()
