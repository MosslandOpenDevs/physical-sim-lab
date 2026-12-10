import argparse
import json
import math
import platform
from importlib.metadata import version
from pathlib import Path
from xml.etree import ElementTree as ET

import mujoco
from pxr import Gf, Usd, UsdGeom, UsdPhysics

from run_drop_test import DEFAULT_TIMESTEP, ROOT, sampled_states


def values(items):
    return " ".join(f"{value:.10g}" for value in items)


def scene_model(name, center, extent, azimuth, elevation):
    path = ROOT / "scenes" / f"{name}.usda"
    stage = Usd.Stage.Open(str(path))
    if (
        UsdGeom.GetStageUpAxis(stage) != UsdGeom.Tokens.z
        or UsdGeom.GetStageMetersPerUnit(stage) != 1
        or UsdPhysics.GetStageKilogramsPerUnit(stage) != 1
    ):
        raise ValueError("Expected a Z-up stage using meters and kilograms")
    physics = UsdPhysics.Scene.Get(stage, "/World/Physics")
    gravity = physics.GetGravityDirectionAttr().Get() * physics.GetGravityMagnitudeAttr().Get()
    mjcf = ET.Element("mujoco", model=f"openusd-{name}")
    ET.SubElement(mjcf, "option", timestep=str(DEFAULT_TIMESTEP), gravity=values(gravity),
                  integrator="implicitfast", cone="elliptic")
    ET.SubElement(mjcf, "statistic", center=values(center), extent=str(extent))
    visual = ET.SubElement(mjcf, "visual")
    ET.SubElement(visual, "global", azimuth=str(azimuth), elevation=str(elevation))
    world = ET.SubElement(mjcf, "worldbody")
    ET.SubElement(world, "light", pos="-0.5 -1.5 2.5", dir="0.5 1.5 -2.5", directional="true")
    return stage, mjcf, world


def add_shapes(parent, root, frame=None, mass=None, prefix=""):
    cache = UsdGeom.XformCache()
    inverse = cache.GetLocalToWorldTransform(frame).GetInverse() if frame else Gf.Matrix4d(1)
    geoms = []
    for prim in Usd.PrimRange(root):
        cube, cylinder = UsdGeom.Cube(prim), UsdGeom.Cylinder(prim)
        if not (cube or cylinder):
            continue
        transform = Gf.Transform(cache.GetLocalToWorldTransform(prim) * inverse)
        scale = tuple(abs(value) for value in transform.GetScale())
        rotation = transform.GetRotation().GetQuat()
        if cube:
            half_extents = [cube.GetSizeAttr().Get() * value / 2 for value in scale]
            geometry = {"type": "box", "size": values(half_extents)}
            volume = 8 * math.prod(half_extents)
        else:
            if cylinder.GetAxisAttr().Get() != "Z" or not math.isclose(scale[0], scale[1]):
                raise ValueError(f"Expected a Z-axis cylinder at {prim.GetPath()}")
            radius = cylinder.GetRadiusAttr().Get() * scale[0]
            half_height = cylinder.GetHeightAttr().Get() * scale[2] / 2
            geometry = {"type": "cylinder", "size": values((radius, half_height))}
            volume = math.pi * radius ** 2 * 2 * half_height
        name = prim.GetPath().pathString.removeprefix(root.GetPath().pathString + "/").replace("/", "-")
        colors = UsdGeom.Gprim(prim).GetDisplayColorAttr().Get()
        if not prim.HasAPI(UsdPhysics.CollisionAPI):
            geometry.update(contype="0", conaffinity="0")
        geom = ET.SubElement(
            parent, "geom", name=prefix + name, pos=values(transform.GetTranslation()),
            quat=values((rotation.GetReal(), *rotation.GetImaginary())),
            rgba=values((*colors[0], 1)), **geometry,
        )
        geoms.append((geom, volume))
    if mass is not None:
        total_volume = sum(volume for _, volume in geoms)
        for geom, volume in geoms:
            geom.set("mass", f"{mass * volume / total_volume:.10g}")
    return {geom.get("name"): geom for geom, _ in geoms}


