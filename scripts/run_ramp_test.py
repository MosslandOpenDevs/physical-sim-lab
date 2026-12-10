import argparse
import json
import math
import platform
from dataclasses import dataclass
from importlib.metadata import version
from pathlib import Path
from xml.etree import ElementTree as ET

import mujoco
from pxr import Gf, Usd, UsdGeom, UsdPhysics, UsdShade

from run_drop_test import DEFAULT_TIMESTEP, ROOT, sampled_states


SCENE = ROOT / "scenes" / "ramp-test.usda"
LANES = {"low-grip": "LowGrip", "high-grip": "HighGrip"}
DURATION = 1.5


@dataclass(frozen=True)
class Box:
    position: tuple
    quaternion: tuple
    half_extents: tuple
    mass: float = 0.0
    friction: float = 0.0


def load_box(stage, cache, path, dynamic=False):
    prim = stage.GetPrimAtPath(path)
    cube = UsdGeom.Cube(prim)
    if not cube or not prim.HasAPI(UsdPhysics.CollisionAPI):
        raise ValueError(f"Expected a cube collider at {path}")
    if prim.HasAPI(UsdPhysics.RigidBodyAPI) != dynamic:
        raise ValueError(f"Unexpected rigid-body schema at {path}")

    transform = Gf.Transform(cache.GetLocalToWorldTransform(prim))
    rotation = transform.GetRotation().GetQuat()
    half_size = cube.GetSizeAttr().Get() / 2
    mass = friction = 0.0
    if dynamic:
        if not prim.HasAPI(UsdPhysics.MassAPI):
            raise ValueError(f"Expected an authored mass at {path}")
        mass = UsdPhysics.MassAPI(prim).GetMassAttr().Get()
        material, _ = UsdShade.MaterialBindingAPI(prim).ComputeBoundMaterial("physics")
        if not material or not material.GetPrim().HasAPI(UsdPhysics.MaterialAPI):
            raise ValueError(f"Expected a bound physics material at {path}")
        physics = UsdPhysics.MaterialAPI(material.GetPrim())
        friction = physics.GetDynamicFrictionAttr().Get()
        if mass <= 0 or friction < 0 or friction != physics.GetStaticFrictionAttr().Get():
            raise ValueError(f"Expected positive mass and equal static and dynamic friction at {path}")
    return Box(
        tuple(transform.GetTranslation()),
        (rotation.GetReal(), *rotation.GetImaginary()),
        tuple(half_size * abs(scale) for scale in transform.GetScale()),
        mass,
        friction,
    )


def load_scene():
    stage = Usd.Stage.Open(str(SCENE))
    if (
        UsdGeom.GetStageUpAxis(stage) != UsdGeom.Tokens.z
        or UsdGeom.GetStageMetersPerUnit(stage) != 1
        or UsdPhysics.GetStageKilogramsPerUnit(stage) != 1
    ):
        raise ValueError("Expected a Z-up stage using meters and kilograms")
    physics = UsdPhysics.Scene.Get(stage, "/World/Physics")
    gravity = physics.GetGravityMagnitudeAttr().Get()
    if physics.GetGravityDirectionAttr().Get() != Gf.Vec3f(0, 0, -1) or gravity <= 0:
        raise ValueError("Expected downward gravity")
    cache = UsdGeom.XformCache()
    ground = load_box(stage, cache, "/World/Ground")
    ramp = load_box(stage, cache, "/World/Incline/Ramp")
    lanes = {
        name: load_box(stage, cache, f"/World/Incline/{prim}", dynamic=True)
        for name, prim in LANES.items()
    }
    return gravity, ground, ramp, lanes


def values(items):
    # Normalize transform output across platforms for the checked-in export.
    return " ".join(f"{value:.12g}" for value in items)


def add_geom(parent, name, style, box, placed=False):
    attributes = {"name": name, "type": "box", "size": values(box.half_extents), **style}
    if placed:
        attributes.update(pos=values(box.position), quat=values(box.quaternion))
    if box.mass:
        attributes["mass"] = str(box.mass)
    ET.SubElement(parent, "geom", attributes)


def make_mjcf(gravity, ground, ramp, lanes):
    model = ET.Element("mujoco", model="openusd-ramp-test")
    ET.SubElement(model, "option", timestep=str(DEFAULT_TIMESTEP), gravity=f"0 0 {-gravity}",
                  integrator="RK4", cone="elliptic")
    ET.SubElement(model, "statistic", center="0.15 0 0.65", extent="2.3")
    visual = ET.SubElement(model, "visual")
    ET.SubElement(visual, "global", azimuth="120", elevation="-27")
    assets = ET.SubElement(model, "asset")
    ET.SubElement(assets, "texture", name="ramp-grid", type="2d", builtin="checker",
                  width="128", height="128", rgb1="0.26 0.32 0.38", rgb2="0.33 0.41 0.49")
    ET.SubElement(assets, "material", name="ramp-surface", texture="ramp-grid",
                  texuniform="true", texrepeat="3 3")
    world = ET.SubElement(model, "worldbody")
    ET.SubElement(world, "light", name="key", pos="1 -2 4", dir="-1 2 -4", directional="true")
    add_geom(world, "ground", {"rgba": "0.16 0.19 0.23 1"}, ground, placed=True)
    add_geom(world, "ramp", {"material": "ramp-surface"}, ramp, placed=True)
    contact = ET.SubElement(model, "contact")
    colors = {"low-grip": "1 0.44 0.12 1", "high-grip": "0.15 0.72 1 1"}
    for name, box in lanes.items():
        body = ET.SubElement(world, "body", name=name, pos=values(box.position),
                             quat=values(box.quaternion))
        ET.SubElement(body, "freejoint")
        add_geom(body, name, {"rgba": colors[name]}, box)
        mu = box.friction
        ET.SubElement(contact, "pair", geom1="ramp", geom2=name, condim="3",
                      friction=f"{mu} {mu} 0 0 0")
    ET.indent(model, space="  ")
    return "<!-- Generated from scenes/ramp-test.usda by scripts/run_ramp_test.py. -->\n" + (
        ET.tostring(model, encoding="unicode") + "\n"
    )


