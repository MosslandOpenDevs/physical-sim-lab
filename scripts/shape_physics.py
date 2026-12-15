"""Native MuJoCo experiment for a box plug and two pairs of physical box walls.

The four wall transforms define the socket. Insertion tests are computed
independently from the plug transform in the local frame. The learning code
gets a copy of 25 x 20 sensor readings and no handle to the simulator.
"""
from itertools import product

import mujoco as mj
import numpy as np

from fr3_step_runtime import CORNERS, EDGES, Planner, interpolate, smooth
from shape_protocol import SPEC, MODEL, SPLIT, HOLD, WINDOW, N, sha

WRENCH_UNIT = np.array([1., 1., 1., 1000., 1000., 1000.])


def aperture(family, clearance):
    angles = np.deg2rad(SPEC["families"][family])
    normals = np.stack((np.cos(angles), np.sin(angles)), axis=1)
    normals[abs(normals) < 1e-15] = 0
    half = 5*np.sum(abs(normals), axis=1) + clearance
    assert np.linalg.det(normals) > .8 and clearance > 0
    # Confirm that the inside faces meet inside the finite 26 mm span of
    # each panel, including the two remote corners of the oblique fixture.
    corners = np.linalg.solve(normals, (np.array(list(product([-1, 1], repeat=2)))*half).T)
    assert np.max(abs(normals[:, ::-1] * [-1, 1] @ corners)) < 13
    return normals, half


def envelope(centres, orientations, normals, half):
    """Minimum normal gap of the part inside the closed 0..30 mm slab.

    The clipped vertices are original corners inside the slab and intersections
    with either end plane. Project before interpolation to use just two axes.
    A plug outside the slab returns NaN and cannot qualify as seated.
    """
    points = centres[:, None, :] + CORNERS @ orientations.transpose(0, 2, 1)
    xy = points[:, :, :2] @ normals.T
    z = points[:, :, 2]
    extent = np.where(((z >= 0) & (z <= 30))[:, :, None], abs(xy), -np.inf).max(axis=1)
    low, high = EDGES.T
    z0, z1 = z[:, low], z[:, high]
    start, end = xy[:, low], xy[:, high]
    for plane in (0, 30):
        row, edge = np.where((z0-plane)*(z1-plane) < 0)
        if not len(row):
            continue
        t = (plane-z0[row, edge])/(z1[row, edge]-z0[row, edge])
        intersections = start[row, edge] + t[:, None]*(end[row, edge]-start[row, edge])
        np.maximum.at(extent, row, abs(intersections))
    result = (half - extent).min(axis=1)
    result[~np.isfinite(result)] = np.nan
    return result


def contact(m, d, plug, walls, forces):
    load = 0.
    active = False
    for j, item in enumerate(d.contact):
        a, b = item.geom
        if not ((a == plug and b in walls) or (b == plug and a in walls)) or item.efc_address < 0:
            continue
        active = True
        mj.mj_contactForce(m, d, j, forces)
        load += max(0., forces[0])
    return active, load


def final_duration(seated):
    misses = np.flatnonzero(~seated)
    if not len(misses):
        return (len(seated)-1)*2
    return max(0, (len(seated)-2-int(misses[-1]))*2)


def label(depth, gap, seated):
    if seated[-HOLD:].all():
        return "held"
    if seated[-1]:
        return "late"
    if depth[-1] < 24:
        return "shallow"
    return "interference" if np.isfinite(gap[-1]) else "outside"