def add_body(parent, prim, name, local_position=None, geom_prefix=""):
    world = UsdGeom.XformCache().GetLocalToWorldTransform(prim)
    if world.ExtractRotationQuat() != Gf.Quatd(1):
        raise ValueError(f"Expected an unrotated body frame at {prim.GetPath()}")
    if local_position is None:
        local_position = world.ExtractTranslation()
    mass = UsdPhysics.MassAPI(prim).GetMassAttr().Get()
    if not prim.HasAPI(UsdPhysics.RigidBodyAPI) or mass <= 0:
        raise ValueError(f"Expected a rigid body with positive mass at {prim.GetPath()}")
    body = ET.SubElement(parent, "body", name=name, pos=values(local_position))
    return body, add_shapes(body, prim, frame=prim, mass=mass, prefix=geom_prefix)


def add_slide(body, stage, path, name, actuators=None):
    joint = UsdPhysics.PrismaticJoint.Get(stage, path)
    axis = joint.GetAxisAttr().Get()
    lo, hi = joint.GetLowerLimitAttr().Get(), joint.GetUpperLimitAttr().Get()
    vector = tuple(float(axis == coordinate) for coordinate in "XYZ")
    ET.SubElement(body, "joint", name=name, type="slide", axis=values(vector),
                  range=values((lo, hi)))
    if actuators is None:
        return
    drive = UsdPhysics.DriveAPI.Get(joint.GetPrim(), "linear")
    goal = drive.GetTargetPositionAttr().Get()
    stiffness = drive.GetStiffnessAttr().Get()
    damping = drive.GetDampingAttr().Get()
    force = drive.GetMaxForceAttr().Get()
    if not lo <= goal <= hi or min(stiffness, damping, force) <= 0:
        raise ValueError(f"Invalid drive or limits at {path}")
    ET.SubElement(actuators, "general", name=f"{name}-offset", joint=name,
                  gainprm=values((stiffness,)), biastype="affine",
                  biasprm=values((stiffness * goal, -stiffness, -damping)),
                  ctrlrange=values((lo - goal, hi - goal)), forcerange=values((-force, force)))
    return goal


def build_rack_cable():
    stage, mjcf, world = scene_model("rack-cable", (-0.15, -0.06, 0.43), 1.32, 128, -25)
    station = add_shapes(world, stage.GetPrimAtPath("/World/Station"))
    station["Bench"].set("conaffinity", "3")
    carriage, _ = add_body(world, stage.GetPrimAtPath("/World/Carriage"), "carriage")
    actuators = ET.SubElement(mjcf, "actuator")
    goal = add_slide(carriage, stage, "/World/Insertion", "insert", actuators)
    ET.SubElement(carriage, "site", name="plug-tail", pos="0.05 0 0", size="0.014",
                  rgba="1 0.39 0.13 1")
    tail = Gf.Vec3d(*UsdGeom.XformCache().GetLocalToWorldTransform(
        stage.GetPrimAtPath("/World/Carriage")).Transform(Gf.Vec3d(0.05, 0, 0)))
    curve = UsdGeom.BasisCurves.Get(stage, "/World/Cable")
    points = [Gf.Vec3d(*point) for point in curve.GetPointsAttr().Get()]
    if len(points) < 3 or not Gf.IsClose(tail, points[-1], 1e-6):
        raise ValueError("The cable's authored endpoint must coincide with the plug tail")
    prim = curve.GetPrim()
    mass = prim.GetAttribute("cable:segmentMass").Get()
    stiffness = prim.GetAttribute("cable:bendStiffness").Get()
    damping = prim.GetAttribute("cable:jointDamping").Get()
    radius = curve.GetWidthsAttr().Get()[0] / 2
    color = UsdGeom.Gprim(prim).GetDisplayColorAttr().Get()[0]
    parent = world
    for i, (start, end) in enumerate(zip(points, points[1:])):
        offset = start if i == 0 else start - points[i - 1]
        segment = ET.SubElement(parent, "body", name=f"cable-{i}", pos=values(offset))
        ET.SubElement(segment, "joint", type="ball", name=f"bend-{i}",
                      stiffness=values((stiffness,)), damping=values((damping,)))
        ET.SubElement(segment, "geom", type="capsule", size=values((radius,)), mass=values((mass,)),
                      fromto=values((0, 0, 0, *(end - start))), rgba=values((*color, 1)),
                      contype="2", conaffinity="0", friction="0.45 0.005 0.0001")
        parent = segment
    ET.SubElement(parent, "site", name="cable-tip", pos=values(points[-1] - points[-2]),
                  size="0.012", rgba=values((*color, 1)))
    equality = ET.SubElement(mjcf, "equality")
    ET.SubElement(equality, "connect", site1="cable-tip", site2="plug-tail",
                  solref="0.007 1", solimp="0.98 0.995 0.001")
    return mjcf, {"insert_target": goal, "segments": len(points) - 1}


