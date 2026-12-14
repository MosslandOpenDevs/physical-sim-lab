"""Generate primary and halved-step foot-drop labels plus separate learning data."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import json
from pathlib import Path
import shutil
import tempfile

import mujoco as mj
import numpy as np

from g1_foothold import (ANGLES, DATA, DRAWS, DT, FIELDS, G1, H, HALF, J, MODEL, MODES, NAME,
                         NOMINAL, OFFSET, R, ROBOTS, STATES, STEPS, TERRAINS, bank, draws,
                         geometry, mjcf, native_compiler, primary, rig, run, sha, sites,
                         terrain_shape, trial_inputs)


def generate_terrain(g, exe, out):
    name = g["name"]
    states = primary(g)
    config = {**g, "parts": terrain_shape(g), "files": {}, "sites": len(sites(g))}
    rigs = []
    for free in (False, True):
        key = "ankle" if free else "fixed"
        path = out/"models"/f"{name}-{key}.mjb"
        path.with_suffix(".xml").write_text(mjcf(g, free))
        rig(g, free, path)
        rigs.append(path)
        for file in (path, path.with_suffix(".xml")):
            config["files"][file.relative_to(out).as_posix()] = sha(file.read_bytes())
    for us, dt in zip(DT, STEPS, strict=True):
        path = out/"records"/f"{name}-{us}.bin"
        with path.open("wb") as stream:
            for k, mode in enumerate(MODES):
                data = run(exe, rigs[k//2], dt, k % 2, states)
                if not np.array_equal(data[:, 0], np.where(data[:, 1].astype(int) & 1, 3,
                                      np.where(data[:, 1].astype(int) & 62, 2,
                                      np.where(data[:, 1].astype(int) & 64, 1, 0)))):
                    raise ArithmeticError("Inconsistent contact outcome")
                stream.write(data.astype("<f4").tobytes())
                print(name, us, mode, len(data), np.bincount(data[:, 0].astype(int), minlength=4).tolist(),
                      flush=True)
        config["files"][path.relative_to(out).as_posix()] = sha(path.read_bytes())
    return config


def learning_terrains():
    """Distinct shape settings for training, validation and the displayed maps."""
    sizes = {
        "edge": [(.0, v) for v in (.05, .10, .14, .19, .22, .12)],
        "gap": [(v,) for v in (.06, .12, .18, .24, .3, .21)],
        "rail": [(v,) for v in (.045, .075, .09, .125, .17, .11)],
        "island": [(.11, .11), (.14, .20), (.19, .13), (.22, .18), (.27, .26), (.21, .15)],
        "tiles": [(.05, .05), (.08, .08), (.1, .02), (.13, .03), (.16, .06), (.09, .06)],
        "ramp": [(v,) for v in (-22, -10, 8, 15, 23, 12)],
    }
    for split, indices in (("train", range(5)), ("validation", [5])):
        for key, pairs in sizes.items():
            for i in indices:
                yield split, geometry(key, *pairs[i])


def learn_group(task, exe, work):
    index, (split, g) = task
    rng = np.random.default_rng(2106+index)
    n = 4096 if split == "train" else 1024
    limits = {"gap": (.28, .14), "rail": (.15, .165), "ramp": (0., .20)}.get(g["name"], (.20, .19))
    extent = np.array([*limits, np.pi])
    pose = rng.uniform(-extent, extent, (n, 3))
    velocity = rng.uniform([-.20, -.20, -.60, -.15, -.15], [.50, .20, -.05, .15, .15], (n, 5))
    forces = draws(rng, n)
    states = trial_inputs(g, pose, velocity, forces)
    path = work/f"fit-{index}.mjb"
    rig(g, True, path)
    data = run(exe, path, .002, True, states)
    print(split, index, g["name"], n, int((data[:, 0] == 0).sum()), flush=True)
    return {"split": split, "shape": g, "rows": n}, np.column_stack((pose, velocity, forces, data[:, :2]))


def write_json(out, name, obj):
    (out/name).write_text(json.dumps(obj, indent=2, allow_nan=False)+"\n")


def generate(out, workers):
    (out/"models").mkdir(exist_ok=True, parents=True)
    (out/"records").mkdir(exist_ok=True)
    if not np.allclose(G1.jnt_actfrcrange[[G1.jnt(j).id for j in J]], [[-50, 50], [-50, 50]]):
        raise ValueError("Wrong source joint limits")
    shutil.copyfile(ROBOTS/"g1/UNITREE-LICENSE.txt", out/"models/UNITREE-LICENSE.txt")
    with tempfile.TemporaryDirectory() as temp, ThreadPoolExecutor(max_workers=workers) as pool:
        work = Path(temp)
        exe = work/"simulate"
        native_compiler(exe)
        # Start with the 1-D maps for early feedback, then the more costly
        # two-dimensional maps. Each subprocess owns its model and state.
        config = list(pool.map(partial(generate_terrain, exe=exe, out=out), TERRAINS))
        n = sum(g["sites"] for g in config)
        meta = {
            "study": NAME, "sourceSha256": sha(MODEL), "engine": "MuJoCo "+mj.__version__,
            "anglesDeg": ANGLES, "modes": MODES, "outcomes": STATES, "dtUs": DT,
            "nominal": NOMINAL, "soleHalfSizeM": HALF, "bottomM": OFFSET.tolist(),
            "loadHeightM": H, "loadRadiusM": R, "horizonS": .6, "dropM": .015,
            "draws": bank().tolist(), "drawColumns": ["massKg", "friction", "pushFraction", "pushAngleRad"],
            "dtype": "<f4", "fields": FIELDS, "sites": n,
            "rows": n*DRAWS*len(MODES)*len(DT), "terrains": config,
        }
        write_json(out, "rigs.json", meta)
        print("maps", n, meta["rows"], flush=True)
        groups = []
        path = out/"fitting.bin"
        total = 0
        with path.open("wb") as stream:
            for spec, values in pool.map(partial(learn_group, exe=exe, work=work), enumerate(learning_terrains())):
                groups.append({"offset": total, **spec})
                stream.write(values.astype("<f8").tobytes())
                total += len(values)
        write_json(out, "fitting.json", {
            "study": NAME, "dtype": "<f8", "fields": ["xM", "yM", "yaw", "vx", "vy", "vz", "roll",
                "pitch", "massKg", "friction", "pushFraction", "pushAngle", "code", "flags"],
            "groups": groups, "model": MODES[-1], "dtUs": 2000, "rows": total,
            "sha256": sha(path.read_bytes()),
        })


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--verify", action="store_true", help="Compare the output to the published files")
    args = parser.parse_args()
    if args.verify and args.output.resolve() == DATA.resolve():
        raise ValueError("Use a separate verification directory")
    generate(args.output, args.workers)
    if args.verify:
        for path in args.output.rglob("*"):
            if path.is_file() and path.read_bytes() != (DATA/path.relative_to(args.output)).read_bytes():
                raise ValueError("Different output "+str(path))


if __name__ == "__main__":
    main()
