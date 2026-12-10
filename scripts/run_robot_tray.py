import argparse
import json
import math
import platform
from importlib.metadata import version
from pathlib import Path
from xml.etree import ElementTree as ET

import mujoco
from pxr import Gf, Usd, UsdGeom, UsdPhysics

from run_drop_test import DEFAULT_TIMESTEP, ROOT, cube_parameters, sampled_states, values


SCENE = ROOT / "scenes" / "robot-tray.usda"
DURATION = 2.5
JOINTS = (
    ("traverse", "/World/Robot/Traverse"),
    ("lift", "/World/Robot/Lift"),
    ("tray-slide", "/World/TraySlide"),
)
AXES = {"X": "1 0 0", "Y": "0 1 0", "Z": "0 0 1"}


def add_boxes(parent, prims, mass=None):
    boxes = [(prim, *cube_parameters(prim)) for prim in prims]
    volume = sum(math.prod(size) for _, _, size in boxes)
    for prim, pos, size in boxes:
        color = UsdGeom.Gprim(prim).GetDisplayColorAttr().Get()[0]
        geom = {
            "name": prim.GetName(), "type": "box", "pos": values(pos),
            "size": values(size), "rgba": values((*color, 1)),
        }
        if mass is not None:
            geom["mass"] = str(mass * math.prod(size) / volume)
        if not prim.HasAPI(UsdPhysics.CollisionAPI):
            geom.update(contype="0", conaffinity="0")
        ET.SubElement(parent, "geom", geom)


def make_mjcf():
    stage = Usd.Stage.Open(str(SCENE))
    if (
        UsdGeom.GetStageUpAxis(stage) != UsdGeom.Tokens.z
        or UsdGeom.GetStageMetersPerUnit(stage) != 1
        or UsdPhysics.GetStageKilogramsPerUnit(stage) != 1
    ):
        raise ValueError("Expected a Z-up stage using meters and kilograms")
    physics = UsdPhysics.Scene.Get(stage, "/World/Physics")
    gravity = physics.GetGravityDirectionAttr().Get() * physics.GetGravityMagnitudeAttr().Get()

    model = ET.Element("mujoco", model="openusd-robot-tray")
    ET.SubElement(model, "option", gravity=values(gravity), timestep=str(DEFAULT_TIMESTEP),
                  integrator="RK4")
    ET.SubElement(model, "statistic", center="0 0 0.38", extent="1.29")
    visual = ET.SubElement(model, "visual")
    ET.SubElement(visual, "global", azimuth="134", elevation="-26")
    world = ET.SubElement(model, "worldbody")
    ET.SubElement(world, "light", pos="0 -2 3", dir="0 2 -3", directional="true")
    add_boxes(world, stage.GetPrimAtPath("/World/Workcell").GetChildren())
    actuators = ET.SubElement(model, "actuator")
    bodies = {None: world}
    targets = {}
    cache = UsdGeom.XformCache()

    for name, path in JOINTS:
        joint = UsdPhysics.PrismaticJoint.Get(stage, path)
        parent_paths = joint.GetBody0Rel().GetTargets()
        parent_path = parent_paths[0] if parent_paths else None
        [body_path] = joint.GetBody1Rel().GetTargets()
        prim = stage.GetPrimAtPath(body_path)
        if not prim.HasAPI(UsdPhysics.RigidBodyAPI) or not prim.HasAPI(UsdPhysics.MassAPI):
            raise ValueError(f"Expected a rigid body and mass at {body_path}")
        mass = UsdPhysics.MassAPI(prim).GetMassAttr().Get()
        parent_world = (
            cache.GetLocalToWorldTransform(stage.GetPrimAtPath(parent_path)).ExtractTranslation()
            if parent_path else Gf.Vec3d(0)
        )
        pos = cache.GetLocalToWorldTransform(prim).ExtractTranslation() - parent_world
        anchor = Gf.Vec3d(joint.GetLocalPos0Attr().Get()) - Gf.Vec3d(joint.GetLocalPos1Attr().Get())
        if not Gf.IsClose(pos, anchor, 1e-6) or mass <= 0:
            raise ValueError(f"Expected compatible joint anchors and positive mass at {body_path}")
        if any(
            attr.Get() != Gf.Quatf(1)
            for attr in (joint.GetLocalRot0Attr(), joint.GetLocalRot1Attr())
        ):
            raise ValueError(f"Expected aligned joint frames at {path}")

        body = ET.SubElement(bodies[parent_path], "body", name=prim.GetName(), pos=values(pos))
        bodies[body_path] = body
        add_boxes(body, prim.GetChildren(), mass)
        lo, hi = joint.GetLowerLimitAttr().Get(), joint.GetUpperLimitAttr().Get()
        drive = UsdPhysics.DriveAPI.Get(joint.GetPrim(), "linear")
        target = drive.GetTargetPositionAttr().Get()
        stiffness = drive.GetStiffnessAttr().Get()
        damping = drive.GetDampingAttr().Get()
        if (
            drive.GetTypeAttr().Get() != "force" or drive.GetTargetVelocityAttr().Get() != 0
            or not lo <= target <= hi or stiffness <= 0 or damping <= 0
        ):
            raise ValueError(f"Expected a damped position drive within joint limits at {path}")
        properties = {
            "name": name, "type": "slide", "axis": AXES[joint.GetAxisAttr().Get()],
            "range": values((lo, hi)),
        }
        force = drive.GetMaxForceAttr().Get()
        if math.isinf(force):
            # An unbounded position drive is represented as a passive return spring.
            properties.update(stiffness=str(stiffness), damping=str(damping), springref=str(target))
        else:
            targets[name] = target
            ET.SubElement(
                actuators, "general", name=f"{name}-offset", joint=name,
                gainprm=str(stiffness), biastype="affine",
                biasprm=values((stiffness * target, -stiffness, -damping)),
                ctrlrange=values((lo - target, hi - target)), forcerange=values((-force, force)),
            )
        ET.SubElement(body, "joint", properties)

    ET.indent(model, space="  ")
    xml = ET.tostring(model, encoding="unicode")
    return "<!-- Generated from scenes/robot-tray.usda by scripts/run_robot_tray.py. -->\n" + xml + "\n", targets


