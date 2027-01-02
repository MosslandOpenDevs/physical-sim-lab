"""Build and validate a portable, allowlisted classroom package from the Pages tree."""
import argparse
import io
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

if __package__:
    from .classroom_handouts import LANGS, LESSON, NAMES, ORIGIN, guide, notebook
    from .lab_archive import ROOT, sha
else:
    from classroom_handouts import LANGS, LESSON, NAMES, ORIGIN, guide, notebook
    from lab_archive import ROOT, sha

GRID = "robots/landing-grid/"
NAME = "go2-workshop"
LOCKED = {
    "vendor/mujoco.wasm": "b4b59d8129e7435b1f756cbdd58b8b20bb52f79026efbb84866a18dc6483d42b",
    "vendor/mujoco.js": "34ac064deba9c3444404fe1d0515c5b03666a3465160faf4fe2169eb3caed4ce",
    "vendor/three.core.js": "613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578",
    "vendor/three.module.js": "104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341",
    "vendor/mujoco-third-party.txt": "aec5167579b94d6926340175b4f764b5159f4933657556d89bbfb8238d3b3eb8",
    "LICENSE": "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30",
    GRID+"study/frozen.json": "9522115930acf3378c122b8798bfbaac58f65deb8013783a7e38f5dde97196b6",
}
SITE_FILES = (
    "LICENSE", "vendor/mujoco.js", "vendor/mujoco.wasm", "vendor/three.module.js",
    "vendor/three.core.js", "vendor/three-LICENSE", "explore/mark.svg",
    "ui/messages.js", "ui/boot.js", "ui/locale.js", "ui/theme.css",
    "robots/assets/go2.mjb", "robots/assets/go2-LICENSE.txt", "robots/physics.js",
    "robots/landing/challenge.js", "robots/landing/probes.js", "robots/recovery/rig.js",
    GRID+"study/frozen.json", *(GRID+"data/"+name+".csv" for name in NAMES),
    *(GRID+name+".js" for name in ("protocol", "pool", "integrity", "selection", "section",
                                   "sensitivity", "worker", "trial")),
    "classroom/classroom.css", "classroom/index.html", "classroom/guide.css", "classroom/example.json",
    *("classroom/pair-"+lang+".webp" for lang in LANGS),
    *("classroom/"+name+".js" for name in ("charts", "lesson", "main", "player", "review", "strings",
                                          "studio", "ui")),
)


def offline_index(raw):
    # The kit opens from a local folder, so leave out the tags that describe the hosted page.
    page = re.sub(r'<(?:link rel="canonical"|meta property="og:|meta name="twitter:)[^>]*>\n', "", raw.decode())
    page = page.replace("<body>", '<body data-package="1">').replace('id="offline" hidden', 'id="offline"')
    page = re.sub(r'href="\.\./(explore/(?:#catalog)?|robots/landing-grid/(?:margins/)?|lab/data/[^"]*)"',
                  r'href="'+ORIGIN+r'\1"', page)
    package = '<a href="go2-workshop.zip" download class="pill">Class kit ↓ ZIP</a><a href="SHA256SUMS" download>SHA-256</a>'
    if package not in page or 'data-package="1"' not in page:
        raise ValueError("Check the offline download links")
    return page.replace(package, '<a href="../NOTICE.md" target="_blank" rel="noopener">Kit contents</a>').encode()


def manifest(files):
    return "".join(f"{sha(value)}  {key}\n" for key, value in sorted(files.items())).encode()


def archive(files):
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as z:
        for name, content in sorted(files.items()):
            entry = zipfile.ZipInfo(NAME+"/"+name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            z.writestr(entry, content, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    return data.getvalue()


def check_package(data, expected):
    """Extract only the just-built, known file set and rerun independent checks."""
    with zipfile.ZipFile(io.BytesIO(data)) as z, tempfile.TemporaryDirectory() as folder:
        if z.namelist() != [NAME+"/"+name for name in sorted(expected)]:
            raise ValueError("Unexpected classroom kit contents")
        root = Path(folder)
        for name, original in expected.items():
            payload = z.read(NAME+"/"+name)
            if payload != original:
                raise ValueError("Archive differs from its sources")
            target = root / name
            target.parent.mkdir(exist_ok=True, parents=True)
            target.write_bytes(payload)
        subprocess.run([sys.executable, "-B", "check.py"], cwd=root, check=True)
        subprocess.run(["node", "verify-worksheet.js", "classroom/example.json"], cwd=root, check=True)


def build_classroom(site):
    folder = site / "classroom"
    extras = {"guide.css": (LESSON / "guide.css").read_bytes()}
    with tempfile.TemporaryDirectory() as tmp:
        output = Path(tmp)/"example.json"
        subprocess.run(["node", str(ROOT / "web/verify-worksheet.js"), "--example", str(output)], check=True)
        extras["example.json"] = output.read_bytes()
    for key, value in extras.items():
        (folder/key).write_bytes(value)

    files = {name: (site/name).read_bytes() for name in SITE_FILES}
    files.update({key: (LESSON/key).read_bytes() for key in ("check.py", "serve.py", "README.md", "NOTICE.md")})
    files["vendor/mujoco-third-party.txt"] = (LESSON/"mujoco-third-party.txt").read_bytes()
    for key, digest in LOCKED.items():
        if sha(files[key]) != digest:
            raise ValueError("Confirm workshop runtime and notices for "+key)
    tables = {name: files[GRID+"data/"+name+".csv"] for name in NAMES}
    for item in json.loads(files[GRID+"study/frozen.json"])["profiles"]:
        if sha(tables[item["id"]]) != item["sha256"]:
            raise ValueError("Classroom CSV changed")
    for language in LANGS:
        suffix = "" if language == "en" else "."+language
        nb, guide_path = "go2"+suffix+".ipynb", "guide"+suffix+".html"
        files["classroom/"+nb] = extras[nb] = notebook(language, tables)
        extras[guide_path] = guide(language, tables)
        files["classroom/"+guide_path] = guide(language, tables, offline=True)
    files["classroom/index.html"] = offline_index(files["classroom/index.html"])
    # The optional Node command shares the local browser distribution, without npm.
    files["package.json"] = b'{"private":true,"type":"module"}\n'
    files["robots/physics.js"] = files["robots/physics.js"].replace(b'"@mujoco/mujoco"', b'"../vendor/mujoco.js"')
    verifier = (ROOT/"web/verify-worksheet.js").read_bytes()
    files["verify-worksheet.js"] = verifier.replace(b"./public/", b"./").replace(b"web/verify-worksheet.js",
                                                                                 b"verify-worksheet.js")
    files["SHA256SUMS"] = manifest(files)
    data = archive(files)
    check_package(data, files)
    extras[NAME+".zip"] = data
    for name, value in extras.items():
        (folder/name).write_bytes(value)
    (folder/"SHA256SUMS").write_bytes(manifest(extras))
    print("Workshop", len(files), "files", len(data), "bytes", sha(data))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    build_classroom(parser.parse_args().site)
