"""Shared model, sampling and native backend for the G1 foothold study.

Builds small drop rigs from the left ankle of the lab's checked-in G1. The
matching BSD notice is copied with the models into the research archive.
"""

import gzip
from hashlib import sha256
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile

import mujoco as mj
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ROBOTS = ROOT/"web/public/robots"
DATA = ROBOTS/"foothold/data"
NAME = "g1-foothold-v1"
MODES = ("Fixed", "FixedUpright", "Ankle", "AnkleUpright")
ANGLES = (0, 30, 60, 90)
DRAWS = 48
DT = (2000, 1000)
STEPS = (.002, .001)
NOMINAL = (.15, 0., -.30, 0., 0.)  # forward, lateral, vertical, roll, pitch
FIELDS = ("code", "flags", "firstS", "slideM", "endSlideM", "heightM", "roll", "pitch", "tilt",
          "anklePitch", "ankleRoll", "triangleM2", "peakN", "peakS")
STATES = ("Held", "Slid", "Tipped", "Fell")
MODEL = gzip.decompress((ROBOTS/"g1/g1.mjb.gz").read_bytes())
G1 = mj.MjModel.from_binary_path("g1.mjb", assets={"g1.mjb": MODEL})
J = ("left_ankle_pitch_joint", "left_ankle_roll_joint")
L = ("left_ankle_pitch_link", "left_ankle_roll_link")
R = .095  # radius of the spherical load
H = .18   # virtual load COM above the pitch joint
A = .017558  # distance between G1 ankle joint origins
OFFSET = np.array([.035, 0, -.035-A])  # bottom center in the neutral pitch frame
HALF = (.090, .035, .006)


def sha(raw):
    return sha256(raw).hexdigest()


def fmt(a):
    return " ".join(format(x, ".17g") for x in a)


def axis(n=1, pitch=.01):
    return [round((k-(n-1)/2)*pitch, 7) for k in range(n)]


def geometry(name, width=None, base=None):
    """Contact boxes [xmin, xmax, ymin, ymax, top], heights relative to the top tread."""
    terrain = {"name": name, "boxes": [], "slope": 0.0, "x": axis(), "y": axis()}
    surface = terrain["boxes"]
    if name == "flat":
        surface.append([-1, 1, -1, 1, 0.0])
    elif name == "edge":
        surface.extend([[0, 1, -1, 1, 0], [-1, 0, -1, 1, -(base or .16)]])
        terrain["x"] = axis(33, .01)
    elif name == "gap":
        r = (width or .23)*.5
        surface.extend([[-1, -r, -1, 1, 0], [r, 1, -1, 1, 0]])
        terrain["x"] = axis(41, .012)
    elif name == "rail":
        r = (width or .1)*.5
        surface.append([-1, 1, -r, r, 0])
        terrain["y"] = axis(31, .009)
    elif name == "island":
        a, b = (width or .18)*.5, (base or .15)*.5
        surface.append([-a, a, -b, b, 0])
        terrain.update(x=axis(17, .02), y=axis(15, .02))
    elif name == "tiles":
        r, offset = (width or .085)*.5, base or .04
        surface.extend([[-.38, -r, -.28, offset, 0], [r, .38, -offset, .28, 0]])
        terrain.update(x=axis(19, .02), y=axis(15, .02))
    elif name == "ramp":
        terrain["slope"] = math.radians(width or 18)
    else:
        raise ValueError(name)
    if name in ("gap", "rail", "island", "tiles"):
        surface.append([-1, 1, -1, 1, -.38])
    return terrain


TERRAINS = [geometry(k) for k in ("flat", "edge", "gap", "rail", "island", "tiles", "ramp")]


def terrain_shape(g):
    """One ground plane or box solids, also used by the browser display."""
    if g["slope"]:
        return [{"center": [0, 0, 0], "size": [1.45, 1., .05], "slope": g["slope"]}]
    return [dict(center=[(x0+x1)/2, (y0+y1)/2, (z-.46)/2],
                 size=[(x1-x0)*.5, (y1-y0)*.5, (z+.46)*.5], slope=0.0)
            for x0, x1, y0, y1, z in g["boxes"]]


