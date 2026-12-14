"""Check published research ZIPs against their advertised hashes and source files.

Use a local checkout at the same revision as the site. All reads are in memory.
The script never extracts an archive into the working tree.
"""

import argparse
import csv
import gzip
import hashlib
import io
import json
import zipfile
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://mosslandopendevs.github.io/physical-sim-lab/"
STUDIES = {
    "insertion": ("lab/data", "fr3-research", "fr3-data", "fr3-socket", 16605, 17),
    "probe": ("lab/probe/data", "fr3-probe", "fr3-probe", "fr3-probe", 69360, 23),
    "transfer": ("lab/transfer/data", "fr3-transfer", "fr3-transfer", "fr3-probe", 51200, 29),
    "balance": ("robots/balance", "g1-balance", "g1-balance", "g1", 20484, 10),
    "step": ("lab/step/data", "fr3-step", "fr3-step", "fr3-probe", 50176, 27),
}


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify(study, fetch):
    folder, name, card, model, runs, count = STUDIES[study]
    filename = name + ".zip"
    archive = fetch(f"{folder}/{filename}")
    digest = sha(archive)
    checksum = fetch(f"{folder}/SHA256SUMS").decode().strip().split()
    require(checksum == [digest, filename], f"{filename} checksum mismatch")
    manifest = fetch(f"{folder}/manifest.json")
    meta = json.loads(manifest)
    require(meta.get("runs", meta.get("rows")) == runs, f"{filename} run count mismatch")
    entries = meta["files"]
    if study == "step":
        require(meta.get("nativeRuns") == runs, "Native comparison count mismatch")
        require(len(meta["slices"]["sha256"]) * meta["slices"]["size"] == 1024, "Missing slice hashes")
    require(len(entries) == count, f"{filename} file count mismatch")
    model_file = "robots/g1/g1.mjb.gz" if model == "g1" else f"robots/assets/{model}.mjb"
    assets = [(model_file, "modelSha256")]
    if model == "g1":
        assets.append(("robots/g1/policy.f32", "policySha256"))
    for path, key in assets:
        downloaded = fetch(path)
        require(downloaded == (ROOT / "web/public" / path).read_bytes(), f"{path} differs from checkout")
        data = gzip.decompress(downloaded) if path.endswith(".gz") else downloaded
        require(sha(data) == meta[key], f"{filename} mismatch in {path}")
    source = ROOT / "web/public" / ("lab" if study == "insertion" else folder)
    with zipfile.ZipFile(io.BytesIO(archive)) as package:
        require(package.testzip() is None, f"{filename} CRC error")
        expected = {"manifest.json", "LICENSE", "README.md", *(item["path"] for item in entries)}
        require(expected == set(package.namelist()) and len(package.namelist()) == count + 3,
                f"{filename} unexpected or duplicate files")
        require(package.read("manifest.json") == manifest, f"{filename} manifest mismatch")
        require(package.read("README.md") == (ROOT / f"docs/{card}.md").read_bytes(),
                f"{filename} guide differs from checkout")
        require(package.read("LICENSE") == (ROOT / "LICENSE").read_bytes(),
                f"{filename} license differs from checkout")
        for entry in entries:
            path = entry["path"]
            require(not Path(path).is_absolute() and ".." not in Path(path).parts, "Unexpected path")
            data = package.read(path)
            require(len(data) == entry["bytes"] and sha(data) == entry["sha256"], f"{path} mismatch")
            if path == "overview.json":
                require(data == fetch(f"{folder}/{path}"), "Browser and ZIP summaries differ")
            else:
                require(data == (source / path).read_bytes(), f"{path} differs from checkout")
            if "rows" in entry:
                reader = csv.reader(io.StringIO(data.decode()))
                require(next(reader) == entry["columns"], f"{path} field mismatch")
                require(sum(1 for _ in reader) == entry["rows"], f"{path} record count mismatch")
    return {"name": filename, "bytes": len(archive), "sha256": digest,
            "runs" if "runs" in meta else "rows": runs, "files": count}


def main():
    parser = argparse.ArgumentParser(description="Verify published research bundles without extracting files")
    parser.add_argument("--site", default=SITE, help="Published site URL or built directory")
    parser.add_argument("--study", choices=STUDIES)
    args = parser.parse_args()
    site = args.site.rstrip("/") + "/"

    def fetch(path):
        if site.startswith(("https://", "http://")):
            with urlopen(urljoin(site, path), timeout=90) as response:
                return response.read()
        return (Path(site) / path).read_bytes()

    for name in [args.study] if args.study else STUDIES:
        print(json.dumps(verify(name, fetch)), flush=True)


if __name__ == "__main__":
    main()
