import argparse
import json
import math
import platform
from importlib.metadata import version
from pathlib import Path

import mujoco

from run_drop_test import (
    DEFAULT_CONTACT_TIME_CONSTANT, DEFAULT_TIMESTEP, ROOT,
    load_scene, make_mjcf, sampled_states,
)


STACK_SCENE = ROOT / "scenes" / "stack-test.usda"


def run():
    timestep = DEFAULT_TIMESTEP
    duration = 2.0
    required_support_s = 0.2
    steps = round(duration / timestep)
    scene = load_scene(STACK_SCENE)
    upper = scene["upper_block"]
    model = mujoco.MjModel.from_xml_string(make_mjcf(scene, timestep))
    data = mujoco.MjData(model)
    observation = mujoco.MjData(model)

    floor_id = model.geom("ground").id
    lower_id = model.geom("test-block").id
    upper_id = model.geom("upper-block").id
    floor_lower = frozenset((floor_id, lower_id))
    lower_upper = frozenset((lower_id, upper_id))
    floor_upper = frozenset((floor_id, upper_id))
    first_floor = None
    first_stack = None
    upper_touched_floor = False
    first_supported_step = None
    for step in sampled_states(model, data, observation, steps):
        contacts = {frozenset(contact.geom) for contact in observation.contact}
        if floor_lower in contacts and first_floor is None:
            first_floor = step * timestep
        if lower_upper in contacts and first_stack is None:
            first_stack = step * timestep
        upper_touched_floor |= floor_upper in contacts
        if floor_lower in contacts and lower_upper in contacts:
            if first_supported_step is None:
                first_supported_step = step
        else:
            first_supported_step = None

    supported_duration = (
        (steps - first_supported_step) * timestep if first_supported_step is not None else 0.0
    )
    floor_z = scene["ground_position"][2] + scene["ground_half_extents"][2]
    lower_half_z = scene["block_half_extents"][2]
    upper_half_z = upper["half_extents"][2]
    bodies = {}
    for role, body_name, joint, initial_z, expected_z, mass in (
        ("lower", "test-block", "drop", scene["block_position"][2],
         floor_z + lower_half_z, scene["block_mass"]),
        ("upper", "upper-block", "upper-drop", upper["position"][2],
         floor_z + 2 * lower_half_z + upper_half_z, upper["mass"]),
    ):
        velocity_start = int(model.joint(joint).dofadr[0])
        bodies[role] = {
            "mass_kg": mass,
            "initial_center_z_m": initial_z,
            "expected_rest_center_z_m": expected_z,
            "final_center_z_m": float(observation.xpos[model.body(body_name).id][2]),
            "final_speed_m_s": math.hypot(*data.qvel[velocity_start:velocity_start + 3]),
            "final_angular_speed_rad_s": math.hypot(*data.qvel[velocity_start + 3:velocity_start + 6]),
        }
    passed = (
        first_floor is not None
        and first_stack is not None
        and 0 < first_floor < first_stack
        and not upper_touched_floor
        and supported_duration >= required_support_s
        and all(
            abs(body["final_center_z_m"] - body["expected_rest_center_z_m"]) < 0.002
            and body["final_speed_m_s"] < 0.01
            and body["final_angular_speed_rad_s"] < 0.01
            for body in bodies.values()
        )
    )
    return {
        "scene": STACK_SCENE.relative_to(ROOT).as_posix(),
        "runtime": f"MuJoCo {mujoco.__version__}",
        "usd_core": version("usd-core"),
        "python": platform.python_version(),
        "platform": platform.platform(),
        "duration_s": duration,
        "timestep_s": timestep,
        "contact_time_constant_s": DEFAULT_CONTACT_TIME_CONSTANT,
        "first_lower_floor_contact_s": first_floor,
        "first_upper_lower_contact_s": first_stack,
        "upper_touched_floor": upper_touched_floor,
        "continuous_support_at_end_s": supported_duration,
        "bodies": bodies,
        "passed": passed,
    }


def main():
    parser = argparse.ArgumentParser(description="Verify the two-cube OpenUSD stacking experiment")
    parser.add_argument("--output", type=Path, help="Write the measured results as JSON")
    args = parser.parse_args()
    if args.output and args.output.resolve() == STACK_SCENE:
        parser.error("An output path cannot overwrite the source scene")
    result = run()
    serialized = json.dumps(result, indent=2)
    print(serialized)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(serialized + "\n", encoding="utf-8")
    if not result["passed"]:
        raise SystemExit("Stack test failed")


if __name__ == "__main__":
    main()