def contacts_include(observation, pair):
    return any(set(contact.geom) == pair for contact in observation.contact)


def verify_rack_cable(model, parameters):
    duration = 3.0
    steps = round(duration / DEFAULT_TIMESTEP)
    plug = model.geom("Plug").id
    stop = model.geom("BoreStop").id
    front = model.geom("BoreNear")
    mouth_x = float(front.pos[0] - front.size[0])
    stop_depth = float(model.geom("BoreStop").pos[0] - model.geom("BoreStop").size[0]) - mouth_x
    pair = {plug, stop}
    segment_count = parameters["segments"]

    def measure(parked):
        data, observation = mujoco.MjData(model), mujoco.MjData(model)
        if parked:
            data.ctrl[model.actuator("insert-offset").id] = -parameters["insert_target"]
        joint_starts = [int(model.joint(f"bend-{i}").qposadr[0]) for i in range(segment_count)]
        first_stop = None
        max_bend = 0.0
        max_insertion = 0.0
        for step in sampled_states(model, data, observation, steps):
            depth = float(observation.geom_xpos[plug][0] + model.geom_size[plug][0] - mouth_x)
            max_insertion = max(max_insertion, depth)
            if first_stop is None and contacts_include(observation, pair):
                first_stop = step * DEFAULT_TIMESTEP
            max_bend = max(max_bend, *(2 * math.acos(min(1.0, abs(float(data.qpos[i]))))
                                       for i in joint_starts[1:]))
        tip = observation.site_xpos[model.site("cable-tip").id]
        tail = observation.site_xpos[model.site("plug-tail").id]
        midpoint = observation.xpos[model.body(f"cable-{segment_count // 2}").id]
        return {
            "first_stop_contact_s": first_stop,
            "final_insertion_depth_m": depth,
            "peak_insertion_depth_m": max_insertion,
            "peak_cable_joint_deflection_deg": math.degrees(max_bend),
            "final_cable_end_gap_m": math.hypot(*(tip - tail)),
            "final_cable_midpoint_m": list(map(float, midpoint)),
            "final_slide_speed_m_s": abs(float(data.joint("insert").qvel[0])),
        }

    docking, parked = measure(False), measure(True)
    midpoint_motion = math.dist(docking["final_cable_midpoint_m"], parked["final_cable_midpoint_m"])
    passed = (
        docking["first_stop_contact_s"] is not None
        and 0 < docking["first_stop_contact_s"] < duration
        and abs(docking["final_insertion_depth_m"] - stop_depth) < 0.004
        and docking["peak_cable_joint_deflection_deg"] > 8
        and midpoint_motion > 0.05
        and docking["final_cable_end_gap_m"] < 0.002
        and docking["final_slide_speed_m_s"] < 0.01
        and parked["first_stop_contact_s"] is None and parked["peak_insertion_depth_m"] < 0.005
    )
    return {
        "duration_s": duration,
        "cable_segments": segment_count,
        "geometric_stop_depth_m": stop_depth,
        "cable_midpoint_shift_vs_parked_m": midpoint_motion,
        "docking": docking,
        "parked_control": parked,
        "passed": passed,
    }


def build_wafer_transfer():
    stage, mjcf, world = scene_model("wafer-transfer", (0, 0, 0.25), 1.10, 132, -32)
    station = add_shapes(world, stage.GetPrimAtPath("/World/Station"))
    for name in ("PadNear", "PadFar"):
        station[name].set("friction", "1 0.005 0.0001")
    carrier, _ = add_body(world, stage.GetPrimAtPath("/World/Carrier"), "carrier")
    blade, blade_geoms = add_body(carrier, stage.GetPrimAtPath("/World/Blade"), "blade", (0, 0, 0))
    blade_geoms["BladeSurface"].set("friction", "1.2 0.005 0.0001")
    wafer, _ = add_body(world, stage.GetPrimAtPath("/World/Wafer"), "wafer")
    ET.SubElement(wafer, "freejoint", name="wafer-free")
    actuators = ET.SubElement(mjcf, "actuator")
    goal = add_slide(carrier, stage, "/World/Transfer", "transfer", actuators)
    add_slide(blade, stage, "/World/Lower", "lower")
    cam = stage.GetPrimAtPath("/World/Lower").GetAttribute("transfer:camQuartic").Get()
    equation = ET.SubElement(mjcf, "equality")
    ET.SubElement(equation, "joint", joint1="lower", joint2="transfer",
                  polycoef=values((0, 0, 0, 0, cam)), solref="0.007 1")
    return mjcf, {"transfer_target": goal}


