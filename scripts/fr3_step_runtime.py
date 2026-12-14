"""Native reproduction of the single-inference experiment.

The runtime reads the compiled robot and the fitted networks. No WASM arm
paths, control commands, measured signals or predictions enter a rollout.
"""

import hashlib
import json
from itertools import product
from pathlib import Path

import mujoco
import numpy as np
import torch
from torch import nn

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "web/public"
DATA = PUBLIC / "lab/step/data"
MODEL = PUBLIC / "robots/assets/fr3-probe.mjb"
NOMINAL = np.array([0, .38, .12, -1.65, .22, 1.7, -.68])
ACTIVE = [0, 1, 3, 4, 5, 6]
SEEDS = [1731, 17, 37]
MODES = ["Regressor", "Flow1", "Flow16", "Mean", "Aligned"]
PHYSICS = {"clean": 8, "frozen": 8, "coarse": 1}
NODES = [155, 128, 96, 64, 2]
CORNERS = np.array(list(product([-5., 5.], [-5., 5.], [-20., 20.])))
EDGES = np.array([(a, a ^ bit) for a in range(8) for bit in (1, 2, 4) if not a & bit])


def grid():
    offsets = [i * .01 for i in range(-360, 361, 48)]
    return [(c, t, round(x, 2), round(y, 2)) for c, t, y, x in
            product((.4, .7), (14, 24), offsets, offsets)]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def mode_key(name):
    return "Flow" if name in ("Flow1", "Flow16") else name


def load_network(path, expected):
    raw = path.read_bytes()
    if sha(raw) != expected:
        raise ValueError("Invalid weight file")
    data = torch.from_numpy(np.frombuffer(raw, dtype="<f4").copy())
    mean, std = data[:151], data[151:302]
    cursor = 302
    net = []
    for i, (m, n) in enumerate(zip(NODES, NODES[1:])):
        layer = nn.Linear(m, n)
        layer.weight = nn.Parameter(data[cursor:cursor + m*n].reshape(n, m), requires_grad=False)
        cursor += m*n
        layer.bias = nn.Parameter(data[cursor:cursor+n], requires_grad=False)
        cursor += n
        net.append(layer)
        if i < len(NODES)-2:
            net.append(nn.SiLU())
    if cursor != len(data) or not torch.isfinite(data).all() or torch.any(std <= 0):
        raise ValueError("Invalid policy parameters")
    return mean, std, nn.Sequential(*net).eval()


class Policies:
    def __init__(self):
        info = json.loads((DATA / "models.json").read_text())
        if info["widths"] != NODES or info["study"] != "fr3-inference-v1" or info["seeds"] != SEEDS:
            raise ValueError("Unknown study")
        self.nets = {}
        for name, group in info["models"].items():
            for m in group:
                self.nets[name, m["seed"]] = load_network(DATA / m["file"], m["sha256"])
        self.first = self.nets["Regressor", SEEDS[0]][:2]
        if not all(torch.equal(n[0], self.first[0]) and torch.equal(n[1], self.first[1]) for n in self.nets.values()):
            raise ValueError("Observation scaling does not match across policies")

    @torch.no_grad()
    def inputs(self, window, clearance, frozen):
        values = np.array(window, dtype=np.float32, copy=True)
        if values.shape != (25, 6) or not np.isfinite(values).all():
            raise ValueError("Expected 25 six-axis samples")
        if frozen:
            values[20:] = values[19]
        packet = np.append(values, np.float32(clearance))
        x = torch.from_numpy(packet)
        mean, std = self.first
        return ((x - mean) / std).clamp(-6, 6)

    @torch.no_grad()
    def predict(self, x, mode, seed):
        x = x.reshape(1, 151)
        model = self.nets[mode_key(mode), seed][2]
        if mode == "Regressor":
            result = model(torch.cat((x, x.new_zeros((1, 4))), dim=1))
        else:
            steps = 16 if mode == "Flow16" else 1
            result = x.new_zeros((1, 2))
            for k in range(steps):
                t = 1 - k/steps
                times = x.new_tensor([[t, 0 if mode_key(mode) == "Flow" else t]])
                result -= model(torch.cat((x, result, times), dim=1)) / steps
        return (result[0]*3).clamp(-5, 5).double().numpy()


