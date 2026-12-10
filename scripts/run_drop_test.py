import argparse
import json
import math
import platform
from pathlib import Path

import mujoco
from pxr import Usd, UsdGeom, UsdPhysics


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SCENE = ROOT / "scenes" / "drop-test.usda"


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
    return {
        "gravity": gravity,
        "ground_position": ground_position,
        "ground_half_extents": ground_half_extents,
        "block_position": block_position,
        "block_half_extents": block_half_extents,
        "block_mass": mass,
    }


def values(items):
    return " ".join(f"{value:g}" for value in items)


def make_mjcf(scene, timestep):
    return f"""<mujoco model="openusd-drop-test">
  <option timestep="{timestep:g}" gravity="{values(scene['gravity'])}" integrator="RK4"/>
  <worldbody>
    <geom name="ground" type="box" pos="{values(scene['ground_position'])}"
          size="{values(scene['ground_half_extents'])}"/>
    <body name="test-block" pos="{values(scene['block_position'])}">
      <freejoint/>
      <geom name="test-block" type="box" size="{values(scene['block_half_extents'])}"
            mass="{scene['block_mass']:g}"/>
    </body>
  </worldbody>
</mujoco>"""


def run(scene_path, duration, timestep):
    scene = load_scene(scene_path)
    model = mujoco.MjModel.from_xml_string(make_mjcf(scene, timestep))
    data = mujoco.MjData(model)
    block_body_id = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "test-block")
    mujoco.mj_forward(model, data)
    initial_z = float(data.xpos[block_body_id][2])
    minimum_z = initial_z
    first_contact_time = None
    contact_steps = 0

    while data.time < duration:
        mujoco.mj_step(model, data)
        block_z = float(data.xpos[block_body_id][2])
        minimum_z = min(minimum_z, block_z)
        if data.ncon:
            contact_steps += 1
            if first_contact_time is None:
                first_contact_time = float(data.time)

    final_z = float(data.xpos[block_body_id][2])
    final_speed = math.sqrt(sum(float(v) ** 2 for v in data.cvel[block_body_id]))
    expected_rest_z = scene["ground_position"][2] + scene["ground_half_extents"][2] + scene["block_half_extents"][2]
    passed = (
        first_contact_time is not None
        and minimum_z < initial_z - 0.1
        and abs(final_z - expected_rest_z) < 0.002
        and final_speed < 0.01
    )
    return {
        "scene": str(scene_path.relative_to(ROOT)) if scene_path.is_relative_to(ROOT) else str(scene_path),
        "runtime": f"MuJoCo {mujoco.__version__}",
        "python": platform.python_version(),
        "duration_s": duration,
        "timestep_s": timestep,
        "gravity_m_s2": list(scene["gravity"]),
        "block_mass_kg": scene["block_mass"],
        "initial_center_z_m": initial_z,
        "first_contact_time_s": first_contact_time,
        "minimum_center_z_m": minimum_z,
        "final_center_z_m": final_z,
        "expected_rest_center_z_m": expected_rest_z,
        "final_speed_m_s": final_speed,
        "contact_steps": contact_steps,
        "passed": passed,
    }


def main():
    parser = argparse.ArgumentParser(description="Run the OpenUSD rigid-body drop test in MuJoCo")
    parser.add_argument("--scene", type=Path, default=DEFAULT_SCENE)
    parser.add_argument("--duration", type=float, default=2.0)
    parser.add_argument("--timestep", type=float, default=0.001)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()

    result = run(args.scene.resolve(), args.duration, args.timestep)
    serialized = json.dumps(result, indent=2)
    print(serialized)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(serialized + "\n", encoding="utf-8")
    if not result["passed"]:
        raise SystemExit("Drop test failed")


if __name__ == "__main__":
    main()