def verify_wafer_transfer(model, parameters):
    duration = 3.0
    steps = round(duration / DEFAULT_TIMESTEP)
    wafer = model.geom("TestWafer").id
    blade = model.geom("BladeSurface").id
    pads = [model.geom(name).id for name in ("PadNear", "PadFar")]
    center = model.geom_pos[pads].mean(axis=0)
    expected_z = float(center[2] + model.geom_size[pads[0]][2] + model.geom_size[wafer][1])
    support_pairs = [{wafer, pad} for pad in pads]
    blade_pair = {wafer, blade}
    bench_pair = {wafer, model.geom("Bench").id}

    def measure(parked):
        data, observation = mujoco.MjData(model), mujoco.MjData(model)
        if parked:
            data.ctrl[model.actuator("transfer-offset").id] = -parameters["transfer_target"]
        first_pad = None
        touched_bench = False
        peak_tilt = 0.0
        for step in sampled_states(model, data, observation, steps):
            if first_pad is None and any(contacts_include(observation, pair) for pair in support_pairs):
                first_pad = step * DEFAULT_TIMESTEP
            touched_bench |= contacts_include(observation, bench_pair)
            cosine = float(observation.geom_xmat[wafer][8])
            peak_tilt = max(peak_tilt, math.degrees(math.acos(max(-1.0, min(1.0, cosine)))))
        xyz = observation.geom_xpos[wafer]
        return {
            "first_pad_contact_s": first_pad,
            "final_center_m": list(map(float, xyz)),
            "final_center_error_xy_m": math.hypot(*(xyz[:2] - center[:2])),
            "final_height_error_m": abs(float(xyz[2]) - expected_z),
            "final_pad_count": sum(contacts_include(observation, pair) for pair in support_pairs),
            "peak_wafer_tilt_deg": peak_tilt,
            "blade_support_at_end": contacts_include(observation, blade_pair),
            "touched_bench": touched_bench,
            "final_speed_m_s": math.hypot(*data.joint("wafer-free").qvel[:3]),
        }

    transfer, parked = measure(False), measure(True)
    passed = (
        transfer["first_pad_contact_s"] is not None and transfer["first_pad_contact_s"] > 0
        and transfer["final_pad_count"] == 2 and not transfer["blade_support_at_end"]
        and not transfer["touched_bench"] and transfer["final_height_error_m"] < 0.002
        and transfer["final_center_error_xy_m"] < 0.012 and transfer["final_speed_m_s"] < 0.015
        and transfer["peak_wafer_tilt_deg"] < 2.0
        and parked["first_pad_contact_s"] is None and parked["blade_support_at_end"]
    )
    return {"duration_s": duration, "nominal_wafer_diameter_m": float(model.geom_size[wafer][0] * 2),
            "transfer": transfer, "parked_control": parked, "passed": passed}


def build_fixture_fit():
    stage, mjcf, world = scene_model("fixture-fit", (0, 0, 0.22), 1.02, 143, -29)
    add_shapes(world, stage.GetPrimAtPath("/World/Station"))
    for lane in ("Aligned", "Offset"):
        name = lane.lower()
        body, _ = add_body(world, stage.GetPrimAtPath(f"/World/{lane}"), name,
                           geom_prefix=f"{name}-")
        add_slide(body, stage, f"/World/{lane}Guide", name)
    return mjcf, {}


