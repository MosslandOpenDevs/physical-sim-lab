import argparse
import csv
import json
import shutil
import subprocess
from pathlib import Path

if __package__:
    from .build_classroom import build_classroom
    from .build_validation import build_validation
    from .foothold_bundle import build_foothold_bundle
    from .clocks_bundle import build_clocks_bundle
    from .g1_bundle import build_g1_bundle
    from .lab_archive import file_entry, package_files, sha
    from .probe_bundle import build_probe_bundle
    from .step_bundle import build_step_bundle
    from .study_bundles import build_additional_bundles
    from .study_catalog import build as build_study_catalog
    from .wrist_bundle import build_wrist_bundle
else:
    from build_classroom import build_classroom
    from build_validation import build_validation
    from foothold_bundle import build_foothold_bundle
    from clocks_bundle import build_clocks_bundle
    from g1_bundle import build_g1_bundle
    from lab_archive import file_entry, package_files, sha
    from probe_bundle import build_probe_bundle
    from step_bundle import build_step_bundle
    from study_bundles import build_additional_bundles
    from study_catalog import build as build_study_catalog
    from wrist_bundle import build_wrist_bundle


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
    if sha(model.read_bytes()) != report["modelSha256"]:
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
        item = file_entry(name, content, group=group)
        if not name.endswith(".csv"):
            weights = json.loads(content)
            item["seed"] = weights["seed"]
            if weights["trainSha256"] != sha(payloads["feedback/train.csv"]):
                raise ValueError(f"Training data hash mismatch in {name}")
        payloads[name] = content
        records.append(item)
    manifest = {key: report[key] for key in ("engine", "stepSeconds", "duration", "modelSha256")}
    manifest.update({"version": 1, "files": records,
                     "rows": sum(item.get("rows", 0) for item in records)})
    package_files(folder, "fr3-research", "fr3-data", payloads, manifest)


def main():
    parser = argparse.ArgumentParser(description="Build the static browser demos")
    parser.add_argument("output", type=Path)
    output = parser.parse_args().output
    web = ROOT / "web"
    shutil.copytree(web / "public", output, dirs_exist_ok=True)
    subprocess.run(["node", str(web / "build-catalog-messages.js"), str(output)], check=True)

    build_research_bundle(output)
    build_probe_bundle(output)
    build_probe_bundle(output, timed=True)
    build_g1_bundle(output)
    build_step_bundle(output)
    build_wrist_bundle(output)
    build_foothold_bundle(output)
    build_clocks_bundle(output)
    build_additional_bundles(output)
    build_study_catalog(output)
    subprocess.run(["node", str(web / "verify-rows.js"), str(output), "--write"], check=True)
    subprocess.run(["node", str(ROOT / "reports/2026-12/build.mjs"), str(output)], check=True)
    subprocess.run(["node", str(ROOT / "reports/2026-12-02/build.mjs"), str(output)], check=True)
    build_validation(output / "research")
    subprocess.run(["node", str(web / "build-research.js"), str(output / "research")], check=True)

    # Reference-only copy for offline builds. CI replaces it with the independently scored board.
    subprocess.run(["node", str(web / "run-landing-grid.js"), "--local", "--output",
                    str(output / "robots/landing-grid/data")], check=True)

    vendor = output / "vendor"
    vendor.mkdir(exist_ok=True)
    for library, files in (
        ("@mujoco/mujoco", ("mujoco.js", "mujoco.wasm")),
        ("three", ("build/three.module.js", "build/three.core.js",
                   "examples/jsm/controls/OrbitControls.js", "examples/jsm/geometries/RoundedBoxGeometry.js",
                   "LICENSE")),
    ):
        for file in files:
            name = "three-LICENSE" if file == "LICENSE" else Path(file).name
            shutil.copyfile(web / "node_modules" / library / file, vendor / name)

    shutil.copyfile(ROOT / "LICENSE", output / "LICENSE")
    build_classroom(output)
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
