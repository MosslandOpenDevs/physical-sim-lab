"""Evaluate frozen FR3 corrections with native MuJoCo and a shared physical prefix."""
import argparse
import csv
import multiprocessing as mp
import platform
from itertools import product
from pathlib import Path
from time import perf_counter

import mujoco
import numpy as np
import torch

from shape_physics import Socket
from shape_policy import load_policies
from shape_protocol import (BLOCKS, CONDITIONS, SEEDS, SPEC, case_id, fixtures, model_name,
                            sha, stamp, verify_design, write_json)


def initialize(folder):
    global policies, rigs
    torch.set_num_threads(1)
    policies = load_policies(folder)
    rigs = {}


def score(task):
    index, (block, (family, c, x, y)) = task
    settings = BLOCKS[block]
    us, path = settings["integrationUs"], settings["path"]
    if us not in rigs:
        rigs[us] = Socket(us)
    rig = rigs[us]
    packet = rig.observe(family, c, x, y, path).astype("<f4")
    common = dict(packet=index, block=block, integrationUs=us, path=path, family=family,
                  clearanceMm=c, xMm=x, yMm=y)
    results = []
    checks = {}
    for seed, (demo, signals), freeze in product(SEEDS, CONDITIONS, SPEC["freezeMs"]):
        model = model_name(family, demo, signals, seed)
        key = case_id(block, family, c, x, freeze, seed, demo, signals)
        shift = policies[model].predict(packet, freeze)
        result = rig.finish(shift)
        if signals == "joints":
            # Reintegrate even the controls to catch accidental dependence on
            # the fault flag, earlier retries or mutable simulator state.
            if not freeze:
                checks[model] = (result, rig.q.copy(), rig.load.copy(), rig.ft.copy())
            else:
                prior, q, load, ft = checks[model]
                assert (result == prior and np.array_equal(q, rig.q)
                        and np.array_equal(load, rig.load) and np.array_equal(ft, rig.ft))
        results.append(dict(id=key, **common, freezeMs=freeze, seed=seed, demo=demo,
                            signals=signals, policy=model, **result))
    references = [dict(id=f"{block}-{family}-{round(c*1000)}-{round(x*1000):+05d}-{name}",
                       **common, reference=name, **rig.finish(shift))
                  for name, shift in zip(SPEC["referenceCases"], ((0., 0.), (-x, -y)), strict=True)]
    rig.check_clock()
    assert len({r["firstContactMs"] for r in results+references if r["firstContactMs"] is not None
                and r["firstContactMs"] < SPEC["withdrawEndMs"]}) <= 1
    return results, references, packet.tobytes()


def write_csv(dest, records):
    with dest.open("x", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(records[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(records)


def evaluate(models, dest, workers):
    verify_design()
    load_policies(models)
    tasks = list(enumerate(product(BLOCKS, fixtures())))
    start = perf_counter()
    dest.mkdir(parents=True)
    rows, refs = [], []
    with mp.get_context("spawn").Pool(workers, initialize, (models,)) as pool, \
            (dest/"packets.f32").open("xb") as f:
        for i, (trials, controls, payload) in enumerate(pool.imap(score, tasks)):
            assert trials[0]["packet"] == i and len(payload) == 25*20*4
            rows.extend(trials)
            refs.extend(controls)
            f.write(payload)
            if (i+1) % 18 == 0:
                print(i+1, "of", len(tasks), "settings", len(rows), "evaluations, s",
                      round(perf_counter()-start, 1), flush=True)
    assert len(rows) == len(BLOCKS)*SPEC["evaluationsPerBlock"] == 5184 and len(refs) == 432
    assert len({r["id"] for r in rows+refs}) == len(rows)+len(refs)
    write_csv(dest/"runs.csv", rows)
    write_csv(dest/"references.csv", refs)
    files = {name: {"sha256": sha((dest/name).read_bytes()), "bytes": (dest/name).stat().st_size}
             for name in ["runs.csv", "references.csv", "packets.f32"]}
    info = dict(**stamp(), python=platform.python_version(), numpy=np.__version__, mujoco=mujoco.__version__,
                platform=platform.system(), architecture=platform.machine(),
                fitsSha256=sha((models/"fits.json").read_bytes()), evaluations=len(rows),
                referenceRuns=len(refs), files=files, jointOnlyReintegrationPairs=len(rows)//4,
                dimensions=[len(tasks), 25, 20], dtype="float32-le", units=SPEC["observations"])
    write_json(dest/"evaluation.json", info)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("models", type=Path)
    parser.add_argument("dest", type=Path)
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()
    evaluate(args.models, args.dest, args.workers)