def measure(model, gravity, ramp, lanes):
    real, *imag = ramp.quaternion
    rotation = Gf.Rotation(Gf.Quatd(real, Gf.Vec3d(*imag)))
    downhill = rotation.TransformDir(Gf.Vec3d(1, 0, 0))
    normal = rotation.TransformDir(Gf.Vec3d(0, 0, 1))
    angle = math.asin(-downhill[2])
    steps = round(DURATION / DEFAULT_TIMESTEP)
    data, observation = mujoco.MjData(model), mujoco.MjData(model)
    ramp_id = model.geom("ramp").id
    body_ids = {name: model.body(name).id for name in lanes}
    pairs = {name: frozenset((ramp_id, model.geom(name).id)) for name in lanes}
    contact_steps = dict.fromkeys(lanes, 0)
    missed_steps = dict.fromkeys(lanes, 0)
    max_missed_steps = dict.fromkeys(lanes, 0)
    max_travel = dict.fromkeys(lanes, 0.0)
    max_normal_travel = dict.fromkeys(lanes, 0.0)
    for step in sampled_states(model, data, observation, steps):
        if step == 0:
            continue
        contacts = {frozenset(contact.geom) for contact in observation.contact}
        for name, box in lanes.items():
            xyz = Gf.Vec3d(*observation.xpos[body_ids[name]])
            delta = xyz - Gf.Vec3d(*box.position)
            travel = Gf.Dot(delta, downhill)
            max_travel[name] = max(max_travel[name], abs(travel))
            max_normal_travel[name] = max(max_normal_travel[name], abs(Gf.Dot(delta, normal)))
            if pairs[name] in contacts:
                contact_steps[name] += 1
                missed_steps[name] = 0
            else:
                missed_steps[name] += 1
                max_missed_steps[name] = max(max_missed_steps[name], missed_steps[name])

    results = {}
    for name, box in lanes.items():
        xyz = Gf.Vec3d(*observation.xpos[body_ids[name]])
        travel = Gf.Dot(xyz - Gf.Vec3d(*box.position), downhill)
        ideal_acceleration = max(0.0, gravity * (math.sin(angle) - box.friction * math.cos(angle)))
        results[name] = {
            "friction_coefficient": box.friction,
            "ideal_downhill_displacement_m": 0.5 * ideal_acceleration * DURATION ** 2,
            "downhill_displacement_m": travel,
            "maximum_absolute_displacement_m": max_travel[name],
            "maximum_normal_displacement_m": max_normal_travel[name],
            "ramp_contact_fraction": contact_steps[name] / steps,
            "longest_time_without_sampled_contact_s": max_missed_steps[name] * DEFAULT_TIMESTEP,
        }
    low, high = (results[name] for name in LANES)
    passed = (
        low["friction_coefficient"] < math.tan(angle) < high["friction_coefficient"]
        and abs(low["downhill_displacement_m"] - low["ideal_downhill_displacement_m"]) <= 0.05
        and high["maximum_absolute_displacement_m"] <= 0.01
        and all(
            result["maximum_normal_displacement_m"] <= 0.002
            and result["longest_time_without_sampled_contact_s"] <= 0.02
            for result in results.values()
        )
    )
    return {
        "scene": SCENE.relative_to(ROOT).as_posix(),
        "runtime": f"MuJoCo {mujoco.__version__}",
        "usd_core": version("usd-core"),
        "python": platform.python_version(),
        "platform": platform.platform(),
        "duration_s": DURATION,
        "timestep_s": DEFAULT_TIMESTEP,
        "ramp_angle_deg": math.degrees(angle),
        "ideal_slide_threshold": math.tan(angle),
        "lanes": results,
        "passed": passed,
    }


def main():
    parser = argparse.ArgumentParser(description="Verify friction on the OpenUSD incline")
    destination = parser.add_mutually_exclusive_group()
    destination.add_argument("--output", type=Path, help="Write the measured results as JSON")
    destination.add_argument("--export-mjcf", type=Path, help="Export the browser model as XML")
    args = parser.parse_args()
    output = args.output or args.export_mjcf
    if output and output.resolve() == SCENE:
        parser.error("An output path cannot overwrite the source scene")
    gravity, ground, ramp, lanes = load_scene()
    xml = make_mjcf(gravity, ground, ramp, lanes)
    model = mujoco.MjModel.from_xml_string(xml)
    if args.export_mjcf:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(xml, encoding="utf-8")
        return
    result = measure(model, gravity, ramp, lanes)
    serialized = json.dumps(result, indent=2)
    print(serialized)
    if output:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(serialized + "\n", encoding="utf-8")
    if not result["passed"]:
        raise SystemExit("Ramp test failed")


if __name__ == "__main__":
    main()
