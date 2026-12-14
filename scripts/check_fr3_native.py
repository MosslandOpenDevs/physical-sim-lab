"""Check browser-engine control records with a native MuJoCo build in open loop."""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import mujoco
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "web/public/robots/assets/fr3-probe.mjb"


def verify(model, trial):
    n = trial["substeps"]
    clocked = trial["clocked"]
    model.opt.timestep = .002 / n
    for i in range(model.ngeom):
        name = model.geom(i).name
        if name == "plug" or name.startswith("socket-wall-"):
            model.geom_solref[i, 0] = trial["fixture"]["timeMs"] / 1000
    data = mujoco.MjData(model)
    commands = trial["inputs"]
    data.mocap_pos[:] = np.array(commands["walls"]).reshape(4, 3)
    data.qpos[:] = data.ctrl[:] = commands["q0"]
    mujoco.mj_forward(model, data)
    data.qfrc_applied[:] = data.qfrc_bias
    mujoco.mj_forward(model, data)
    tare = data.sensordata.copy()
    np.testing.assert_allclose(tare, trial["tare"], atol=1e-8)
    axes = data.geom("socket-wall-0-1").xmat.reshape(3, 3).copy()
    origin = np.array(trial["focus"])
    ctrl = np.asarray(commands["ctrl"])
    applied = np.asarray(commands["applied"])
    assert ctrl.shape == applied.shape == (2000, 7)
    native_q = np.empty((2000, 7))
    native_tip = np.empty((2000, 3))
    native_wrench = np.empty((2000, 6))
    joints = np.empty((2000, 14)) if clocked else None
    for i in range(2000):
        data.ctrl[:] = ctrl[i]
        data.qfrc_applied[:] = applied[i]
        if clocked:
            joints[i, :7] = 1000 * (data.ctrl - data.qpos)
            joints[i, 7:] = data.qvel
        mujoco.mj_step(model, data)
        native_wrench[i] = data.sensordata - tare
        if n > 1:
            mujoco.mj_step(model, data, nstep=n-1)
        native_q[i] = data.qpos
        mujoco.mj_fwdPosition(model, data)
        plug = data.geom("plug")
        tip = plug.xpos + .020 * plug.xmat.reshape(3, 3)[:, 2]
        native_tip[i] = 1000 * (axes.T @ (tip - origin))
    native_wrench[:, 3:] *= 1000
    readings = np.array(trial["wrench"])
    delta_w = np.abs(native_wrench - (readings[:-1] if clocked else readings[1:]))
    delta_tip = np.abs(native_tip - np.array(trial["tip"])[1:])
    delta_q = np.abs(native_q - np.array(trial["q"])[1:])
    metrics = dict(jointRad=float(delta_q.max()), tipMm=float(delta_tip.max()),
                   forceN=float(delta_w[:, :3].max()), torqueNmm=float(delta_w[:, 3:].max()))
    if clocked:
        delta_j = np.abs(joints - np.array(trial["joints"])[:-1])
        metrics.update(errorMrad=float(delta_j[:, :7].max()), velocityRadS=float(delta_j[:, 7:].max()))
    return metrics


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path)
    parser.add_argument("--transfer", action="store_true")
    args = parser.parse_args()
    rows = []
    model = mujoco.MjModel.from_binary_path(str(MODEL))
    command = ["node", "web/export-fr3-probe-inputs.js"]
    if args.transfer:
        command.append("--transfer")
    with subprocess.Popen(command, cwd=ROOT,
                          stdout=subprocess.PIPE, text=True) as stream:
        for line in stream.stdout:
            trial = json.loads(line)
            differences = verify(model, trial)
            row = {**trial["fixture"], "controller": trial["controller"], **differences}
            if args.transfer:
                row["stepUs"] = 2000 // trial["substeps"]
            rows.append(row)
        if stream.wait() != 0:
            raise RuntimeError("WASM control export failed")
    if len(rows) != (128 if args.transfer else 28):
        raise ValueError("Incomplete validation set")
    limits = dict(jointRad=1e-6, tipMm=1e-3, forceN=.01, torqueNmm=.5)
    if args.transfer:
        limits.update(errorMrad=1e-3, velocityRadS=1e-4)
    maximum = {key: max(row[key] for row in rows) for key in limits}
    report = {"modelSha256": hashlib.sha256(MODEL.read_bytes()).hexdigest(),
              "native": mujoco.__version__, "stepsPerReplay": 2000, "maxAbs": maximum,
              "limits": limits, "rows": rows}
    if args.transfer:
        report.update(controlPeriodSeconds=.002, stepsPerReplay="2000 control ticks at 2000/stepUs substeps")
    if args.output:
        args.output.write_text(json.dumps(report, indent=2) + "\n")
    print(len(rows), "open-loop replays", maximum)
    if not all(maximum[key] <= limit for key, limit in limits.items()):
        raise ValueError("Native replay exceeded the comparison limits")


if __name__ == "__main__":
    main()
