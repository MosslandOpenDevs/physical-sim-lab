"""Fit two one-step correction policies to successful, privileged FR3 demonstrations."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

import torch
from torch import nn

OUTPUT = Path(__file__).resolve().parents[1] / "web/public/lab/feedback"
SEED = 1731


def train(seed=SEED):
    torch.manual_seed(seed)
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    path = OUTPUT / "train.csv"
    with path.open(encoding="utf-8") as stream:
        rows = [row for row in csv.DictReader(stream)
                if row["seated"] == "true" and row["correctionMm"]]
    observations = torch.tensor([[abs(float(r["centroidMm"])) - 4,
                                  1 if float(r["centroidMm"]) > 0 else -1,
                                  (float(r["triggerN"]) - 25) / 25] for r in rows])
    target = torch.tensor([[abs(float(r["correctionMm"])) - 3.5] for r in rows])
    design = torch.cat([observations, torch.ones_like(target)], dim=1)
    affine = torch.linalg.lstsq(design.double(), target.double(), driver="gels").solution
    # Interpolate Gaussian noise to a demonstration and regress the path velocity.
    network = nn.Sequential(nn.Linear(5, 32), nn.SiLU(), nn.Linear(32, 32),
                            nn.SiLU(), nn.Linear(32, 1))
    optimizer = torch.optim.AdamW(network.parameters(), lr=0.003)
    iterations = 5000
    for step in range(iterations):
        ids = torch.randint(len(rows), (128,))
        y = target[ids]
        noise = torch.randn_like(y)
        t = torch.rand_like(y)
        x = noise * (1 - t) + y * t
        prediction = network(torch.cat([observations[ids], x, t], dim=1))
        loss = nn.functional.mse_loss(prediction, y - noise)
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
    layers = [{"weights": layer.weight.detach().tolist(), "bias": layer.bias.detach().tolist()}
              for layer in network if isinstance(layer, nn.Linear)]
    with torch.no_grad():
        z = torch.zeros_like(target)
        for i in range(16):
            z += network(torch.cat([observations, z, torch.full_like(z, i / 16)], dim=1)) / 16
    print("training examples", len(rows), "training MAE (mm)", (z - target).abs().mean().item())
    artifact = {"seed": seed, "torch": str(torch.__version__), "iterations": iterations,
                "count": len(rows), "trainSha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                "affine": affine.flatten().tolist(), "steps": 16, "layers": layers}
    path = OUTPUT / "weights.json" if seed == SEED else OUTPUT.parent / f"seeds/flow-{seed}.json"
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(artifact, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=SEED)
    train(parser.parse_args().seed)