def verify_fixture_fit(model, _parameters):
    duration = 1.4
    data, observation = mujoco.MjData(model), mujoco.MjData(model)
    sides = ("Near", "Far", "Left", "Right")
    sockets = {
        lane: [
            {model.geom(f"{lane}{side}-{wall}").id for wall in sides}
            for side in ("Left", "Right")
        ]
        for lane in ("Aligned", "Offset")
    }
    support_pairs = {
        "aligned": [{model.geom("aligned-Deck").id, wall}
                    for socket in sockets["Aligned"] for wall in socket],
        "offset": [{model.geom(f"offset-Pin{side}").id, wall}
                   for side, socket in zip(("Left", "Right"), sockets["Offset"]) for wall in socket],
    }
    first_contact = dict.fromkeys(support_pairs)
    for step in sampled_states(model, data, observation, round(duration / DEFAULT_TIMESTEP)):
        for name, pairs in support_pairs.items():
            if first_contact[name] is None and any(contacts_include(observation, pair) for pair in pairs):
                first_contact[name] = step * DEFAULT_TIMESTEP

    fixture = model.geom("OffsetLeft-Far")
    lip_z = float(fixture.pos[2] + fixture.size[2])
    offset_pin = model.geom("offset-PinLeft")
    socket_center_y = (
        float(fixture.pos[1]) + float(model.geom("OffsetLeft-Near").pos[1])
    ) / 2
    lateral_offset = float(model.body("offset").pos[1]) - socket_center_y
    clearance = float(fixture.pos[1] - fixture.size[1]) - socket_center_y - float(offset_pin.size[0])

    expected_z = {
        "aligned": lip_z + float(model.geom("aligned-Deck").size[2]),
        "offset": lip_z - float(offset_pin.pos[2]) + float(offset_pin.size[1]),
    }
    measurements = {}
    for name, pairs in support_pairs.items():
        actual_z = float(observation.xpos[model.body(name).id][2])
        measurements[name] = {
            "first_expected_contact_s": first_contact[name],
            "expected_final_panel_z_m": expected_z[name],
            "final_panel_z_m": actual_z,
            "measured_travel_m": -float(data.joint(name).qpos[0]),
            "support_at_end": any(contacts_include(observation, pair) for pair in pairs),
            "final_speed_m_s": abs(float(data.joint(name).qvel[0])),
        }
    gap = measurements["offset"]["final_panel_z_m"] - measurements["aligned"]["final_panel_z_m"]
    passed = (
        0 < clearance < lateral_offset and gap > 0.09
        and all(
            entry["first_expected_contact_s"] is not None
            and entry["first_expected_contact_s"] > 0
            and abs(entry["final_panel_z_m"] - entry["expected_final_panel_z_m"]) < 0.002
            and entry["support_at_end"] and entry["final_speed_m_s"] < 0.01
            for entry in measurements.values()
        )
    )
    return {
        "duration_s": duration,
        "pin_side_clearance_m": clearance,
        "offset_lane_m": lateral_offset,
        "offset_vs_aligned_height_gap_m": gap,
        **measurements,
        "passed": passed,
    }


DEMOS = {
    "rack-cable": (build_rack_cable, verify_rack_cable),
    "wafer-transfer": (build_wafer_transfer, verify_wafer_transfer),
    "fixture-fit": (build_fixture_fit, verify_fixture_fit),
}


def main():
    parser = argparse.ArgumentParser(description="Run a reproducible industrial physics demo")
    parser.add_argument("demo", choices=DEMOS)
    destination = parser.add_mutually_exclusive_group()
    destination.add_argument("--output", type=Path, help="Write the measured results as JSON")
    destination.add_argument("--export-mjcf", type=Path, help="Export the browser model as XML")
    args = parser.parse_args()
    path = f"scenes/{args.demo}.usda"
    output = args.output or args.export_mjcf
    if output and output.resolve() == ROOT / path:
        parser.error("An output path cannot overwrite the source scene")
    build, verify = DEMOS[args.demo]
    mjcf, parameters = build()
    ET.indent(mjcf, space="  ")
    xml = (f"<!-- Generated from {path} by scripts/run_industrial_demo.py. -->\n"
           + ET.tostring(mjcf, encoding="unicode") + "\n")
    model = mujoco.MjModel.from_xml_string(xml)
    if args.export_mjcf:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(xml, encoding="utf-8")
        return
    result = {
        "scene": path,
        "runtime": f"MuJoCo {mujoco.__version__}",
        "usd_core": version("usd-core"),
        "python": platform.python_version(),
        "platform": platform.platform(),
        "timestep_s": DEFAULT_TIMESTEP,
        **verify(model, parameters),
    }
    serialized = json.dumps(result, indent=2)
    print(serialized)
    if output:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(serialized + "\n", encoding="utf-8")
    if not result["passed"]:
        raise SystemExit(f"{args.demo} did not meet its acceptance criteria")


if __name__ == "__main__":
    main()
