import argparse
import csv
import json
import shutil
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def first_contact_time(row):
    contact_times = [
        float(row[key])
        for key in ("first_wall_contact_s", "first_backstop_contact_s")
        if row[key]
    ]
    return min(contact_times, default=None)


def main():
    parser = argparse.ArgumentParser(description="Build the static cable sweep explorer")
    parser.add_argument("output", type=Path)
    output = parser.parse_args().output
    web = ROOT / "web"
    shutil.copytree(web / "public", output, dirs_exist_ok=True)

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