def mjcf(g, free):
    """Keep the joint origins, inertias, range and effort limits. Use a flat sole."""
    def inertia(i):
        body = G1.body(L[i])
        return (f'<inertial pos="{fmt(body.ipos)}" quat="{fmt(body.iquat)}" '
                f'mass="{fmt(body.mass)}" diaginertia="{fmt(body.inertia)}"/>')

    def joint(i):
        if not free:
            return ""
        j = G1.jnt(J[i])
        return (f'<joint name="{J[i]}" axis="{fmt(j.axis)}" range="{fmt(j.range)}" '
                f'armature="{fmt(G1.dof_armature[j.dofadr])}" damping="{fmt(G1.dof_damping[j.dofadr])}" '
                f'frictionloss="{fmt(G1.dof_frictionloss[j.dofadr])}" actuatorfrcrange="{fmt(G1.jnt_actfrcrange[j.id])}"/>')

    terrain = []
    for i, part in enumerate(terrain_shape(g)):
        slope = part["slope"]
        kind = "plane" if slope else "box"
        terrain.append(f'<geom name="ground-{i}" type="{kind}" pos="{fmt(part["center"])}" '
                       f'size="{fmt(part["size"])}" euler="0 {-slope} 0"/>')
    motors = "\n".join(f'<motor joint="{j}"/>' for j in J) if free else ""
    I = 2/5*35*R**2
    template = f"""<mujoco model="G1 left ankle drop">
  <compiler angle="radian" fusestatic="false"/>
  <option timestep="0.002" solver="Newton" cone="elliptic" integrator="implicitfast"
          impratio="10" iterations="30" tolerance="1e-10"/>
  <default><geom condim="3" friction="0.65 0.005 0.0001" solref="0.006 1"
                 solimp="0.95 0.99 0.001"/></default>
  <worldbody>
    {" ".join(terrain)}
    <body name="load" pos="0 0 .1">
      <freejoint/>
      <inertial pos="0 0 {H}" mass="35" diaginertia="{I} {I} {I}"/>
      <body name="{L[0]}">
        {inertia(0)}
        {joint(0)}
        <body name="{L[1]}" pos="0 0 -{A}">
          {inertia(1)}
          {joint(1)}
          <geom name="sole" type="box" pos="0.035 0 -0.029" size="{fmt(HALF)}" priority="1"/>
        </body>
      </body>
    </body>
  </worldbody>
  <actuator>{motors}</actuator>
</mujoco>
"""
    return "\n".join(line.rstrip() for line in template.split("\n"))


def rig(g, free, path):
    model = mj.MjModel.from_xml_string(mjcf(g, free))
    if (model.nq != (9 if free else 7) or model.body("load").id != 1 or
            model.geom("sole").id != model.ngeom-1):
        raise ValueError("Unexpected rig layout")
    mj.mj_saveModel(model, str(path))


def draws(rng, n):
    return rng.uniform([17.5, .30, 0, 0], [52.5, 1, .30, 2*math.pi], (n, 4))


def bank():
    return draws(np.random.default_rng(20261201), DRAWS)


def sites(g):
    return np.array([(x, y, math.radians(angle)) for angle in ANGLES for y in g["y"] for x in g["x"]])


def rotation(yaw, pitch, roll):
    """Batch Rz(yaw) Ry(pitch) Rx(roll). Return scalar-first unit quaternions."""
    cy, cp, cr = np.cos(.5*np.array([yaw, pitch, roll]))
    sy, sp, sr = np.sin(.5*np.array([yaw, pitch, roll]))
    return np.column_stack((cy*cp*cr+sy*sp*sr, cy*cp*sr-sy*sp*cr, cy*sp*cr+sy*cp*sr, sy*cp*cr-cy*sp*sr))


def trial_inputs(g, pose, velocity, forces):
    """Produce root position, quaternion, world velocity, load and push in SI."""
    yaw = pose[:, 2]
    vx, vy, vz, roll, pitch = velocity.T
    quat = rotation(yaw, pitch, roll)
    u, v = quat[:, :1], quat[:, 1:]

    def rotate(point):
        cross = np.cross(v, point)
        return point + 2*(u*cross+np.cross(v, cross))

    sx, sy = np.sin(yaw), np.cos(yaw)
    xyz = np.column_stack((pose[:, :2], np.zeros(len(yaw))))
    tan = math.tan(g["slope"])
    support = []
    for x in (-HALF[0], HALF[0]):
        for y in (-HALF[1], HALF[1]):
            corner = rotate(np.array([x, y, 0]))
            support.append(tan*(xyz[:, 0]+corner[:, 0])-corner[:, 2])
    # Gaps start at the height of the adjacent upper surface, even when no
    # part of the foot will touch that surface. Prevent initial penetration.
    xyz[:, 2] = .015+np.maximum.reduce(support)
    return np.column_stack((xyz-rotate(OFFSET), quat, sy*vx-sx*vy, sx*vx+sy*vy, vz, forces))


