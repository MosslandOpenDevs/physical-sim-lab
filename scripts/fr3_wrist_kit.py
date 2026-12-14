"""Prepare a small offline kit from two checked FR3 wrist archives (stdlib only)."""

import argparse
import csv
import io
import json
from pathlib import Path
import struct
import zipfile

if __package__:
    from .lab_archive import ROOT, sha
else:
    from lab_archive import ROOT, sha

LAB = ROOT / "web/public/lab"
FILES = ("train.f32", "inputs.f32")


def checked(folder, meta, name):
    data = (folder / name).read_bytes()
    if sha(data) != meta["files"][name]:
        raise ValueError("Stale signals in " + name)
    return data


def kit_data(lab):
    transfer = lab / "transfer/data"
    step = lab / "step/data"
    fit = json.loads((transfer / "observations.json").read_text())
    test = json.loads((step / "evaluation.json").read_text())
    if (fit["shape"] != [5184, 2, 25, 20] or test["shape"] != [2, 1024, 25, 6]
            or test["stepUs"] != [250, 2000] or test["dtype"] != "<f4"):
        raise ValueError("Unexpected wrist recording format")
    table = csv.DictReader(io.StringIO(checked(transfer, fit, "fixtures.csv").decode()))
    windows = checked(transfer, fit, "windows.bin")
    train = bytearray()
    for i, row in enumerate(table):
        if int(row["windowIndex"]) != i:
            raise ValueError("Training order mismatch")
        if row["split"] != "train":
            continue
        for j in range(25):
            off = ((2*i+1)*25+j)*20*4
            train.extend(windows[off:off+24])
        train.extend(struct.pack("<3f", *(float(row[k]) for k in ("clearanceMm", "labelX", "labelY"))))
    series = checked(step, test, "evaluation.bin")
    positions = csv.DictReader(io.StringIO(checked(step, test, "grid.csv").decode()))
    inputs = bytearray()
    for i, row in enumerate(positions):
        if int(row["index"]) != i:
            raise ValueError("Evaluation order mismatch")
        inputs.extend(series[i*600:(i+1)*600])
        inputs.extend(struct.pack("<f", float(row["clearanceMm"])))
    if len(train) != 4608*153*4 or len(inputs) != 1024*151*4:
        raise ValueError("Incomplete training or evaluation inputs")
    return {"train.f32": bytes(train), "inputs.f32": bytes(inputs)}


def build_kit(lab, out):
    out.mkdir(parents=True, exist_ok=True)
    content = kit_data(lab)
    hashes = {name: sha(data) for name, data in content.items()}
    content["fr3_wrist_example.py"] = (ROOT / "scripts/fr3_wrist_example.py").read_bytes()
    content["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    path = out / "fr3-wrist-kit.zip"
    with zipfile.ZipFile(path, "w") as package:
        for name, data in content.items():
            info = zipfile.ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            package.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    return {**hashes, path.name: sha(path.read_bytes())}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    print(json.dumps(build_kit(LAB, args.output)))
