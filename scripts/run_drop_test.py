import argparse
import csv
import json
import math
import platform
from contextlib import nullcontext
from importlib.metadata import version
from pathlib import Path

import mujoco
from pxr import Usd, UsdGeom, UsdPhysics


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SCENE = ROOT / "scenes" / "drop-test.usda"
DEFAULT_TIMESTEP = 0.001
DEFAULT_CONTACT_TIME_CONSTANT = 0.02
TRACE_COLUMNS = (
    "time_s", "center_z_m", "vertical_velocity_m_s", "contact_count",
    "min_contact_distance_m",
)


def vec3(value):
    return tuple(float(component) for component in value)


def cube_parameters(prim):
    cube = UsdGeom.Cube(prim)
    size = float(cube.GetSizeAttr().Get())
    translate = (0.0, 0.0, 0.0)
    scale = (1.0, 1.0, 1.0)
    for operation in UsdGeom.Xformable(prim).GetOrderedXformOps():
        if operation.GetOpType() == UsdGeom.XformOp.TypeTranslate:
            translate = vec3(operation.Get())
        elif operation.GetOpType() == UsdGeom.XformOp.TypeScale:
            scale = vec3(operation.Get())
        else:
            raise ValueError(f"Unsupported transform on {prim.GetPath()}: {operation.GetOpName()}")
    half_extents = tuple(size * component / 2.0 for component in scale)
    return translate, half_extents


def load_scene(scene_path):
    stage = Usd.Stage.Open(str(scene_path))
    if not stage:
        raise ValueError(f"Could not open {scene_path}")
    if UsdGeom.GetStageUpAxis(stage) != UsdGeom.Tokens.z:
        raise ValueError("This runner currently requires a Z-up stage")
    if not math.isclose(UsdGeom.GetStageMetersPerUnit(stage), 1.0):
        raise ValueError("This runner currently requires metersPerUnit = 1")

    physics = UsdPhysics.Scene.Get(stage, "/World/Physics")
    gravity_direction = vec3(physics.GetGravityDirectionAttr().Get())
    gravity_magnitude = float(physics.GetGravityMagnitudeAttr().Get())
    gravity = tuple(component * gravity_magnitude for component in gravity_direction)

    ground_prim = stage.GetPrimAtPath("/World/Ground")
    block_prim = stage.GetPrimAtPath("/World/TestBlock")
    ground_position, ground_half_extents = cube_parameters(ground_prim)
    block_position, block_half_extents = cube_parameters(block_prim)
    mass = float(UsdPhysics.MassAPI(block_prim).GetMassAttr().Get())
    scene = {
        "gravity": gravity,
        "ground_position": ground_position,
        "ground_half_extents": ground_half_extents,
        "block_position": block_position,
        "block_half_extents": block_half_extents,
        "block_mass": mass,
    }
    upper = stage.GetPrimAtPath("/World/UpperBlock")
    if upper:
        position, half_extents = cube_parameters(upper)
        scene["upper_block"] = {
            "position": position,
            "half_extents": half_extents,
            "mass": float(UsdPhysics.MassAPI(upper).GetMassAttr().Get()),
        }
    return scene


def values(items):
    return " ".join(str(value) for value in items)


def box_body(name, joint, material, position, half_extents, mass):
    return f"""
    <body name="{name}" pos="{values(position)}">
      <freejoint name="{joint}"/>
      <geom name="{name}" type="box" material="{material}" size="{values(half_extents)}"
            mass="{mass}"/>
    </body>"""