def primary(g):
    poses = np.repeat(sites(g), DRAWS, axis=0)
    return trial_inputs(g, poses, np.tile(NOMINAL, (len(poses), 1)), np.tile(bank(), (len(sites(g)), 1)))


def heights(g, pose, pitch_mm=40):
    """A 240 × 120 mm view, centered on the sole and rotated with heading."""
    if pitch_mm not in (40, 20, 10):
        raise ValueError("Unsupported sampling pitch")
    x, y, yaw = pose.T
    cs, sn = np.cos(yaw), np.sin(yaw)
    cols = []
    for a in np.linspace(-.12, .12, 240//pitch_mm+1):
        for b in np.linspace(-.06, .06, 120//pitch_mm+1):
            u = x + cs*a - sn*b
            v = y + sn*a + cs*b
            z = u*math.tan(g["slope"]) if g["slope"] else np.full(len(x), -.50)
            for x0, x1, y0, y1, level in g["boxes"]:
                valid = (u >= x0-1e-10) & (u <= x1+1e-10) & (v >= y0-1e-10) & (v <= y1+1e-10)
                z[valid] = np.maximum(z[valid], level)
            cols.append(z)
    return np.column_stack(cols)


def features(g, pose, velocity):
    """28 terrain heights on a 7 × 4 grid plus local touchdown state."""
    return np.column_stack((heights(g, pose), velocity))


def native_compiler(output):
    """Link the command-line runner with the current MuJoCo wheel."""
    if mj.__version__ != "4.1.0" or sys.byteorder != "little":
        raise RuntimeError("Use MuJoCo 4.1.0 and a little-endian host")
    base = Path(mj.__file__).parent
    lib = next(base.glob("libmujoco*.dylib" if sys.platform == "darwin" else "libmujoco.so*"))
    search = base
    if sys.platform == "darwin":
        # The wheel ships a standalone dylib with a framework install name.
        # Recreate its lookup layout in the temporary build directory.
        search = output.resolve().parent
        alias = search/"mujoco.framework/Versions/A"/lib.name
        alias.parent.mkdir(parents=True, exist_ok=True)
        if not alias.exists():
            alias.symlink_to(lib)
    cmd = ["c++", "-std=c++17", "-O3", "-ffp-contract=off", "-I", str(base/"include"),
           str(ROOT/"scripts/g1_foothold.cpp"), str(lib), "-Wl,-rpath,"+str(search), "-o", str(output)]
    subprocess.run(cmd, check=True)


def run(exe, binary, dt, upright, inputs, *, hold_2ms=False, tail=False):
    args = [str(exe), str(binary), str(dt), "1" if upright else "0"]
    if hold_2ms:
        args.append("--hold-2ms")
    if tail:
        args.append("--tail")
    data = np.asarray(inputs, dtype="<f8")
    if data.shape != (len(data), 14) or not np.isfinite(data).all():
        raise ValueError("Bad input rows")
    p = subprocess.run(args, input=data.tobytes(), stdout=subprocess.PIPE, check=True)
    out = np.frombuffer(p.stdout, dtype="<f8").reshape(len(data), len(FIELDS)+(21 if tail else 0))
    if not np.isfinite(out).all():
        raise RuntimeError("Invalid simulation output")
    return out


def probe():
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        exe = work/"run"
        native_compiler(exe)
        for g in TERRAINS:
            sample = primary(g)
            selected = sample[::max(1, len(sample)//200)]
            for free in (False, True):
                rig(g, free, work/"test.mjb")
                for upright in (False, True):
                    data = run(exe, work/"test.mjb", .002, upright, selected)
                    counts = np.bincount(data[:, 0].astype(int), minlength=4)
                    print(g["name"], free, upright, len(selected), counts.tolist(),
                          np.round(np.median(data, 0)[[2, 3, 5, 8, 11, 12]], 4).tolist(), flush=True)


if __name__ == "__main__":
    probe()
