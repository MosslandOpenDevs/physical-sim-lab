"""Build browser MJ binaries from pinned Menagerie models and lab fixtures."""

from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET

import mujoco

REVISION = "526cc497b73413ecd990200b926be9357c6e6b26"
ORIGIN = f"https://raw.githubusercontent.com/google-deepmind/mujoco_menagerie/{REVISION}"
DESTINATION = Path(__file__).resolve().parents[1] / "web/public/robots/assets"


def fetch(path):
    with urlopen(f"{ORIGIN}/{path}", timeout=30) as response:
        return response.read()


def collision_model(directory, filename, fixture):
    model = ET.fromstring(fetch(f"{directory}/{filename}"))
    for parent in model.iter():
        for child in list(parent):
            if child.tag == "geom" and child.get("class") == "visual":
                parent.remove(child)
    used = {geometry.get("mesh") for geometry in model.iter("geom")}
    asset = model.find("asset")
    names = []
    for mesh in asset.findall("mesh"):
        filename = mesh.get("file")
        if mesh.get("name", Path(filename).stem) in used:
            names.append(filename)
        else:
            asset.remove(mesh)
    with ThreadPoolExecutor() as pool:
        assets = dict(zip(names, pool.map(fetch, (f"{directory}/assets/{name}" for name in names))))
    options = model.find("option")
    options.set("timestep", "0.002")
    options.set("integrator", "implicitfast")
    world = model.find("worldbody")
    ET.SubElement(world, "geom", name="floor", type="plane", size="0 0 0.05")
    if fixture.startswith("go2-stairs"):
        rise = {"go2-stairs-low": 0.045, "go2-stairs-high": 0.10}.get(fixture, 0.075)
        for index in range(3):
            start = 0.30 + 0.32 * index
            end = start + (0.32 if index < 2 else 1.25)
            height = rise * (index + 1)
            ET.SubElement(world, "geom", name=f"stair-{index + 1}", type="box",
                          pos=f"{(start + end) / 2} 0 {height / 2}",
                          size=f"{(end - start) / 2} 0.70 {height / 2}")
    if fixture == "fr3-post":
        column = ET.SubElement(world, "body", name="column", mocap="true", pos="0.18 0.12 0.50")
        ET.SubElement(column, "geom", name="column", type="cylinder", size="0.032 0.50")
    if fixture == "fr3":
        ET.SubElement(world, "geom", name="table", type="box", size="0.29 0.53 0.28",
                      pos="0.63 0.30 0.28", rgba="0.24 0.35 0.42 1")
        block = ET.SubElement(world, "body", name="parcel", pos="0.54 0.215 0.605")
        ET.SubElement(block, "freejoint")
        ET.SubElement(block, "geom", name="parcel", type="box", size="0.047 0.045 0.045",
                      mass="0.15", rgba="0.92 0.58 0.27 1")
        wrist = model.find(".//body[@name='fr3_link7']")
        ET.SubElement(wrist, "geom", name="tip", type="sphere", size="0.037",
                      pos="0 0 0.107", mass="0.025", rgba="0.34 0.86 0.7 1")
        model.find(".//key[@name='home']").set("qpos",
            model.find(".//key[@name='home']").get("qpos") + " 0.54 0.215 0.605 1 0 0 0")
    if fixture in ("fr3-socket", "fr3-probe"):
        bare = mujoco.MjModel.from_xml_string(ET.tostring(model, encoding="unicode"), assets)
        data = mujoco.MjData(bare)
        data.qpos[:] = [0, 0.38, 0.12, -1.65, 0.22, 1.7, -0.68]
        mujoco.mj_forward(bare, data)
        site = data.site("attachment_site")
        axes = site.xmat.reshape(3, 3)
        vector = lambda values: " ".join(f"{value:.12g}" for value in values)
        frame = dict(pos=vector(site.xpos + axes[:, 2] * 0.020),
                     xyaxes=vector([*axes[:, 0], *axes[:, 1]]))
        if fixture == "fr3-socket":
            socket = ET.SubElement(world, "body", name="socket", **frame)
        for axis in range(2):
            for sign in (-1, 1):
                if fixture == "fr3-probe":
                    # Set all four poses before the first step, then leave them fixed.
                    socket = ET.SubElement(world, "body", name=f"wall-{axis}-{sign}",
                                           mocap="true", **frame)
                pos = [0, 0, 0.015]
                pos[axis] = sign * 0.010
                size = [0.013, 0.013, 0.015]
                size[axis] = 0.003
                ET.SubElement(socket, "geom", name=f"socket-wall-{axis}-{sign}", type="box",
                              pos=vector(pos), size=vector(size), contype="32", conaffinity="16")
        attachment = model.find(".//site[@name='attachment_site']")
        wrist = next(body for body in model.iter("body") if attachment in list(body))
        peg_mount = ET.SubElement(wrist, "body", name="peg-mount")
        for key in ("pos", "quat", "euler", "axisangle", "xyaxes", "zaxis"):
            if key in attachment.attrib:
                peg_mount.set(key, attachment.get(key))
        ET.SubElement(peg_mount, "geom", name="plug", type="box", pos="0 0 0.026",
                      size="0.005 0.005 0.020", mass="0.012", contype="16", conaffinity="32",
                      friction="0.35 0.005 0.0001")
        if fixture == "fr3-probe":
            ET.SubElement(peg_mount, "site", name="mount-sensor", pos="0 0 0", size="0.001")
            sensors = ET.SubElement(model, "sensor")
            for channel in ("force", "torque"):
                ET.SubElement(sensors, channel, name="mount-" + channel, site="mount-sensor")
    return mujoco.MjModel.from_xml_string(ET.tostring(model, encoding="unicode"), assets)


def main():
    parser = ArgumentParser()
    parser.add_argument("--probe-only", action="store_true", help="Only rebuild the instrumented FR3 fixture")
    args = parser.parse_args()
    DESTINATION.mkdir(parents=True, exist_ok=True)
    for directory, filename, label in (
        ("unitree_go2", "go2.xml", "go2"), ("franka_fr3", "fr3.xml", "fr3"),
        ("franka_fr3", "fr3.xml", "fr3-post"), ("franka_fr3", "fr3.xml", "fr3-socket"), ("unitree_go2", "go2.xml", "go2-stairs"),
        ("unitree_go2", "go2.xml", "go2-stairs-low"), ("unitree_go2", "go2.xml", "go2-stairs-high"),
        ("franka_fr3", "fr3.xml", "fr3-probe"),
    ):
        if args.probe_only and label != "fr3-probe":
            continue
        model = collision_model(directory, filename, label)
        mujoco.mj_saveModel(model, str(DESTINATION / f"{label}.mjb"), None)
        if label in ("fr3", "go2"):
            (DESTINATION / f"{label}-LICENSE.txt").write_bytes(fetch(f"{directory}/LICENSE"))


if __name__ == "__main__":
    main()
