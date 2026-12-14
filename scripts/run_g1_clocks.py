"""Check ankle support with independent physics and feedback intervals.

Recompute both original AnkleUpright grids and require the published native
rows to match before writing five additional grids. No other setting changes.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
from pathlib import Path
import tempfile
import time

import numpy as np

from g1_foothold import DATA, DRAWS, FIELDS, NAME, native_compiler, run, sha

STUDY = "g1-ankle-clocks-v1"
SITES = 2588
PERIODS = [(2000, 2000), (1000, 1000), (1000, 2000), (500, 500), (500, 2000), (250, 250), (250, 2000)]


def checked(file, digest):
    raw = file.read_bytes()
    if sha(raw) != digest:
        raise ValueError("Changed source "+str(file))
    return raw


def inputs(folder):
    info = json.loads((folder/"layout.json").read_bytes())
    rigs = json.loads(checked(folder/"rigs.json", info["rigsSha256"]))
    if rigs["study"] != NAME or rigs["sites"] != SITES or rigs["modes"][3] != "AnkleUpright" or \
            rigs["fields"] != list(FIELDS) or rigs["dtUs"] != [2000, 1000]:
        raise ValueError("Unexpected source protocol")
    spec = info["initial.bin"]
    raw = checked(folder/"initial.bin", spec["sha256"])
    pose = np.frombuffer(raw, "<f8").reshape(SITES, 10)
    rows = np.column_stack((pose.repeat(DRAWS, 0), np.tile(rigs["draws"], (SITES, 1))))
    if rows.shape != (SITES*DRAWS, 14):
        raise ValueError("Invalid starting conditions")
    return info, rigs, rows


def baseline(folder, rigs, us):
    blocks = []
    for ground in rigs["terrains"]:
        file = f'records/{ground["name"]}-{us}.bin'
        raw = checked(folder/file, ground["files"][file])
        blocks.append(np.frombuffer(raw, "<f4").reshape(4, -1, len(FIELDS))[3])
    return np.concatenate(blocks)


def generate(folder, output, jobs, verify):
    info, rigs, rows = inputs(folder)
    tasks, tiles = [], {}
    for ground in rigs["terrains"]:
        name = ground["name"]
        file = f"models/{name}-ankle.mjb"
        checked(folder/file, ground["files"][file])
        start = info["offsets"][name]*DRAWS
        end = start+ground["sites"]*DRAWS
        for lo in range(start, end, 48*DRAWS):
            hi = min(end, lo+48*DRAWS)
            for index, (us, period) in enumerate(PERIODS):
                tasks.append((index, lo, hi, file, us, period))
    tasks.sort(key=lambda t: -(t[2]-t[1])*600000//t[4])
    result = np.full((len(PERIODS), len(rows), len(FIELDS)), np.nan, dtype="<f4")
    history = np.full((len(PERIODS), len(rows), 21), 255, dtype=np.uint8)
    covered = np.zeros((len(PERIODS), len(rows)), dtype=bool)
    started = time.monotonic()
    with tempfile.TemporaryDirectory() as tmp:
        exe = Path(tmp)/"clocks"
        native_compiler(exe)
        with ThreadPoolExecutor(max_workers=jobs) as pool:
            for task in tasks:
                _, lo, hi, file, us, period = task
                job = pool.submit(run, exe, folder/file, us/1e6, True, rows[lo:hi], hold_2ms=period != us, tail=True)
                tiles[job] = task
            for done, job in enumerate(as_completed(tiles), 1):
                index, lo, hi, _, us, period = tiles[job]
                values = job.result()
                if np.any(covered[index, lo:hi]):
                    raise ValueError("Repeated batch")
                result[index, lo:hi] = values[:, :len(FIELDS)]
                history[index, lo:hi] = values[:, len(FIELDS):]
                covered[index, lo:hi] = True
                if done % 10 == 0 or done == len(tasks):
                    print(done, "/", len(tasks), int(covered.sum()), round(time.monotonic()-started, 1), "s", flush=True)
    if not np.all(covered) or not np.isfinite(result).all():
        raise ArithmeticError("Incomplete grid")
    if np.any(history >= 128) or not np.array_equal(history[:, :, -1], result[:, :, 1]):
        raise ArithmeticError("Invalid prefix observation")
    for j in [0, 1]:
        original = baseline(folder, rigs, PERIODS[j][0])
        if result[j].tobytes() != original.tobytes():
            raise ValueError("Different original rows at "+str(PERIODS[j]))
    print("Matched 248,448 original native rows")
    if not verify:
        output.mkdir(exist_ok=True, parents=True)

    def emit(name, content):
        if verify:
            if (output/name).read_bytes() != content:
                raise ValueError("Changed data "+name)
        else:
            (output/name).write_bytes(content)
        return sha(content)

    files = {"windows.bin": emit("windows.bin", history.tobytes())}
    for i, (us, period) in enumerate(PERIODS):
        if i >= 2:
            file = f"physics-{us}-feedback-{period}.bin"
            files[file] = emit(file, result[i].tobytes())
        print(us, period, np.bincount(result[i, :, 0].astype(int), minlength=4))
    layout = dict(study=STUDY, source=NAME, engine=rigs["engine"], modes=PERIODS,
                  sourceSha256=sha((folder/"layout.json").read_bytes()), fields=FIELDS,
                  shape=[SITES, DRAWS, len(FIELDS)], dtype="<f4", files=files,
                  windows=dict(shape=[len(PERIODS), SITES, DRAWS, 21], dtype="uint8",
                               ms=list(range(560, 601, 2))))
    emit("clocks.json", (json.dumps(layout, indent=2)+"\n").encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DATA)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    generate(args.source, args.output, args.workers, args.verify)