def clipped_margins(centres, bases, clearance):
    """Independent vectorized box against 0..30 mm slab, over all hold frames."""
    vertices = centres[:, None, :] + CORNERS @ bases.transpose(0, 2, 1)
    low, high = (vertices[:, column] for column in EDGES.T)
    z = vertices[:, :, 2]
    radius = np.max(np.abs(vertices[:, :, :2]), axis=2)
    radius[(z < 0) | (z > 30)] = -np.inf
    extent = radius.max(axis=1)
    delta = high-low
    for plane in (0, 30):
        with np.errstate(invalid="ignore", divide="ignore"):
            t = (plane-low[:, :, 2])/delta[:, :, 2]
        valid = (t > 0) & (t < 1)
        xy = low[:, :, :2] + np.where(valid, t, 0)[:, :, None]*delta[:, :, :2]
        largest = np.where(valid, np.abs(xy).max(axis=2), -np.inf)
        extent = np.maximum(extent, largest.max(axis=1))
    return 5 + clearance - extent


def smooth(x):
    v = np.clip(x, 0, 1)
    return v*v*(3-2*v)


def interpolate(q, pos):
    left = np.floor(pos).astype(int)
    fraction = np.expand_dims(pos-left, -1)
    return q[left] + (q[np.minimum(80, left+1)]-q[left])*fraction


class Planner:
    def __init__(self, model):
        self.model = model
        self.data = mujoco.MjData(model)
        self.data.qpos[:] = NOMINAL
        mujoco.mj_fwdPosition(model, self.data)
        self.origin = self.data.site_xpos[0].copy()
        self.rotation = self.data.site_xmat[0].copy().reshape(3, 3)
        self.lower, self.upper = model.jnt_range[ACTIVE].T
        self.identity = np.eye(6)*4e-5

    def residual(self, q, position):
        self.data.qpos[:] = q
        mujoco.mj_fwdPosition(self.model, self.data)
        result = np.empty(6)
        result[:3] = 5*(position-self.data.site_xpos[0])
        r = self.rotation @ self.data.site_xmat[0].reshape(3, 3).T
        result[3:] = [r[2, 1]-r[1, 2], r[0, 2]-r[2, 0], r[1, 0]-r[0, 1]]
        result[3:] *= .5
        return result

    def route(self, x_mm, y_mm):
        """Solve the six active joints by damped least squares at 81 positions."""
        side, across, axis = self.rotation.T
        positions = self.origin - np.outer(.075*(1-smooth(np.arange(81)/80)), axis)
        positions += side*(x_mm/1000) + across*(y_mm/1000)
        path = np.empty((81, 7))
        jac = np.empty((6, 6))
        q = NOMINAL.copy()
        for index, target in enumerate(positions):
            for _ in range(32):
                error = self.residual(q, target)
                if error @ error < 4e-8:
                    break
                for k, joint in enumerate(ACTIVE):
                    delta = q.copy()
                    delta[joint] += .0001
                    jac[:, k] = (self.residual(delta, target)-error)/.0001
                step = np.linalg.solve(jac.T @ jac + self.identity, -jac.T @ error)
                q[ACTIVE] = np.clip(q[ACTIVE] + np.clip(step, -.22, .22), self.lower, self.upper)
            path[index] = q
        return path

    def shared(self):
        """Commands at 2 ms intervals, from reset to the end of withdrawal."""
        straight = self.route(0, 0)
        paths = [straight] + [self.route(x, y) for x, y in [(1.2, 0), (0, 1.2), (-1.2, 0), (0, -1.2)]] + [straight]
        index = np.arange(1150)
        loc = 80*np.clip((index-125)/1250, 0, 1)
        start = loc[940]
        loc[940:1060] = start + .35*smooth(np.arange(120)/30)
        loc[1060:] = start + .35 + (42-start-.35)*smooth(np.arange(90)/90)
        out = interpolate(straight, loc)
        for j in range(5):
            span = slice(940+j*24, 940+(j+1)*24)
            a, b = (interpolate(p, loc[span]) for p in paths[j:j+2])
            out[span] = a + (b-a)*smooth(np.arange(24)/24)[:, None]
        self.at42 = straight[42]
        return out

    def corrected(self, shift):
        path = self.route(*shift)
        move = self.at42 + (path[42]-self.at42)*smooth(np.arange(80)/80)[:, None]
        insert = interpolate(path, 42 + 38*np.minimum(1, np.arange(770)/450))
        return np.vstack((move, insert))


