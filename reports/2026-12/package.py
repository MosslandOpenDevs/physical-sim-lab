"""Package the three notebooks, their inputs and the offline report for GitHub Releases."""

import argparse
import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from snapshot import EDITION, HERE, pinned_files
from workbook import workbook

STEM = EDITION["releaseName"]
KIT = EDITION["kit"]
FOLDER = "physical-sim-lab-checks"
CONTENTS = (
    "README.md",
    "sources.json",
    "expected.json",
    "plots.py",
    "verify.py",
    "Lab.ipynb",
    "Lab.ko.ipynb",
    "Lab.ja.ipynb",
)


def sources(folder):
    files = {key: (HERE / "practice" / key).read_bytes() for key in CONTENTS}
    files["LICENSE"] = (HERE.parents[1] / "LICENSE").read_bytes()
    files["index.html"] = workbook().encode()
    files["report.html"] = (folder / (STEM + ".html")).read_bytes()
    if b'id="artwork"' not in files["report.html"]:
        raise ValueError("Use the self-contained edition with embedded images.")
    files.update({"data/" + name: data for name, data in pinned_files()})
    return files


def write_kit(folder):
    payload = sources(folder)
    date = tuple(map(int, EDITION["date"].split("-"))) + (0, 0, 0)
    with ZipFile(folder / KIT, "w") as archive:
        for name, data in sorted(payload.items()):
            member = ZipInfo(FOLDER + "/" + name, date)
            member.compress_type = ZIP_DEFLATED
            member.create_system = 3
            member.external_attr = 0o100644 << 16
            archive.writestr(member, data, compresslevel=8)

    # Verify the delivered bytes from a fresh directory with an isolated interpreter.
    with tempfile.TemporaryDirectory() as tmp, ZipFile(folder / KIT) as archive:
        if archive.testzip() or len(archive.namelist()) != len(payload):
            raise ValueError("Corrupt kit")
        archive.extractall(tmp)
        dest = Path(tmp) / FOLDER
        for name, data in payload.items():
            if (dest / name).read_bytes() != data:
                raise ValueError(name)
        report = subprocess.check_output([sys.executable, "-I", str(dest / "verify.py")], cwd=tmp)
        if json.loads(report) != json.loads(payload["expected.json"]):
            raise ValueError("Recomputed results differ")
    print(f"{KIT} · {len(payload)} files · all expected results reproduced")


def assets(folder):
    bib = STEM + ".bib"
    (folder / bib).write_text(
        "@techreport{mossland2026motion,\n"
        "  author = {{Mossland Physical Simulation Lab}},\n"
        "  title = {Same Motion, Different Outcomes},\n"
        "  institution = {{Mossland Physical Simulation Lab}},\n"
        "  type = {Research report},\n"
        "  number = {01},\n"
        "  year = {2026},\n"
        "  month = dec,\n"
        f"  url = {{{EDITION['site']}reports/{EDITION['edition']}/}},\n"
        f"  note = {{Simulated results at revision {EDITION['commit'][:7]}}}\n"
        "}\n",
        encoding="utf-8",
    )
    names = [KIT, bib, STEM + ".html"]
    for lang in ("en", "ko", "ja"):
        name = f"{STEM}-{lang}.pdf"
        if not (folder / name).read_bytes().startswith(b"%PDF-"):
            raise ValueError(name)
        names.append(name)
    hashes = [
        f"{hashlib.sha256((folder / name).read_bytes()).hexdigest()}  {name}\n"
        for name in sorted(names)
    ]
    (folder / "SHA256SUMS").write_text("".join(hashes), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "folder", type=Path, help="export folder created by build.mjs and print.cjs"
    )
    parser.add_argument(
        "--kit-only", action="store_true", help="rebuild exercises without PDF files"
    )
    args = parser.parse_args()
    write_kit(args.folder)
    if not args.kit_only:
        assets(args.folder)
