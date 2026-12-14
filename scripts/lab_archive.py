"""Write deterministic, self-describing archives for the public study browser."""

import hashlib
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sha(content):
    return hashlib.sha256(content).hexdigest()


def package_files(folder, name, guide, payloads, metadata):
    """Keep the ZIP independent of local timestamps and file permissions."""
    encoded = (json.dumps(metadata, indent=2) + "\n").encode()
    (folder / "manifest.json").write_bytes(encoded)
    contents = {**payloads, "manifest.json": encoded,
                "README.md": (ROOT / "docs" / (guide + ".md")).read_bytes(),
                "LICENSE": (ROOT / "LICENSE").read_bytes()}
    archive = folder / (name + ".zip")
    with zipfile.ZipFile(archive, "w") as package:
        for path, data in contents.items():
            info = zipfile.ZipInfo(path)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            package.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    (folder / "SHA256SUMS").write_text(f"{sha(archive.read_bytes())}  {archive.name}\n", encoding="utf-8")


def file_entry(name, data, **attributes):
    entry = {**attributes, "path": name, "bytes": len(data), "sha256": sha(data)}
    if name.endswith(".csv"):
        lines = data.decode("utf-8").splitlines()
        entry.update(columns=lines[0].split(","), rows=len(lines)-1)
    return entry