def measure(model, targets, approach=True):
    steps = round(DURATION / DEFAULT_TIMESTEP)
    data, observation = mujoco.MjData(model), mujoco.MjData(model)
    if not approach:
        data.ctrl[model.actuator("traverse-offset").id] = -targets["traverse"]
    pusher = model.geom("Pusher").id
    tray_face = model.geom("TrayFront").id
    first_contact = None
    max_tray_travel = 0.0
    slide = int(model.joint("tray-slide").qposadr[0])
    for step in sampled_states(model, data, observation, steps):
        if first_contact is None and any(
            set(contact.geom) == {pusher, tray_face} for contact in observation.contact
        ):
            first_contact = step * DEFAULT_TIMESTEP
        max_tray_travel = max(max_tray_travel, abs(float(data.qpos[slide])))
    return {
        "first_pusher_contact_s": first_contact,
        "max_tray_travel_m": max_tray_travel,
        "final_tray_travel_m": float(data.qpos[slide]),
        "final_traverse_m": float(data.joint("traverse").qpos[0]),
        "final_lift_m": float(data.joint("lift").qpos[0]),
        "final_tray_speed_m_s": abs(float(data.joint("tray-slide").qvel[0])),
    }


def run(model, targets):
    working = measure(model, targets)
    stationary = measure(model, targets, approach=False)
    passed = (
        working["first_pusher_contact_s"] is not None
        and working["first_pusher_contact_s"] > 0
        and working["final_tray_travel_m"] >= 0.23
        and working["final_tray_speed_m_s"] < 0.01
        and abs(working["final_traverse_m"] - targets["traverse"]) < 0.04
        and abs(working["final_lift_m"] - targets["lift"]) < 0.025
        and stationary["first_pusher_contact_s"] is None
        and stationary["max_tray_travel_m"] < 0.001
    )
    return {
        "scene": SCENE.relative_to(ROOT).as_posix(),
        "runtime": f"MuJoCo {mujoco.__version__}",
        "usd_core": version("usd-core"),
        "python": platform.python_version(),
        "platform": platform.platform(),
        "duration_s": DURATION,
        "timestep_s": DEFAULT_TIMESTEP,
        "drive_targets_m": targets,
        "push": working,
        "no_approach": stationary,
        "passed": passed,
    }


def main():
    parser = argparse.ArgumentParser(description="Verify a gantry robot pushing a sliding tray")
    destination = parser.add_mutually_exclusive_group()
    destination.add_argument("--output", type=Path, help="Write the measured results as JSON")
    destination.add_argument("--export-mjcf", type=Path, help="Export the browser model as XML")
    args = parser.parse_args()
    output = args.output or args.export_mjcf
    if output and output.resolve() == SCENE:
        parser.error("An output path cannot overwrite the source scene")
    xml, targets = make_mjcf()
    model = mujoco.MjModel.from_xml_string(xml)
    if args.export_mjcf:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(xml, encoding="utf-8")
        return
    result = run(model, targets)
    serialized = json.dumps(result, indent=2)
    print(serialized)
    if output:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(serialized + "\n", encoding="utf-8")
    if not result["passed"]:
        raise SystemExit("Robot tray test failed")


if __name__ == "__main__":
    main()
