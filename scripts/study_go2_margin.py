"""Independent Python/Native MuJoCo verification and non-foot margin sensitivity test.

Run from physical-sim-lab with Python 3.11 and mujoco==4.1.0.
The five sensitivity runs change only the margin on 19 non-foot robot collision shapes
in memory. The official model on disk is never changed.
"""
import argparse
import csv
import hashlib
import json
import math
import multiprocessing as mp
import platform
import sys
from pathlib import Path

import mujoco as mj
import numpy as np

ROBOTS = Path(__file__).resolve().parents[1] / "web/public/robots"
MODEL = ROBOTS / "assets/go2.mjb"
MODEL_HASH = "e043ddc38513dfb1478a79ef77161f75eaa543976dc06439478b7169516766fd"
RECORDS = {
    "reference": "7ad1f7a1c11d0e260c485885a79ffdf6a1a77f1db37674ac0f48f3ec2b7005e4",
    "damped": "5b278c5a1539e0a2cf6cee1b0cd45f2c4a30553310a5a48d002fe3f180682023",
    "example": "61b5d23148339d3c47acc8c5c9fbe2be2b3502238366f9db89726cecf30118ba",
}
GAINS = [([34, 34, 34], 2.4), ([42, 42, 42], 3.0), ([39, 34, 34], 2.4)]
MARGINS_M = {"reference": .001, "margin0995": .000995, "margin099": .00099,
             "margin095": .00095, "margin050": .0005, "noBodyMargin": 0}
assert mj.__version__ == "4.1.0"
assert hashlib.sha256(MODEL.read_bytes()).hexdigest() == MODEL_HASH


def evaluate(args):
    h, mode = args
    m = mj.MjModel.from_binary_path(str(MODEL))
    floor = m.geom("floor").id
    feet = {m.geom(name).id for name in ("FL", "FR", "RL", "RR")}
    others = set(range(m.ngeom)) - {floor} - feet
    assert len(others) == 19
    assert m.geom_margin[floor] == 0
    assert not np.any(m.geom_gap)
    assert all(m.geom_margin[i] == .001 for i in feet | others)
    assert m.opt.timestep == .002
    if mode != "reference":
        for i in others:
            m.geom_margin[i] = MARGINS_M[mode]
    assert all(m.geom_margin[i] == .001 for i in feet)
    d = mj.MjData(m)
    joints = m.actuator_trnid[:, 0]
    qa, va = m.jnt_qposadr[joints], m.jnt_dofadr[joints]
    lo, hi = m.actuator_ctrlrange.T
    out = []
    for ix, (kp3, kd) in enumerate(GAINS):
        kp = np.tile(kp3, 4)
        target = m.key_ctrl[0].copy()
        for roll in range(-32, 33):
            mj.mj_resetDataKeyframe(m, d, 0)
            d.qpos[2] = h / 100
            theta = roll * math.pi / 360
            d.qpos[3:7] = math.cos(theta), math.sin(theta), 0, 0
            mj.mj_forward(m, d)
            assert d.ncon == 0
            # Check the signed roll against the base transform, independently of qpos.
            mat = d.xmat[m.body("base").id].reshape((3, 3))
            assert abs(math.degrees(math.atan2(mat[2,1], mat[2,2])) - roll) < 1e-8
            assert abs(d.xpos[m.body("base").id,2] - h/100) < 1e-8
            first, start, minimum = None, None, None
            for k in range(1501):
                if k:
                    d.ctrl[:] = np.minimum(hi, np.maximum(lo, kp * (target - d.qpos[qa]) - kd * d.qvel[va]))
                    mj.mj_step(m, d)
                    mj.mj_fwdPosition(m, d)
                supported = set()
                for c in d.contact:
                    a, b = c.geom
                    other = b if a == floor else a if b == floor else -1
                    if other in feet:
                        supported.add(other)
                    elif other in others:
                        if first is None:
                            first = 2 * k
                        if minimum is None or minimum > c.dist * 1000:
                            minimum = c.dist * 1000
                upright = 1 - 2 * (d.qpos[4]**2 + d.qpos[5]**2) >= math.cos(math.radians(12))
                if (len(supported) == 4 and d.qpos[2] >= .16 and upright
                        and math.hypot(*d.qvel[:3]) <= .14 and math.hypot(*d.qvel[3:6]) <= .55):
                    if start is None:
                        start = k * 2
                else:
                    start = None
            end = start if start is not None and start <= 2600 else None
            score = end if first is None else None
            failure = "Non-foot floor contact" if first is not None else "No stable finish" if end is None else ""
            out.append([h, roll, "ABC"[ix], mode, score, failure, first, minimum, end])
    return out


def run(folder, workers):
    folder.mkdir(parents=True)
    baseline = {}
    for key, (name, digest) in zip("ABC", RECORDS.items()):
        path = ROBOTS / "landing-grid/data" / (name + ".csv")
        assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
        with path.open(newline="") as raw:
            for row in csv.DictReader(raw):
                identity = int(row["baseCm"]), int(row["rollDeg"]), key
                baseline[identity] = (int(row["stableMs"]) if row["stableMs"] else None, row["failure"])
    modes = list(MARGINS_M)
    tasks = [(h, mode) for h in range(36, 81, 4) for mode in modes]
    results = []
    with mp.get_context("spawn").Pool(workers) as pool:
        for batch in pool.imap_unordered(evaluate, tasks):
            results.extend(batch)
            print(len(results), batch[0][0], batch[0][3], flush=True)
    results.sort()
    assert len(results) == len(baseline)*len(modes) == 14040
    assert len({tuple(row[:4]) for row in results}) == len(results)
    scores = {mode: dict.fromkeys("ABC", 0) for mode in modes}
    discrepant, changes = [], []
    original = {(h, r, c): (time, fail) for h, r, c, mode, time, fail, *_ in results if mode == "reference"}
    for h, r, c, mode, time, fail, *_ in results:
        scores[mode][c] += int(time is not None)
        if mode == "reference" and baseline[h, r, c] != (time, fail):
            discrepant.append([h, r, c, *baseline[h, r, c], time, fail])
        if mode != "reference" and original[h, r, c] != (time, fail):
            changes.append([mode, h, r, c, *original[h, r, c], time, fail])
    with (folder / "native.csv").open("x", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(["heightCm", "rollDeg", "id", "mode", "stableMs", "failure",
                         "firstOtherMs", "minOtherDistanceMm", "finalStableStartMs"])
        writer.writerows(results)
    summary = dict(python=sys.version.split()[0], mujoco=mj.__version__, numpy=np.__version__,
                   os=platform.system(), machine=platform.machine(), model=MODEL_HASH,
                   tested=len(results), nonFootMarginsM=MARGINS_M, scores=scores, wasmNativeDifferences=discrepant,
                   marginChanges=changes, csvSha256=hashlib.sha256((folder/"native.csv").read_bytes()).hexdigest())
    (folder / "native.json").write_text(json.dumps(summary, indent=2)+"\n")
    print(scores, "WASM differences", len(discrepant), "margin changes", len(changes))
    if discrepant:
        raise SystemExit("Review runtime differences in native.json before using these records")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--workers", default=3, type=int)
    args = parser.parse_args()
    run(args.folder, args.workers)