class Experiment:
    def __init__(self, substeps):
        if sha(MODEL.read_bytes()) != json.loads((DATA / "models.json").read_text())["modelSha256"]:
            raise ValueError("Unexpected FR3 model")
        self.model = m = mujoco.MjModel.from_binary_path(str(MODEL))
        if (m.nq, m.nu, m.nmocap, m.nsensordata) != (7, 7, 4, 6):
            raise ValueError("Unknown model topology")
        self.substeps = substeps
        m.opt.timestep = .002 / substeps
        self.initial = mujoco.MjData(m)
        self.state = mujoco.MjData(m)
        self.ik = Planner(m)
        self.commands = self.ik.shared()
        self.plug = m.geom("plug").id
        self.colliders = [i for i in range(m.ngeom) if i == self.plug or m.geom(i).name.startswith("socket-wall-")]
        self.walls = [(m.body(f"wall-{a}-{s}").mocapid[0], a, s) for a, s in product(range(2), [-1, 1])]
        self.scale = np.array([1., 1., 1., 1000., 1000., 1000.])

    def advance(self, data, sequence, forces, bias):
        # Keep the first substep's bias and wrist reading for each motor tick.
        m, n = self.model, self.substeps
        for i, ctrl in enumerate(sequence):
            data.ctrl[:] = ctrl
            data.qfrc_applied[:] = bias
            mujoco.mj_step(m, data)
            bias[:] = data.qfrc_bias
            forces[i] = data.sensordata
            if n > 1:
                mujoco.mj_step(m, data, nstep=n-1)

    def observe(self, fixture):
        c, time_ms, x, y = fixture
        m, data = self.model, self.initial
        m.geom_solref[self.colliders, 0] = time_ms/1000
        mujoco.mj_resetData(m, data)
        self.clearance = c
        side, across, axis = self.ik.rotation.T
        self.origin = self.ik.origin + .020*axis - (x*side + y*across)/1000
        for index, dim, sign in self.walls:
            data.mocap_pos[index] = self.origin + sign*(c-2)*self.ik.rotation[:, dim]/1000
        data.qpos[:] = data.ctrl[:] = self.commands[0]
        mujoco.mj_forward(m, data)
        data.qfrc_applied[:] = data.qfrc_bias
        mujoco.mj_forward(m, data)
        self.tare = data.sensordata.copy()
        self.bias = data.qfrc_bias.copy()
        self.readings = np.empty((2000, 6))
        self.advance(data, self.commands, self.readings[:1150], self.bias)
        return (self.readings[940:1061:5]-self.tare) * self.scale

    def finish(self, shift, *, samples=None):
        m, d = self.model, self.state
        mujoco.mj_copyData(d, m, self.initial)
        bias = self.bias.copy()
        commands = self.ik.corrected(shift)
        self.advance(d, commands[:750], self.readings[1150:1900], bias)
        centers = np.empty((101, 3))
        rotations = np.empty((101, 3, 3))
        for j in range(101):
            if j:
                self.advance(d, commands[749+j:750+j], self.readings[1899+j:1900+j], bias)
            mujoco.mj_fwdPosition(m, d)
            centers[j] = 1000 * ((d.geom_xpos[self.plug]-self.origin) @ self.ik.rotation)
            rotations[j] = self.ik.rotation.T @ d.geom_xmat[self.plug].reshape(3, 3)
        if abs(d.time-4) > 1e-7 or not np.isfinite(centers).all() or not np.isfinite(self.readings).all():
            raise ValueError("Unstable or truncated trajectory")
        tip = centers + 20*rotations[:, :, 2]
        margin = clipped_margins(centers, rotations, self.clearance)
        seated = (tip[:, 2] >= 24) & np.isfinite(margin) & (margin >= 0)
        if samples is not None:
            samples.update(depthMm=tip[:, 2].tolist(),
                           gapMm=[float(v) if np.isfinite(v) else None for v in margin],
                           seated="".join(str(int(v)) for v in seated))
        force = np.linalg.norm(self.readings[:, :3]-self.tare[:3], axis=1)
        return dict(shiftX=shift[0], shiftY=shift[1], depthMm=tip[-1, 2],
                    marginMm=margin[-1] if np.isfinite(margin[-1]) else None,
                    peakN=force.max(), impulseNs=.002*force.sum(), seated=bool(seated[-1]), held=bool(seated.all()))
