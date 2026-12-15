"""Build the offline verification kit and check the assets for report 02."""
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from practice.verify import digest, read_json, require
from snapshot import EDITION, FOLDER, PRACTICE, ROOT, copy_inputs

STEM = EDITION["releaseName"]
PREFIX = "between-samples"
NOTES = ("Between.ipynb", "Between.ko.ipynb", "Between.ja.ipynb")
CONTENTS = ("README.md", "expected.json", "verify.py", "plots.py", *NOTES)
LICENSES = ("assets/go2-LICENSE.txt", "assets/fr3-LICENSE.txt", "g1/UNITREE-LICENSE.txt")


def article(path):
    data = path.read_bytes()
    marker = b'<script type="application/json" id="issue">'
    config = json.loads(data.split(marker, 1)[1].split(b"</script>", 1)[0])
    require(config["offline"] and config["edition"] == EDITION, "standalone edition")
    require(all(v["url"].startswith("data:image/webp;base64,") for v in config["art"].values()), "art")
    require(config["d"]["results"] == read_json(PRACTICE / "expected.json"), "reader totals")
    return data


def prepare(folder, destination):
    copy_inputs(destination)
    for filename in CONTENTS:
        shutil.copyfile(PRACTICE / filename, destination / filename)
    (destination / "report.html").write_bytes(article(folder / f"{STEM}.html"))
    viewer = subprocess.check_output(["node", str(FOLDER / "companion.mjs")])
    require(viewer.count(b"data:image/svg+xml;base64,") == 15, "notebook outputs")
    (destination / "index.html").write_bytes(viewer)
    shutil.copyfile(ROOT / "LICENSE", destination / "LICENSE")
    (destination / "licenses").mkdir()
    for name in LICENSES:
        source = ROOT / "web/public/robots" / name
        shutil.copyfile(source, destination / "licenses" / source.name)
    files = sorted(f for f in destination.rglob("*") if f.is_file())
    checks = [f"{digest(f.read_bytes())}  {f.relative_to(destination).as_posix()}\n" for f in files]
    (destination / "SHA256SUMS").write_text("".join(checks), encoding="utf-8")


def pack(folder):
    path = folder / EDITION["kit"]
    date = tuple(map(int, EDITION["date"].split("-"))) + (0, 0, 0)
    with TemporaryDirectory() as work:
        root = Path(work) / PREFIX
        prepare(folder, root)
        members = {p.relative_to(root).as_posix(): p.read_bytes()
                   for p in sorted(root.rglob("*")) if p.is_file()}
        with ZipFile(path, "w") as archive:
            for name, raw in members.items():
                meta = ZipInfo(PREFIX + "/" + name, date)
                meta.create_system = 3
                meta.compress_type = ZIP_DEFLATED
                meta.external_attr = 0o100644 << 16
                archive.writestr(meta, raw, compresslevel=8)

    with TemporaryDirectory() as tmp, ZipFile(path) as archive:
        require(archive.testzip() is None and len(archive.namelist()) == len(members), "ZIP")
        archive.extractall(tmp)
        dest = Path(tmp) / PREFIX
        for k, data in members.items():
            require((dest / k).read_bytes() == data, k)
        verified = subprocess.check_output([sys.executable, "-I", "-B", str(dest / "verify.py"), "--json"], cwd=tmp)
        require(json.loads(verified) == read_json(PRACTICE / "expected.json"), "isolated check")
    print(f"{path.name} · {len(members)} files · source rows, notebook outputs and summaries checked")


def release(folder, course):
    data = course.read_bytes()
    require(digest(data) == EDITION["courseSha256"], "Go2 class kit")
    (folder / EDITION["course"]).write_bytes(data)
    bib = STEM + ".bib"
    (folder / bib).write_text(
        "@techreport{mossland2026between,\n"
        "  author = {{Mossland Open Devs}},\n"
        "  title = {Between Samples},\n"
        "  institution = {{Mossland Physical Simulation Lab}},\n"
        "  type = {Research report},\n"
        "  number = {02},\n"
        "  year = {2026},\n"
        "  month = dec,\n"
        f"  url = {{{EDITION['site']}reports/{EDITION['edition']}/}},\n"
        f"  note = {{Simulated experiments at {EDITION['commit'][:7]}, release {EDITION['tag']}}}\n"
        "}\n", encoding="utf-8")
    names = [EDITION["kit"], EDITION["course"], bib, STEM + ".html"]
    for code in ("en", "ko", "ja"):
        name = f"{STEM}-{code}.pdf"
        require((folder / name).read_bytes().startswith(b"%PDF-"), name)
        names.append(name)
    checks = [f"{digest((folder / name).read_bytes())}  {name}\n" for name in sorted(names)]
    (folder / "SHA256SUMS").write_text("".join(checks), encoding="utf-8")
    print("".join(checks), end="")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Standalone HTML and three printed editions")
    parser.add_argument("--course", type=Path, help="Check and package the frozen go2-workshop.zip")
    opts = parser.parse_args()
    pack(opts.folder)
    if opts.course:
        release(opts.folder, opts.course)
