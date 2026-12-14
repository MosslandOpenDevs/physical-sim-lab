"""Independently predict corrections and simulate all FR3 one-step trials."""

import argparse
import csv
import json
import math
import tempfile
from pathlib import Path

import mujoco
import numpy as np
import torch

from fr3_step_runtime import DATA, MODEL, MODES, PHYSICS, SEEDS, Experiment, Policies, grid, sha


def execute(scenario, output):
    output.mkdir(parents=True, exist_ok=True)
    policies = Policies()
    robot = Experiment(PHYSICS[scenario])
    frozen = scenario == "frozen"
    modes = MODES if frozen else ["Repeat", *MODES, "Oracle"]
    packets = []
    length = 0
    with tempfile.TemporaryDirectory(dir=output) as tmp:
        path = Path(tmp) / ("native-" + scenario + ".csv")
        with path.open("w", newline="") as stream:
            for index, fixture in enumerate(grid()):
                clearance, contact_ms, x, y = fixture
                raw = robot.observe(fixture)
                packets.append(raw)
                features = policies.inputs(raw, clearance, frozen)
                for mode in modes:
                    for seed in SEEDS if mode in MODES else (None,):
                        if mode == "Repeat":
                            shift = [0., 0.]
                        elif mode == "Oracle":
                            shift = [-x, -y]
                        else:
                            shift = policies.predict(features, mode, seed)
                        row = {"clearanceMm": clearance, "timeMs": contact_ms, "dxMm": x, "dyMm": y,
                               "controller": mode, "seed": seed, **robot.finish(shift),
                               "errorMm": math.hypot(x+shift[0], y+shift[1])}
                        if not length:
                            writer = csv.DictWriter(stream, list(row), lineterminator="\n")
                            writer.writeheader()
                        for k, v in row.items():
                            if isinstance(v, bool):
                                row[k] = str(v).lower()
                            elif v is not None and not isinstance(v, str) and not np.isfinite(v):
                                raise ValueError(f"Non-finite {k}")
                        writer.writerow(row)
                        length += 1
                if index % 32 == 31:
                    print(scenario, index+1, "of 1024", length, flush=True)
        if length != (15360 if frozen else 17408):
            raise ValueError("Unexpected number of native rows")
        raw = np.asarray(packets, dtype="<f4").tobytes()
        info = dict(engine=mujoco.__version__, numpy=np.__version__, torch=str(torch.__version__),
                    modelSha256=sha(MODEL.read_bytes()), weightsManifestSha256=sha((DATA/"models.json").read_bytes()),
                    scenario=scenario, stepUs=2000//PHYSICS[scenario], rows=length, sha256=sha(path.read_bytes()),
                    windowSha256=sha(raw), shape=[1024, 25, 6])
        (output / (scenario + ".f32")).write_bytes(raw)
        (output / (scenario + ".json")).write_text(json.dumps(info, indent=2)+"\n")
        path.replace(output / path.name)
        print(json.dumps(info), flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("scenario", choices=PHYSICS)
    parser.add_argument("--output", type=Path, required=True, help="Directory for the native tables and checks")
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    execute(args.scenario, args.output)


if __name__ == "__main__":
    main()
