import argparse
import csv
import hashlib
import json
import shutil
import zipfile
from pathlib import Path

if __package__:
    from .probe_bundle import build_probe_bundle
else:
    from probe_bundle import build_probe_bundle


ROOT = Path(__file__).resolve().parents[1]


def first_contact_time(row):
    contact_times = [
        float(row[key])
        for key in ("first_wall_contact_s", "first_backstop_contact_s")
        if row[key]
    ]
    return min(contact_times, default=None)


def build_research_bundle(output):
    """Package the committed FR3 tables without duplicating the robot binary."""
    lab = output / "lab"
    folder = lab / "data"
    folder.mkdir(exist_ok=True)
    report = json.loads((lab / "study.json").read_text(encoding="utf-8"))
    model = output / "robots/assets/fr3-socket.mjb"
    if hashlib.sha256(model.read_bytes()).hexdigest() != report["modelSha256"]:
        raise ValueError("FR3 model hash differs from the study")
    files = [
        ("Insertion", "study.csv"),
        ("Insertion", "feedback/continuous.csv"),
        ("Training", "feedback/train.csv"),
        ("Policy", "feedback/test.csv"),
        ("Policy", "feedback/bias.csv"),
        *(("Tilt", f"stress/sweep-{value}.csv") for value in (15, 50, 100)),
        *(("Seeds", f"seeds/flow-{value}.csv") for value in (17, 37, 79, 101)),
        ("Weights", "feedback/weights.json"),
        *(("Weights", f"seeds/flow-{value}.json") for value in (17, 37, 79, 101)),
    ]
    records = []
    payloads = {}
    for group, name in files:
        content = (lab / name).read_bytes()
        item = {"group": group, "path": name, "bytes": len(content),
                "sha256": hashlib.sha256(content).hexdigest()}
        if name.endswith(".csv"):
            lines = content.decode("utf-8").splitlines()
            item["columns"] = lines[0].split(",")
            item["rows"] = len(lines) - 1
        else:
            weights = json.loads(content)
            item["seed"] = weights["seed"]
            if weights["trainSha256"] != hashlib.sha256(payloads["feedback/train.csv"]).hexdigest():
                raise ValueError(f"Training data hash mismatch in {name}")
        payloads[name] = content
        records.append(item)
    manifest = {key: report[key] for key in ("engine", "stepSeconds", "duration", "modelSha256")}
    manifest.update({"version": 1, "files": records,
                     "rows": sum(item.get("rows", 0) for item in records)})
    payloads["manifest.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    payloads["README.md"] = (ROOT / "docs/fr3-data.md").read_bytes()
    payloads["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    (folder / "manifest.json").write_bytes(payloads["manifest.json"])
    archive = folder / "fr3-research.zip"
    with zipfile.ZipFile(archive, "w") as package:
        for name, content in payloads.items():
            info = zipfile.ZipInfo(name)
            info.external_attr = 0o100644 << 16
            package.writestr(info, content, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    (folder / "SHA256SUMS").write_text(f"{digest}  {archive.name}\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Build the static browser demos")
    parser.add_argument("output", type=Path)
    output = parser.parse_args().output
    web = ROOT / "web"
    shutil.copytree(web / "public", output, dirs_exist_ok=True)

    build_research_bundle(output)
    build_probe_bundle(output)
    build_probe_bundle(output, timed=True)

    vendor = output / "vendor"
    vendor.mkdir(exist_ok=True)
    for library, files in (
        ("@mujoco/mujoco", ("mujoco.js", "mujoco.wasm")),
        ("three", ("build/three.module.js", "build/three.core.js",
                   "examples/jsm/controls/OrbitControls.js", "LICENSE")),
    ):
        for file in files:
            name = "three-LICENSE" if file == "LICENSE" else Path(file).name
            shutil.copyfile(web / "node_modules" / library / file, vendor / name)

    shutil.copyfile(ROOT / "LICENSE", output / "LICENSE")
    shutil.copyfile(ROOT / "scenes/rack-cable-cases/interactive.xml", output / "rack-cable.xml")
    csv_path = ROOT / "results/rack-cable-sweep.csv"
    shutil.copyfile(csv_path, output / csv_path.name)
    with csv_path.open(newline="", encoding="utf-8") as source:
        cells = [
            {
                "offset": int(row["alignment_offset_mm"]),
                "slack": int(row["slack_change_mm"]),
                "outcome": row["outcome"],
                "depth": float(row["final_insertion_mm"]),
                "availableSlack": float(row["available_slack_mm"]),
                "contactSeconds": first_contact_time(row),
            }
            for row in csv.DictReader(source)
        ]
    report = json.loads((ROOT / "results/rack-cable-comparison.json").read_text(encoding="utf-8"))
    data = {
        "setupSeconds": report["interactive_setup_s"],
        "insertionSeconds": report["duration_after_insert_command_s"],
        "timestep": report["timestep_s"],
        "cells": cells,
    }
    (output / "sweep.json").write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
