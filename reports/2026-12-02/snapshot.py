"""Build the reader's verified input subset from the exact files used for publication."""
import argparse
import json
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from practice.verify import Study, digest, read_json, require

FOLDER = Path(__file__).resolve().parent
ROOT = FOLDER.parents[1]
PRACTICE = FOLDER / "practice"
EDITION = read_json(FOLDER / "edition.json")
GRID = ROOT / "web/public/robots/landing-grid"
LAB = ROOT / "web/public/lab"
SHAPES = LAB / "shapes"
PATHS = {
    "go2-A.csv": GRID / "data/reference.csv",
    "go2-B.csv": GRID / "data/damped.csv",
    "go2-C.csv": GRID / "data/example.csv",
    "grid.json": GRID / "study/frozen.json",
    "native.csv": GRID / "margins/native.csv",
    "shapes.json": SHAPES / "protocol.json",
    "teachers.csv": SHAPES / "teachers/demonstrations.csv",
    "fits.json": SHAPES / "fits/fits.json",
    "runs.csv": SHAPES / "data/runs.csv",
    "references.csv": SHAPES / "data/references.csv",
    "sampling.csv": SHAPES / "data/sampling.csv",
    "probe.csv": LAB / "probe/data/fixtures.csv",
    "transfer.csv": LAB / "transfer/data/fixtures.csv",
    **{name: FOLDER / "evidence" / name for name in
       ("left.csv", "right.csv", "courses.json", "courses.csv")},
    **{name: ROOT / "docs/fr3-recording/evidence" / name for name in ("phases.csv", "force.csv")},
}


def sources():
    records = []
    for name, file in PATHS.items():
        raw = file.read_bytes()
        revision = EDITION["tag"] if file.is_relative_to(FOLDER) else EDITION["commit"]
        records.append({"name": name, "path": file.relative_to(ROOT).as_posix(), "revision": revision,
                            "bytes": len(raw), "sha256": digest(raw)})
    return {"study": EDITION["commit"], "report": EDITION["tag"], "inputs": records}


def save(path, obj):
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def copy_inputs(to):
    require(sources() == read_json(PRACTICE / "sources.json"), "input digests changed")
    (to / "data").mkdir(parents=True)
    for name, source in PATHS.items():
        shutil.copyfile(source, to / "data" / name)
    shutil.copyfile(PRACTICE / "sources.json", to / "sources.json")


def snapshot(prepare=False, reader=False):
    if prepare:
        save(PRACTICE / "sources.json", sources())
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        copy_inputs(root)
        lab = Study(root)
        actual = lab.results()
        target = PRACTICE / "expected.json"
        if prepare:
            save(target, actual)
        require(read_json(target) == actual, "aggregates changed")
        if reader:
            from extract import extract
            return extract(lab, actual)
        return actual


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--pin", action="store_true", help="For the initial edition only")
    group.add_argument("--reader", action="store_true", help="Output the embedded measurements")
    args = parser.parse_args()
    report = snapshot(args.pin, args.reader)
    if args.reader:
        json.dump(report, sys.stdout, separators=(",", ":"), allow_nan=False)
    else:
        print(f"Verified issue 02 · {len(PATHS)} files · {len(report)} result groups")
