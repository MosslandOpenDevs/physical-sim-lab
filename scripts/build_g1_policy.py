"""Build the browser model and LSTM weights from a pinned Unitree RL Gym checkout."""

import argparse
import gzip
import tempfile
import json
import struct
import subprocess
from pathlib import Path
from xml.etree import ElementTree as ET

import mujoco
import numpy as np
import torch
from scipy.spatial import ConvexHull

REVISION = "276801e46c5d433564f24658bac64f254b7d2d4b"
OUTPUT = Path(__file__).resolve().parents[1] / "web/public/robots/g1"
LAYERS = ("memory.weight_ih_l0", "memory.weight_hh_l0", "memory.bias_ih_l0", "memory.bias_hh_l0",
          "actor.0.weight", "actor.0.bias", "actor.2.weight", "actor.2.bias")


def compact_collision_mesh(path):
    raw = path.read_bytes()
    triangles = struct.unpack_from("<I", raw, 80)[0]
    if len(raw) != 84 + triangles * 50:
        raise ValueError(f"Expected binary STL: {path}")
    record = np.dtype([("normal", "<f4", (3,)), ("vertices", "<f4", (3, 3)), ("attribute", "<u2")])
    points = np.unique(np.frombuffer(raw, dtype=record, offset=84)["vertices"].reshape(-1, 3), axis=0)
    hull = ConvexHull(points)
    vertex_map = {old: new for new, old in enumerate(hull.vertices, 1)}
    obj = ["v " + " ".join(format(float(value), ".10g") for value in points[index])
           for index in hull.vertices]
    for face, equation in zip(hull.simplices, hull.equations):
        a, b, c = points[face]
        if np.dot(np.cross(b-a, c-a), equation[:3]) < 0:
            face = face[[0, 2, 1]]
        obj.append("f " + " ".join(str(vertex_map[index]) for index in face))
    return ("\n".join(obj) + "\n").encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    parser.add_argument("--slip-course", action="store_true")
    parser.add_argument("--short-slip-course", action="store_true")
    args = parser.parse_args()
    checkout = args.checkout.resolve()
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=checkout, text=True).strip()
    if revision != REVISION:
        raise ValueError(f"Expected Unitree RL Gym revision {REVISION}")
    robot = checkout / "resources/robots/g1_description"
    xml = ET.parse(robot / "g1_12dof.xml").getroot()
    for parent in xml.iter():
        for item in list(parent):
            if item.tag == "geom" and item.get("contype") == item.get("conaffinity") == "0":
                parent.remove(item)
    asset = xml.find("asset")
    names = {geom.get("mesh") for geom in xml.iter("geom")}
    assets = {}
    for item in list(asset.findall("mesh")):
        if item.get("name") not in names:
            asset.remove(item)
        else:
            filename = item.get("file")
            compact_name = Path(filename).with_suffix(".obj").name
            assets[compact_name] = compact_collision_mesh(robot / "meshes" / filename)
            item.set("file", compact_name)
    world = xml.find("worldbody")
    floor = ET.SubElement(world, "geom", name="floor", size="0 0 0.05", type="plane")
    if args.slip_course or args.short_slip_course:
        floor.set("pos", "0 0 -0.10")
        patch_end = 2.5 if args.short_slip_course else 3.2
        for name, start, end, friction in (
            ("dry-entry", -12, 1.5, "1"), ("low-grip", 1.5, patch_end, "0.08"), ("dry-exit", patch_end, 15, "1"),
        ):
            ET.SubElement(world, "geom", name=name, type="box", priority="1",
                          pos=f"{(start + end) / 2} 0 -0.04",
                          size=f"{(end - start) / 2} 2.5 0.04",
                          friction=f"{friction} 0.005 0.0001")

    options = xml.find("option")
    if options is None:
        options = ET.SubElement(xml, "option")
    options.set("timestep", "0.002")
    model = mujoco.MjModel.from_xml_string(ET.tostring(xml, encoding="unicode"), assets)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as directory:
        compiled = Path(directory) / "g1.mjb"
        mujoco.mj_saveModel(model, str(compiled), None)
        filename = ("g1-slip-short.mjb.gz" if args.short_slip_course else
                    "g1-slip.mjb.gz" if args.slip_course else "g1.mjb.gz")
        (OUTPUT / filename).write_bytes(gzip.compress(compiled.read_bytes(), mtime=0))
    if args.slip_course or args.short_slip_course:
        return
    policy = torch.jit.load(str(checkout / "deploy/pre_train/g1/motion.pt"))
    weights = policy.state_dict()
    np.concatenate([weights[name].numpy().ravel() for name in LAYERS]).astype("<f4").tofile(OUTPUT / "policy.f32")
    observation = np.linspace(-0.7, 0.7, 47, dtype=np.float32)
    policy.hidden_state.zero_()
    policy.cell_state.zero_()
    outputs = []
    with torch.no_grad():
        for step in range(5):
            outputs.append(policy(torch.from_numpy(observation*(step+1)).unsqueeze(0)).flatten().tolist())
    (OUTPUT / "policy-reference.json").write_text(json.dumps({"observation": observation.tolist(), "outputs": outputs})+"\n",
                                                   encoding="utf-8")
    (OUTPUT / "UNITREE-LICENSE.txt").write_bytes((checkout / "LICENSE").read_bytes())


if __name__ == "__main__":
    main()