def make_mjcf(scene, timestep, contact_time_constant=DEFAULT_CONTACT_TIME_CONSTANT):
    for name, value in (
        ("timestep", timestep), ("contact time constant", contact_time_constant),
    ):
        if not math.isfinite(value) or value <= 0:
            raise ValueError(f"{name} must be finite and positive")
    if contact_time_constant < 2 * timestep:
        raise ValueError("contact time constant must be at least twice the timestep")

    block_x, block_y, block_z = scene["block_position"]
    floor_z = scene["ground_position"][2] + scene["ground_half_extents"][2]
    upper = scene.get("upper_block")
    top_z = upper["position"][2] if upper else block_z
    camera_center = block_x, block_y, (top_z + floor_z) / 2
    camera_extent = max(2 * abs(top_z - floor_z), 4 * max(scene["block_half_extents"]))
    model_name = "openusd-stack-test" if upper else "openusd-drop-test"
    bodies = box_body("test-block", "drop", "cube", scene["block_position"],
                      scene["block_half_extents"], scene["block_mass"])
    upper_material = ""
    if upper:
        upper_material = '\n    <material name="upper-cube" rgba="0.15 0.68 1 1" metallic="0" roughness="0.55"/>'
        bodies += box_body("upper-block", "upper-drop", "upper-cube", upper["position"],
                           upper["half_extents"], upper["mass"])
    return f"""<!-- Generated from the OpenUSD scene by scripts/run_drop_test.py. -->
<mujoco model="{model_name}">
  <option timestep="{timestep}" gravity="{values(scene['gravity'])}" integrator="RK4"/>
  <statistic center="{values(camera_center)}" extent="{camera_extent}"/>
  <visual>
    <global azimuth="135" elevation="-20"/>
  </visual>
  <asset>
    <texture name="floor-checker" type="2d" builtin="checker" width="128" height="128"
             rgb1="0.24 0.30 0.38" rgb2="0.32 0.39 0.48"/>
    <material name="floor" texture="floor-checker" texuniform="true" texrepeat="3 3"/>
    <material name="cube" rgba="1 0.48 0.10 1" metallic="0" roughness="0.55"/>{upper_material}
  </asset>
  <default>
    <geom solref="{contact_time_constant} 1"/>
  </default>
  <worldbody>
    <light name="key" pos="1 -1 2.5" dir="-1 1 -2.5" directional="true"/>
    <geom name="ground" type="box" material="floor" pos="{values(scene['ground_position'])}"
          size="{values(scene['ground_half_extents'])}"/>{bodies}
  </worldbody>
</mujoco>"""


def sampled_states(model, data, observation, steps):
    for step in range(steps + 1):
        if step:
            mujoco.mj_step(model, data)
        # Observe collision geometry at the integrated pose while preserving
        # the solver state of the next integration step.
        observation.qpos[:] = data.qpos
        mujoco.mj_fwdPosition(model, observation)
        yield step


