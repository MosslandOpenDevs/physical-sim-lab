"""Record one unperturbed G1 walk and three native replays at 2 ms."""

import argparse
import gzip
import hashlib
import json
from pathlib import Path
import subprocess

import mujoco
import numpy as np

from check_g1_balance import compare, floats
from g1_runtime import CONFIG, DT, LENGTH, ROBOTS, ROOT, Walker, load_model, rollout


def layout(model):
    # The display-only FK code is specific to this single free joint and two
    # chains of six hinges. Reject models that require extra transforms.
    if (model.nbody != 14 or model.nq != 19 or model.njnt != 13 or
            not np.all(model.jnt_pos == 0) or not np.all(model.qpos0[7:] == 0) or
            not np.array_equal(model.jnt_bodyid, np.arange(1, 14)) or
            not np.all(model.jnt_type[1:] == mujoco.mjtJoint.mjJNT_HINGE)):
        raise ValueError("Unexpected kinematic tree")
    return {
        "names": [model.body(i).name for i in range(model.nbody)],
        "center": model.body_ipos[1].tolist(), "parents": model.body_parentid.tolist(),
        "offset": model.body_pos.tolist(), "quat": model.body_quat.tolist(),
        "axis": model.jnt_axis.tolist(),
    }


def native(model, walker, record, inputs, positions, browser_torque):
    floor = model.geom("floor").id
    feet = {model.body(side+"_ankle_roll_link").id: i for i, side in enumerate(["left", "right"])}
    qpos = np.zeros((LENGTH+1, model.nq))
    qpos[0] = model.qpos0
    loads = np.zeros((LENGTH+1, 2))
    torque_delta = np.empty(LENGTH+1)
    force = np.empty(6)

    def capture(index, data):
        # mj_step leaves contacts and actuator commands at interval start.
        # The integrated joint positions are for the next sample.
        qpos[index+1] = data.qpos
        torque_delta[index] = np.sqrt(np.mean((data.ctrl-browser_torque[index])**2))
        for i, contact in enumerate(data.contact):
            a, b = contact.geom
            if floor not in (a, b):
                continue
            foot = model.geom_bodyid[b if a == floor else a]
            if foot not in feet:
                continue
            mujoco.mj_contactForce(model, data, i, force)
            sign = 1 if a == floor else -1
            loads[index, feet[foot]] += sign * (contact.frame[2::3] @ force[:3])

    result = rollout(model, walker, record["pulse"], **inputs, capture=capture)
    stats = compare(result, positions, record["pulse"])
    if not np.array_equal(qpos[:, :3], result[:, :3]):
        raise ValueError("Misaligned native positions")
    loads[-1] = torque_delta[-1] = np.nan
    return np.column_stack([qpos, loads, torque_delta]), stats


def build(dest):
    model, walker = load_model(), Walker()
    walker.check()
    browser = json.loads(subprocess.check_output(
        ["node", "web/export-g1-balance.js", "--walk"], cwd=ROOT))
    if browser["fixture"]["impulseNs"] != 0 or browser["summary"]["fallTime"] is not None:
        raise ValueError("Expected the no-push reference")
    qpos = floats(browser["states"]).reshape((-1, model.nq))
    controls = floats(browser["controls"]).reshape((-1, model.nu))
    targets = floats(browser["targets"]).reshape((-1, model.nu))
    reference = json.loads((ROBOTS / "balance/feedback.json").read_text())["rows"][0]
    if reference["impulseNs"] or len(qpos) != LENGTH+1:
        raise ValueError("Unexpected feedback study")
    zero = np.zeros(LENGTH+1)
    zero[-1] = np.nan
    blocks = [np.column_stack([qpos, floats(browser["left"]), floats(browser["right"]), zero])]
    stats = {}
    for mode, args in [("torque", {"controls": controls}), ("target", {"targets": targets}), ("policy", {})]:
        data, summary = native(model, walker, browser, args, qpos[:, :3], controls)
        for name, value in summary.items():
            expected = reference[mode][name]
            if value != expected and (value is None or expected is None or abs(value-expected) > 1e-6):
                raise ValueError(f"Native {mode} check differs in {name}")
        blocks.append(data)
        stats[mode] = summary
    samples = np.array(blocks, dtype="<f8")
    if not (samples.shape == (4, LENGTH+1, 22) and np.isfinite(samples[:, :-1]).all()
            and np.isfinite(samples[:, -1, :19]).all() and np.isnan(samples[:, -1, 19:]).all()):
        raise ValueError("Unexpected capture dimensions or missing samples")
    raw = samples.transpose(0, 2, 1).tobytes()
    info = {
        "version": 1, "source": CONFIG, "native": mujoco.__version__, "numpy": np.__version__,
        "dtype": "<f8", "frames": LENGTH+1, "stepSeconds": DT, "sha256": hashlib.sha256(raw).hexdigest(),
        "modes": ["browser", "torque", "target", "policy"],
        "columns": ["x", "y", "z", "qw", "qx", "qy", "qz"] +
                   [model.joint(i).name for i in range(1, model.njnt)] +
                   ["leftN", "rightN", "commandRmseNm"],
        "geometry": layout(model), "checks": stats,
    }
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "motion.json").write_text(json.dumps(info, indent=2) + "\n")
    (dest / "motion.bin.gz").write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
    print(json.dumps({"sha256": info["sha256"], "checks": stats}))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--output", type=Path, default=ROBOTS / "balance/feedback")
    build(cli.parse_args().output)


if __name__ == "__main__":
    main()
