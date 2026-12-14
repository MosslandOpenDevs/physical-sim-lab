"""Render the eight public MJCF catalog previews. Requires MuJoCo and cwebp."""
import argparse
from pathlib import Path
import subprocess

import mujoco as mj
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
WIDTH, HEIGHT = 640, 356
# Scene, time in milliseconds, camera target [m], distance [m], azimuth, elevation.
VIEWS = [
    ("drop-test", 205, [0, 0, .21], 1.06, 130, -23),
    ("stack-test", 337, [0, 0, .25], 1.14, 123, -24),
    ("ramp-test", 800, [-.39, 0, 1.04], 1.86, 122, -31),
    ("robot-tray", 575, [0, 0, .42], 1.42, 120, -22),
    ("rack-cable", 470, [-.12, -.08, .51], 1.54, 58, -20),
    ("rack-cable-cases/interactive", 1300, [.22, 0, .54], .60, 65, -29),
    ("wafer-transfer", 650, [.25, 0, .32], 1.07, 121, -34),
    ("fixture-fit", 205, [0, 0, .18], 1.55, 158, -31),
]


def render(folder, scene, ms, center, distance, azimuth, elevation):
    model = mj.MjModel.from_xml_path(str(ROOT / "scenes" / (scene + ".xml")))
    data = mj.MjData(model)
    if scene.endswith("interactive"):
        data.ctrl[model.actuator("insert-mm").id] = 455
        data.ctrl[model.actuator("alignment-offset-mm").id] = 30
    mj.mj_step(model, data, nstep=round(ms / (1e3 * model.opt.timestep)))
    mj.mj_forward(model, data)
    if not np.isclose(data.time * 1e3, ms) or not np.isfinite(data.qpos).all():
        raise ValueError(scene)
    camera = mj.MjvCamera()
    mj.mjv_defaultFreeCamera(model, camera)
    camera.lookat[:] = center
    camera.distance = distance
    camera.azimuth = azimuth
    camera.elevation = elevation
    with mj.Renderer(model, HEIGHT, WIDTH) as renderer:
        renderer.update_scene(data, camera=camera)
        rgb = renderer.render()
    dest = folder / ("mjcf-" + Path(scene).name + ".webp")
    ppm = f"P6\n{WIDTH} {HEIGHT}\n255\n".encode("ascii") + rgb.tobytes()
    subprocess.run(["cwebp", "-quiet", "-q", "88", "-m", "6", "-o", str(dest), "--", "-"],
                   input=ppm, check=True)
    print(scene, ms, f"{dest.stat().st_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="web/public/explore/art or a new directory for a test")
    output = parser.parse_args().folder
    output.mkdir(exist_ok=True, parents=True)
    for view in VIEWS:
        render(output, *view)