def run(
    scene_path, duration, timestep, trace=None,
    contact_time_constant=DEFAULT_CONTACT_TIME_CONSTANT,
):
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError("duration must be finite and positive")

    scene = load_scene(scene_path)
    model = mujoco.MjModel.from_xml_string(make_mjcf(scene, timestep, contact_time_constant))
    data = mujoco.MjData(model)
    observation = mujoco.MjData(model)
    block_body_id = model.body("test-block").id
    floor_pair = {model.geom("ground").id, model.geom("test-block").id}
    velocity_start = int(model.joint("drop").dofadr[0])
    steps = math.ceil(duration / timestep)
    initial_z = scene["block_position"][2]
    minimum_z = initial_z
    first_contact_time = None
    deepest_distance = None
    deepest_contact_time = None
    contact_steps = 0
    writer = csv.writer(trace) if trace is not None else None
    if writer is not None:
        writer.writerow(TRACE_COLUMNS)

    for step in sampled_states(model, data, observation, steps):
        time = step * timestep
        block_z = float(observation.xpos[block_body_id][2])
        vertical_velocity = float(data.qvel[velocity_start + 2])
        minimum_z = min(minimum_z, block_z)
        distances = [
            float(contact.dist) for contact in observation.contact
            if set(contact.geom) == floor_pair
        ]
        nearest = min(distances, default=None)
        if nearest is not None:
            contact_steps += int(step > 0)
            if first_contact_time is None:
                first_contact_time = time
            if deepest_distance is None or nearest < deepest_distance:
                deepest_distance = nearest
                deepest_contact_time = time
        if writer is not None:
            writer.writerow((time, block_z, vertical_velocity, len(distances), nearest))

    final_z = block_z
    final_speed = math.hypot(*data.qvel[velocity_start:velocity_start + 3])
    final_angular_speed = math.hypot(*data.qvel[velocity_start + 3:velocity_start + 6])
    expected_rest_z = (
        scene["ground_position"][2] + scene["ground_half_extents"][2]
        + scene["block_half_extents"][2]
    )
    passed = (
        first_contact_time is not None
        and first_contact_time > 0
        and bool(distances)
        and minimum_z < initial_z - 0.1
        and abs(final_z - expected_rest_z) < 0.002
        and final_speed < 0.01
        and final_angular_speed < 0.01
    )
    return {
        "scene": str(scene_path.relative_to(ROOT)) if scene_path.is_relative_to(ROOT) else str(scene_path),
        "runtime": f"MuJoCo {mujoco.__version__}",
        "usd_core": version("usd-core"),
        "python": platform.python_version(),
        "platform": platform.platform(),
        "duration_s": duration,
        "simulated_duration_s": steps * timestep,
        "timestep_s": timestep,
        "contact_time_constant_s": contact_time_constant,
        "gravity_m_s2": list(scene["gravity"]),
        "block_mass_kg": scene["block_mass"],
        "initial_center_z_m": initial_z,
        "first_contact_time_s": first_contact_time,
        "minimum_contact_distance_m": deepest_distance,
        "minimum_contact_distance_time_s": deepest_contact_time,
        "minimum_center_z_m": minimum_z,
        "final_center_z_m": final_z,
        "expected_rest_center_z_m": expected_rest_z,
        "final_speed_m_s": final_speed,
        "final_angular_speed_rad_s": final_angular_speed,
        "contact_steps": contact_steps,
        "passed": passed,
    }


def main():
    parser = argparse.ArgumentParser(description="Run the OpenUSD rigid-body drop test in MuJoCo")
    parser.add_argument("--scene", type=Path, default=DEFAULT_SCENE)
    parser.add_argument("--duration", type=float, default=2.0)
    parser.add_argument("--timestep", type=float, default=DEFAULT_TIMESTEP)
    parser.add_argument("--contact-time-constant", type=float,
                        default=DEFAULT_CONTACT_TIME_CONSTANT,
                        help="MuJoCo normal contact time constant in seconds (default: 0.02)")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--csv", type=Path, help="Write per-step measurements to a CSV file")
    parser.add_argument("--export-mjcf", type=Path, help="Export the model without stepping it")
    args = parser.parse_args()

    scene_path = args.scene.resolve()
    if args.csv and args.output and args.csv.resolve() == args.output.resolve():
        parser.error("--csv and --output require different paths")
    if any(path and path.resolve() == scene_path for path in (args.csv, args.output, args.export_mjcf)):
        parser.error("An output path cannot overwrite the source scene")
    if args.export_mjcf:
        if args.output or args.csv:
            parser.error("--export-mjcf cannot be combined with --output or --csv")
        try:
            xml = make_mjcf(load_scene(scene_path), args.timestep, args.contact_time_constant)
            mujoco.MjModel.from_xml_string(xml)
        except ValueError as exc:
            parser.error(str(exc))
        args.export_mjcf.parent.mkdir(parents=True, exist_ok=True)
        args.export_mjcf.write_text(xml + "\n", encoding="utf-8")
        return
    if args.csv:
        args.csv.parent.mkdir(parents=True, exist_ok=True)
    trace_file = args.csv.open("w", newline="", encoding="utf-8") if args.csv else nullcontext()
    try:
        with trace_file as trace:
            result = run(
                scene_path, args.duration, args.timestep, trace, args.contact_time_constant,
            )
    except ValueError as exc:
        parser.error(str(exc))
    serialized = json.dumps(result, indent=2)
    print(serialized)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(serialized + "\n", encoding="utf-8")
    if not result["passed"]:
        raise SystemExit("Drop test failed")


if __name__ == "__main__":
    main()
