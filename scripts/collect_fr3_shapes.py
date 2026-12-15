"""Generate an independent timing/geometry pilot or all teacher demonstrations."""
import argparse
import csv
import json
import multiprocessing as mp
import platform
from pathlib import Path
from time import perf_counter

import mujoco
import numpy as np
import torch

from shape_physics import Socket
from shape_protocol import SPEC, TRAIN, pilot, training_grid, verify_design, sha, stamp, write_json

robot = None


def collect(item):
    global robot
    i, (family, clearance, x, y, path, group, sign), check = item
    if robot is None:
        torch.set_num_threads(1)
        robot = Socket(TRAIN["integrationUs"])
    start = perf_counter()
    sensors = robot.observe(family, clearance, x, y, path)
    result = robot.finish((-x, -y))
    elapsed = perf_counter()-start
    if check or i % 128 == 0:
        robot.check_clock()
    if not np.allclose(robot.samples[:, :6], robot.ft[940:1061:5], rtol=0, atol=1e-9):
        raise ValueError("Wrist clock mismatch")
    if result["errorMm"] != 0:
        raise ValueError("Teacher target must restore the nominal center")
    row = dict(index=i, family=family, clearanceMm=clearance, xMm=x, yMm=y, demo=path,
               mirrorGroup=group, mirrorSign=sign, **result)
    return row, sensors.astype("<f4").tobytes(), elapsed


def write_dataset(rows, dest, mode, workers):
    dest.mkdir(parents=True)
    check = mode == "pilot"
    tasks = [(i, setting, check) for i, setting in enumerate(rows)]
    names = ("demonstrations.csv", "sensors.f32")
    start = perf_counter()
    times, held, index = [], 0, 0
    with (dest / names[0]).open("x", encoding="utf-8", newline="") as f, \
            (dest / names[1]).open("xb") as binary, \
            mp.get_context("spawn").Pool(workers) as pool:
        for row, payload, duration in pool.imap(collect, tasks, chunksize=1 if check else 6):
            if not index:
                writer = csv.DictWriter(f, fieldnames=list(row), lineterminator="\n")
                writer.writeheader()
            assert row["index"] == index and len(payload) == 25*20*4
            writer.writerow(row)
            binary.write(payload)
            times.append(duration)
            held += row["outcome"] == "held"
            index += 1
            if index % 384 == 0:
                print(index, "of", len(tasks), "wall s", round(perf_counter()-start, 2), flush=True)
    assert index == len(tasks)
    files = {name: {"sha256": sha((dest/name).read_bytes()), "bytes": (dest/name).stat().st_size} for name in names}
    info = dict(**stamp(), mode=mode, rows=index, knownShiftHeld=held, files=files,
                dimensions=[index, 25, 20], units=SPEC["observations"], dtype="float32-le",
                python=platform.python_version(), numpy=np.__version__, mujoco=mujoco.__version__)
    if check:
        assert index == 48
        info.update(workers=workers, seconds=perf_counter()-start, platform=platform.system(),
                    architecture=platform.machine(), medianEpisodeSeconds=float(np.median(times)),
                    p95EpisodeSeconds=float(np.quantile(times, .95, method="inverted_cdf")))
    else:
        assert index == 6144
    write_json(dest/"collection.json", info)
    print(json.dumps(info, indent=2), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["pilot", "train"])
    parser.add_argument("folder", type=Path)
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()
    verify_design()
    if args.mode == "pilot":
        items = ((*entry, f"pilot-{i}", 0) for i, entry in enumerate(pilot()))
    else:
        items = training_grid()
    write_dataset(items, args.folder, args.mode, args.workers)
