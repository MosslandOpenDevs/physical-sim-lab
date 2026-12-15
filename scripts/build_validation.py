"""Package the dated verification records for GitHub Releases and Pages."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from zipfile import ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = ROOT / "research" / "aeb8c50"
BUNDLE = "physical-sim-lab-validation-aeb8c50"
LANGUAGES = {"English": "en", "한국어": "ko", "日本語": "ja"}


def sections(path):
    """Read the translated abstracts. Additional method notes stay on GitHub."""
    text = path.read_text(encoding="utf-8").split("\n---\n")[0]
    chunks = re.split(r"^## (.+)$", text, flags=re.M)
    translations = {}
    for title, body in zip(chunks[1::2], chunks[2::2]):
        if title in LANGUAGES:
            translations[LANGUAGES[title]] = body.strip().split("\n\n")
    if set(translations) != set(LANGUAGES.values()):
        raise ValueError(f"Missing translation in {path.name}")
    return translations


def publish_notes(output):
    notes = ROOT / "research" / "notes"
    entries = json.loads((notes / "index.json").read_text(encoding="utf-8"))
    for entry in entries:
        path = notes / (entry["slug"] + ".md")
        entry["copy"] = {}
        for language, chunks in sections(path).items():
            if len(chunks) != 4 or not chunks[0].startswith("### "):
                raise ValueError(f"Expected question, method, result and limit in {path.name}")
            title, method, result, limit = chunks
            entry["copy"][language] = dict(title=title[4:], method=method, result=result, limit=limit)
    roadmap = {}
    for language, chunks in sections(ROOT / "research" / "ROADMAP.md").items():
        if len(chunks) != 13 or not all(h.startswith("### ") for h in chunks[1::3]):
            raise ValueError(f"Invalid roadmap for {language}")
        roadmap[language] = dict(intro=chunks[0], items=[
            dict(title=title[4:], plan=plan, criterion=criterion)
            for title, plan, criterion in zip(chunks[1::3], chunks[2::3], chunks[3::3])
        ])
    (output / "library.json").write_text(
        json.dumps(dict(entries=entries, roadmap=roadmap), ensure_ascii=False) + "\n", encoding="utf-8")


def build_validation(output):
    # Exclude build products and machine-specific files even in a working checkout.
    subprocess.run([sys.executable, "-B", str(SNAPSHOT / "verify.py")], check=True)
    manifest = (SNAPSHOT / "SHA256SUMS").read_text(encoding="ascii")
    names = [line.split("  ", 1)[1] for line in manifest.splitlines()]
    output.mkdir(parents=True, exist_ok=True)
    archive = output / (BUNDLE + ".zip")
    with ZipFile(archive, "w", compression=ZIP_STORED) as z:
        for name in sorted(names + ["SHA256SUMS"]):
            item = ZipInfo(BUNDLE + "/" + name, (2026, 12, 15, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            z.writestr(item, (SNAPSHOT / name).read_bytes())
    sha = hashlib.sha256(archive.read_bytes()).hexdigest()
    (output / "SHA256SUMS").write_bytes(f"{sha}  {archive.name}\n".encode("ascii"))
    (output / "archive.json").write_text(json.dumps({
        "file": archive.name, "bytes": archive.stat().st_size, "sha256": sha,
        "files": len(names) + 1,
    }) + "\n", encoding="ascii")
    for name in ("readings.json", "views.csv", "datasets.json"):
        shutil.copyfile(SNAPSHOT / "evidence" / name, output / name)
    publish_notes(output)
    print(archive.name, sha)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output", type=Path)
    build_validation(cli.parse_args().output)