class Socket:
    def __init__(self, integration_us):
        if mj.__version__ != "4.1.0" or sha(MODEL.read_bytes()) != SPEC["modelSha256"]:
            raise RuntimeError("The model or MuJoCo version changed")
        if integration_us not in (250, 500, 2000):
            raise ValueError("Unsupported integration interval")
        self.m = m = mj.MjModel.from_binary_path(str(MODEL))
        assert (m.nq, m.nv, m.nu, m.nmocap, m.nsensordata) == (7, 7, 7, 4, 6)
        self.us = integration_us
        self.substeps = 2000 // integration_us
        m.opt.timestep = integration_us/1e6
        self.start, self.tail = mj.MjData(m), mj.MjData(m)
        self.planner = planner = Planner(m)
        self.commands = {"probe": planner.shared()}
        loc = 80*np.clip((np.arange(SPLIT)-125)/1250, 0, 1)
        loc[940:1060] = loc[940] + .35*smooth(np.arange(120)/30)
        loc[1060:] = loc[940] + .35 + (42-loc[940]-.35)*smooth(np.arange(90)/90)
        self.commands["straight"] = interpolate(planner.route(0, 0), loc)
        for span in (slice(0, 940), slice(1060, None)):
            assert np.array_equal(self.commands["probe"][span], self.commands["straight"][span])
        self.walls = {}
        for dim, sign in product(range(2), [-1, 1]):
            geom = m.geom(f"socket-wall-{dim}-{sign}").id
            mocap = int(m.body(f"wall-{dim}-{sign}").mocapid[0])
            assert mocap >= 0 and m.geom_size[geom, dim] == .003 and m.geom_size[geom, 2] == .015
            self.walls[geom] = (mocap, dim, sign)
        self.plug = m.geom("plug").id
        assert np.array_equal(m.geom_size[self.plug], [.005, .005, .020])
        assert np.all(m.geom_solref[list(self.walls)+[self.plug], 0] == SPEC["contactTimeMs"]/1000)
        self.contact_force = np.empty(6)
        self.samples = np.empty((len(WINDOW), 20))
        self.wrench = np.empty((N, 6))
        self.q = np.empty((N+1, 7))
        self.vel = np.empty_like(self.q)
        self.target = np.empty((N, 7))
        self.active = np.zeros(N, dtype=bool)
        self.load = np.zeros(N)
        self.centres = np.empty((N+1, 3))
        self.bases = np.empty((N+1, 3, 3))
        self.rotation = planner.rotation
        self.prepared = False

    def place(self, family, clearance, dx, dy):
        normals, half = aperture(family, clearance)
        self.normals, self.half = normals, half
        self.fixture = (family, clearance, dx, dy)
        m, d, axes = self.m, self.start, self.rotation
        mj.mj_resetData(m, d)
        self.origin = self.planner.origin + axes @ np.array([-dx, -dy, 20.])/1000
        for geom, (mocap, dim, sign) in self.walls.items():
            u, v = normals[dim]
            # A local x face points along (u,v) for pair 0, a local y
            # face points along it for pair 1. Preserve the insertion axis.
            ca, sa = (u, v) if dim == 0 else (v, -u)
            rotation = axes @ np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1.]])
            mj.mju_mat2Quat(d.mocap_quat[mocap], np.ascontiguousarray(rotation.ravel()))
            normal = rotation[:, dim]
            d.mocap_pos[mocap] = self.origin + sign*(half[dim]-7)*normal/1000
        d.qpos[:] = d.ctrl[:] = self.commands["straight"][0]
        mj.mj_forward(m, d)
        d.qfrc_applied[:] = d.qfrc_bias
        mj.mj_forward(m, d)
        if d.ncon or np.any(d.qvel):
            raise ValueError("Initial overlap or velocity")
        self.tare = d.sensordata.copy()
        self.bias = d.qfrc_bias.copy()
        # Measure the actual physical walls, independently of our placement.
        for geom, (_, dim, sign) in self.walls.items():
            center = axes.T @ (d.geom_xpos[geom]-self.origin)*1000
            normal = axes.T @ d.geom_xmat[geom].reshape(3, 3)[:, dim]
            assert np.allclose(normal, [*normals[dim], 0], atol=1e-10, rtol=0)
            assert abs(sign*(center @ normal)-3-half[dim]) < 1e-8
            assert abs(center[2]-15) < 1e-8
        tip = axes.T @ (d.geom_xpos[self.plug]-self.origin)*1000
        tip += 20*axes.T @ d.geom_xmat[self.plug].reshape(3, 3)[:, 2]
        assert tip[2] < -45 and np.linalg.norm(tip[:2]-[dx, dy]) < .08
        self.initial_tip = tip

    def tick(self, d, commands, start, bias):
        m, n = self.m, self.substeps
        for i, ctrl in enumerate(commands, start):
            d.ctrl[:] = ctrl
            d.qfrc_applied[:] = bias
            self.q[i] = d.qpos
            self.vel[i] = d.qvel
            self.target[i] = ctrl
            # With this implicit integrator mj_step's position stage, wrench
            # and contact solution belong to the interval start.
            mj.mj_step(m, d)
            bias[:] = d.qfrc_bias
            self.centres[i] = d.geom_xpos[self.plug]
            self.bases[i] = d.geom_xmat[self.plug].reshape(3, 3)
            self.wrench[i] = d.sensordata
            self.active[i], self.load[i] = (contact(m, d, self.plug, self.walls, self.contact_force)
                                           if d.ncon else (False, 0.))
            if n > 1:
                mj.mj_step(m, d, nstep=n-1)

    def observe(self, family, clearance, dx, dy, path):
        self.prepared = False
        self.place(family, clearance, dx, dy)
        self.path = path
        self.tick(self.start, self.commands[path], 0, self.bias)
        assert abs(self.start.time-2.3) < 1e-8
        self.samples[:, :6] = (self.wrench[WINDOW]-self.tare)*WRENCH_UNIT
        self.samples[:, 6:13] = 1000*(self.target[WINDOW]-self.q[WINDOW])
        self.samples[:, 13:] = self.vel[WINDOW]
        assert np.isfinite(self.samples).all()
        self.prepared = True
        return self.samples.copy()

    def finish(self, shift):
        if not self.prepared:
            raise RuntimeError("Missing shared observation")
        shift = np.asarray(shift, dtype=float)
        if shift.shape != (2,) or not np.isfinite(shift).all() or np.max(abs(shift)) > 5:
            raise ValueError("Invalid shift")
        m, d = self.m, self.tail
        mj.mj_copyData(d, m, self.start)
        self.tick(d, self.planner.corrected(shift), SPLIT, self.bias.copy())
        if abs(d.time-4.) > 1e-8:
            raise RuntimeError("Truncated run")
        mj.mj_fwdPosition(m, d)
        self.q[N], self.vel[N] = d.qpos, d.qvel
        self.centres[N] = d.geom_xpos[self.plug]
        self.bases[N] = d.geom_xmat[self.plug].reshape(3, 3)
        centers = (self.centres-self.origin) @ self.rotation*1000
        bases = self.rotation.T @ self.bases
        self.xyz, self.axes = centers, bases
        self.depth = centers[:, 2] + 20*bases[:, 2, 2]
        self.gap = envelope(centers, bases, self.normals, self.half)
        self.seated = (self.depth >= 24) & np.isfinite(self.gap) & (self.gap >= 0)
        self.ft = (self.wrench-self.tare)*WRENCH_UNIT
        if not all(np.isfinite(x).all() for x in (self.q, self.vel, self.load, self.depth, self.ft)):
            raise ValueError("Non-finite measurement")
        indices = np.flatnonzero(self.active)
        first = int(indices[0]*2) if len(indices) else None
        peak = int(np.argmax(self.load))
        force = np.linalg.norm(self.ft[:, :3], axis=1)
        _, _, dx, dy = self.fixture
        handoff = self.gap[-HOLD:]
        outcome = label(self.depth, self.gap, self.seated)
        held_ms = final_duration(self.seated)
        assert (outcome == "held") == (held_ms >= 200)
        return dict(shiftXmm=shift[0], shiftYmm=shift[1],
                    errorMm=float(np.linalg.norm(shift+[dx, dy])),
                    firstContactMs=first, peakContactN=self.load[peak], peakContactMs=2*peak if self.load[peak] else None,
                    peakRetryN=np.max(self.load[SPLIT:]), peakWristN=force.max(),
                    contactImpulseNs=.002*self.load.sum(), depthMm=self.depth[-1],
                    gapMm=self.gap[-1] if np.isfinite(self.gap[-1]) else None,
                    holdGapMm=handoff.min() if np.isfinite(handoff).all() else None,
                    seatedSamples=int(self.seated[-HOLD:].sum()), heldMs=held_ms, outcome=outcome)

    def check_clock(self):
        """Independently reproject recorded joint poses at and near contact."""
        check = mj.MjData(self.m)
        for k in (0, 777, 940, 1023, 1150, 1613, 1900, 2000, int(np.argmax(self.load))):
            check.qpos[:] = self.q[k]
            mj.mj_fwdPosition(self.m, check)
            assert np.allclose(check.geom_xpos[self.plug], self.centres[k], atol=1e-12, rtol=0)
            assert np.allclose(check.geom_xmat[self.plug], self.bases[k].ravel(), atol=1e-12, rtol=0)
