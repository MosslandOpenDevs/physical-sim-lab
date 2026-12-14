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
    for i in range(2000):
        data.ctrl[:] = ctrl[i]
        data.qfrc_applied[:] = applied[i]
        mujoco.mj_step(model, data)
        native_q[i] = data.qpos
        native_wrench[i] = data.sensordata - tare
        mujoco.mj_fwdPosition(model, data)
        plug = data.geom("plug")
        tip = plug.xpos + .020 * plug.xmat.reshape(3, 3)[:, 2]
        native_tip[i] = 1000 * (axes.T @ (tip - origin))
    native_wrench[:, 3:] *= 1000
    delta_w = np.abs(native_wrench - np.array(trial["wrench"])[1:])
    delta_tip = np.abs(native_tip - np.array(trial["tip"])[1:])
    delta_q = np.abs(native_q - np.array(trial["q"])[1:])
    return dict(jointRad=float(delta_q.max()), tipMm=float(delta_tip.max()),
                forceN=float(delta_w[:, :3].max()), torqueNmm=float(delta_w[:, 3:].max()))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    rows = []
    model = mujoco.MjModel.from_binary_path(str(MODEL))
    with subprocess.Popen(["node", "web/export-fr3-probe-inputs.js"], cwd=ROOT,
                          stdout=subprocess.PIPE, text=True) as stream:
        for line in stream.stdout:
            trial = json.loads(line)
            differences = verify(model, trial)
            rows.append({**trial["fixture"], "controller": trial["controller"], **differences})
        if stream.wait() != 0:
            raise RuntimeError("WASM control export failed")
    if len(rows) != 28:
        raise ValueError("Incomplete validation set")
    limits = dict(jointRad=1e-6, tipMm=1e-3, forceN=.01, torqueNmm=.5)
    maximum = {key: max(row[key] for row in rows) for key in limits}
    report = {"modelSha256": hashlib.sha256(MODEL.read_bytes()).hexdigest(),
              "native": mujoco.__version__, "stepsPerReplay": 2000, "maxAbs": maximum,
              "limits": limits, "rows": rows}
    if args.output:
        args.output.write_text(json.dumps(report, indent=2) + "\n")
    print(len(rows), "open-loop replays", maximum)
    if not all(maximum[key] <= limit for key, limit in limits.items()):
        raise ValueError("Native replay exceeded the comparison limits")


if __name__ == "__main__":
    main()
