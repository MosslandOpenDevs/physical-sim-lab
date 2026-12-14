"""Independent NumPy implementation of the lab's pinned G1 walking policy."""

import gzip
import hashlib
import json
import math
from pathlib import Path
import tempfile

import mujoco
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ROBOTS = ROOT / "web/public/robots"
CONFIG = json.loads((ROBOTS / "balance/protocol.json").read_text())["settings"]
NEUTRAL = np.array([-.1, 0, 0, .3, -.2, 0] * 2, dtype=np.float32).astype(float)
KP = np.array([100, 100, 100, 150, 40, 40] * 2, dtype=float)
KD = np.array([2, 2, 2, 4, 2, 2] * 2, dtype=float)
DT = CONFIG["step"]
STRIDE = CONFIG["controlSteps"]
LENGTH = round(CONFIG["duration"] / DT)


def load_model():
    raw = gzip.decompress((ROBOTS / "g1/g1.mjb.gz").read_bytes())
    if hashlib.sha256(raw).hexdigest() != CONFIG["modelSha256"]:
        raise ValueError("Model hash mismatch")
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "g1.mjb"
        path.write_bytes(raw)
        model = mujoco.MjModel.from_binary_path(str(path))
    if model.opt.timestep != DT or model.nu != 12 or model.nq != 19:
        raise ValueError("Expected the G1 walking model")
    return model


def f32(values):
    """Keep the browser policy's float32 storage and double arithmetic."""
    return values.astype(np.float32).astype(np.float64)


class Walker:
    def __init__(self):
        raw = (ROBOTS / "g1/policy.f32").read_bytes()
        if hashlib.sha256(raw).hexdigest() != CONFIG["policySha256"]:
            raise ValueError("Weight hash mismatch")
        values = np.frombuffer(raw, dtype="<f4").astype(np.float64)
        start = 0

        def take(*shape):
            nonlocal start
            start += math.prod(shape)
            return values[start-math.prod(shape):start].reshape(shape)

        self.wi, self.wh = take(256, 47), take(256, 64)
        self.bi, self.bh = take(256), take(256)
        self.w1, self.b1 = take(32, 64), take(32)
        self.w2, self.b2 = take(12, 32), take(12)
        if start != values.size:
            raise ValueError("Unexpected LSTM layout")
        self.observation = np.zeros(47, dtype=np.float64)
        self.reset()

    def reset(self):
        self.hidden = np.zeros(64, dtype=np.float64)
        self.memory = np.zeros(64, dtype=np.float64)
        self.action = np.zeros(12, dtype=np.float64)

    def act(self, inputs):
        pre = f32(self.wi @ inputs + self.bi) + f32(self.wh @ self.hidden + self.bh)
        # PyTorch LSTM order is input, forget, cell, output.
        g = 1 / (1 + np.exp(-pre))
        self.memory = f32(g[64:128] * self.memory + g[:64] * np.tanh(pre[128:192]))
        self.hidden = f32(g[192:] * np.tanh(self.memory))
        mid = f32(self.w1 @ self.hidden + self.b1)
        negative = mid < 0
        mid[negative] = f32(np.expm1(mid[negative]))
        self.action = f32(self.w2 @ mid + self.b2)
        return self.action

    def target(self, data, step):
        w, x, y, z = data.qpos[3:7]
        obs = self.observation
        obs[:3] = data.qvel[3:6] * .25
        obs[3:9] = (2*(-z*x+w*y), -2*(z*y+w*x), 1-2*(w*w+z*z), 2, 0, 0)
        obs[9:21] = data.qpos[7:19] - NEUTRAL
        obs[21:33] = data.qvel[6:18] * .05
        obs[33:45] = self.action
        phase = 2*math.pi * ((step*DT) % .8) / .8
        obs[45:] = (math.sin(phase), math.cos(phase))
        return f32(NEUTRAL + .25 * self.act(f32(obs)))

    def check(self):
        """Compare five recurrent steps with the committed upstream model example."""
        sample = json.loads((ROBOTS / "g1/policy-reference.json").read_text())
        self.reset()
        outputs = np.array([self.act(f32(np.array(sample["observation"])*(j+1)))
                            for j in range(len(sample["outputs"]))])
        largest = float(np.max(np.abs(outputs - sample["outputs"])))
        self.reset()
        if not largest < 1e-4:
            raise ValueError("Reference policy mismatch")
        return largest


def rollout(model, walker, pulse, *, controls=None, targets=None, substeps=1, capture=None):
    """Use only one replay mode. No supplied commands means full feedback."""
    first, stop = pulse["first"], pulse["stop"]
    if capture is not None and substeps != 1:
        raise ValueError("Full force traces require one substep")
    if controls is not None and targets is not None:
        raise ValueError("Use one input stream at a time")
    model.opt.timestep = DT / substeps
    data = mujoco.MjData(model)
    pelvis = model.body("pelvis").id
    mujoco.mj_forward(model, data)
    walker.reset()
    target = NEUTRAL
    # Pelvis position and translation velocity (world coordinates).
    result = np.empty((LENGTH+1, 6))
    result[0, :3] = data.qpos[:3]
    result[0, 3:] = data.qvel[:3]
    for index in range(LENGTH):
        if index == first:
            data.xfrc_applied[pelvis, :2] = [pulse["x"], pulse["y"]]
        if index == stop:
            data.xfrc_applied[pelvis, :2] = 0
        if controls is not None:
            data.ctrl[:] = controls[index]
        else:
            if index % STRIDE == 0:
                if targets is not None:
                    target = targets[index//STRIDE]
                elif index:
                    target = walker.target(data, index)
            data.ctrl[:] = KP * (target - data.qpos[7:19]) - KD * data.qvel[6:18]
        mujoco.mj_step(model, data, nstep=substeps)
        if capture is not None:
            capture(index, data)
        result[index+1, :3] = data.qpos[:3]
        result[index+1, 3:] = data.qvel[:3]
    if abs(data.time-CONFIG["duration"]) > 1e-8 or not np.isfinite(result).all():
        raise ValueError("Unstable native rollout")
    return result
