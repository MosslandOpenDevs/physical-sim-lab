"""Build an optional display-only G1 surface for the public walking model.

Python 3.11, NumPy 2.4.6 and fast-simplification 0.2.0. Source meshes and
the body frames come from the exact revision used by build_g1_policy.py.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import tempfile
from urllib.request import urlopen
from xml.etree import ElementTree as ET

import fast_simplification
import numpy as np

REVISION = "276801e46c5d433564f24658bac64f254b7d2d4b"
ORIGIN = f"https://raw.githubusercontent.com/unitreerobotics/unitree_rl_gym/{REVISION}/"
DIRECTORY = "resources/robots/g1_description/"
DEST = Path(__file__).resolve().parents[1] / "web/public/robots/g1"
TRIANGLE = np.dtype([("normal", "<f4", 3), ("vertices", "<f4", (3, 3)), ("attr", "<u2")])


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def get(cache, path):
    dest = cache / Path(path).name
    if dest.exists():
        return dest.read_bytes()
    for attempt in range(3):
        try:
            with urlopen(ORIGIN+path, timeout=40) as response:
                content = response.read()
            dest.write_bytes(content)
            return content
        except OSError:
            if attempt == 2:
                raise


def download(cache):
    license_text = get(cache, "LICENSE")
    if license_text != (DEST / "UNITREE-LICENSE.txt").read_bytes():
        raise ValueError("The source license differs from the distributed copy")
    source = get(cache, DIRECTORY+"g1_12dof.xml")
    xml = ET.fromstring(source)
    mesh_files = {mesh.attrib["name"]: mesh.attrib["file"] for mesh in xml.findall("./asset/mesh")}
    geoms = []
    for body in xml.iter("body"):
        for geom in body.findall("geom"):
            if geom.get("group") != "1" or geom.get("mesh") == "logo_link":
                continue
            name = geom.attrib["mesh"]
            path = mesh_files[name]
            if not re.fullmatch(r"[A-Za-z0-9_]+\.STL", path):
                raise ValueError("Unexpected mesh name")
            geoms.append((body.attrib["name"], name, path, geom))
    with ThreadPoolExecutor(max_workers=4) as pool:
        raw = list(pool.map(lambda row: get(cache, DIRECTORY+"meshes/"+row[2]), geoms))
    if len(geoms) != 26:
        raise ValueError("Unexpected G1 visual layout")
    return source, geoms, raw


def compact(raw, target):
    count = struct.unpack_from("<I", raw, 80)[0]
    if len(raw) != 84 + count*50:
        raise ValueError("Expected binary STL")
    stl = np.frombuffer(raw, TRIANGLE, offset=84)
    vertices, indices = np.unique(stl["vertices"].reshape(-1, 3), axis=0, return_inverse=True)
    vertices = vertices.astype(np.float64)
    faces = indices.reshape(-1, 3).astype(np.int32)
    if count > target:
        vertices, faces = fast_simplification.simplify(vertices, faces, target_count=target)
    if not len(faces) or not np.isfinite(vertices).all() or len(vertices) > 65535:
        raise ValueError("Invalid compact geometry")
    # Positions in 0.05 mm increments relative to the unmodified STL origin.
    points = np.rint(vertices*20000)
    if np.abs(points).max() > 32767:
        raise ValueError("Position outside quantization range")
    return points.astype("<i2"), faces.astype("<u2"), count


def build(cache, output):
    source, entries, raw = download(cache)
    layout = {"revision": REVISION, "xmlSha256": sha256(source), "scaleM": 1/20000, "parts": []}
    packed = bytearray()
    for (body, name, path, geom), blob in zip(entries, raw):
        target = 10500 if name.startswith("torso") else 6400 if name == "head_link" else 3800
        points, faces, count = compact(blob, target)
        layout["parts"].append({
            "body": body, "name": name, "source": path, "sourceSha256": sha256(blob),
            "position": list(map(float, geom.get("pos", "0 0 0").split())),
            "quat": list(map(float, geom.get("quat", "1 0 0 0").split())),
            "dark": float(geom.attrib["rgba"].split()[0]) < .5,
            "vertices": len(points), "triangles": len(faces), "sourceTriangles": count,
        })
        packed.extend(points.tobytes())
        packed.extend(faces.tobytes())
        print(name, count, "->", len(faces), flush=True)
    layout["sha256"] = sha256(packed)
    output.mkdir(exist_ok=True, parents=True)
    (output / "surface.bin.gz").write_bytes(gzip.compress(packed, compresslevel=9, mtime=0))
    (output / "surface.json").write_text(json.dumps(layout, indent=2) + "\n")
    print("Surface bytes", len(packed), "SHA-256", layout["sha256"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="Optional local cache for pinned source assets")
    parser.add_argument("--output", type=Path, default=DEST)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        cache = args.cache or Path(tmp)
        cache.mkdir(exist_ok=True, parents=True)
        build(cache, args.output)


if __name__ == "__main__":
    main()
