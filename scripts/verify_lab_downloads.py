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

if __package__:
    from .fr3_wrist_kit import kit_data
else:
    from fr3_wrist_kit import kit_data

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://mosslandopendevs.github.io/physical-sim-lab/"
STUDIES = {
    "insertion": ("lab/data", "fr3-research", "fr3-data", "fr3-socket", 16605, 17),
    "probe": ("lab/probe/data", "fr3-probe", "fr3-probe", "fr3-probe", 69360, 23),
    "transfer": ("lab/transfer/data", "fr3-transfer", "fr3-transfer", "fr3-probe", 51200, 29),
    "balance": ("robots/balance", "g1-balance", "g1-balance", "g1", 20484, 10),
    "step": ("lab/step/data", "fr3-step", "fr3-step", "fr3-probe", 50176, 27),
    "wrist": ("lab/wrist/data", "fr3-wrist", "fr3-wrist", "fr3-probe", 145408, 42),
    "foothold": ("robots/foothold/data", "g1-foothold", "g1-foothold", "g1", 993792, 78),
    "clocks": ("robots/foothold/clocks/data", "g1-clocks", "g1-clocks", "g1", 869568, 40),
    "landing": ("robots/landing-grid/study", "go2-grid", "go2-grid", "go2", 16380, 7),
    "shapes": ("lab/shapes/data", "fr3-shapes", "fr3-shapes", "fr3-probe", 5616, 50),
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
    if study in ("step", "wrist"):
        require(len(meta["slices"]["sha256"]) * meta["slices"]["size"] == 1024, "Missing slice hashes")
    if study == "step":
        require(meta.get("nativeRuns") == runs, "Native comparison count mismatch")
    if study == "clocks":
        require(meta["nativeRuns"] == meta["wasmRuns"] == meta["fixtures"]*meta["draws"]*7 == runs and
                meta["observations"] == runs*21 and meta["originalRuns"] == 248448 and
                set(meta["comparison"]) == {"node", "chromium", "webkit"} and
                sum(row["runs"] for row in meta["rounding"].values()) == 1132, "Ankle timing dimensions")
    if study == "foothold":
        require(meta["nativeRuns"] == meta["wasmRuns"] == meta["fixtures"]*meta["draws"]*8 == runs
                and meta["estimates"] == 46584 and meta["shiftedEstimates"] == 582300
                and meta["training"] == 122880 and meta["validation"] == 6144, "Ankle study dimensions")
    if study == "wrist":
        require(meta["learnedRuns"] == 49152 and meta["durationRuns"] == 61440 and
                meta["restoredRuns"] == 30720, "Wrist panel dimensions")
        kit = fetch(f"{folder}/fr3-wrist-kit.zip")
        require(sha(kit) == meta["kit"]["fr3-wrist-kit.zip"], "Wrist kit checksum")
        expected = kit_data(ROOT/"web/public/lab")
        for key, blob in expected.items():
            require(meta["kit"][key] == sha(blob), "Wrong kit input digest")
        expected["fr3_wrist_example.py"] = (ROOT/"scripts/fr3_wrist_example.py").read_bytes()
        expected["LICENSE"] = (ROOT/"LICENSE").read_bytes()
        with zipfile.ZipFile(io.BytesIO(kit)) as files:
            require(sorted(files.namelist()) == sorted(expected), "Wrist kit file list")
            for key, content in expected.items():
                require(files.read(key) == content, f"{key} differs from the source")
    require(len(entries) == count, f"{filename} file count mismatch")
    model_file = "robots/g1/g1.mjb.gz" if model == "g1" else f"robots/assets/{model}.mjb"
    assets = [(model_file, "modelSha256")]
    if model == "g1" and study not in ("foothold", "clocks"):
        assets.append(("robots/g1/policy.f32", "policySha256"))
    for path, key in assets:
        downloaded = fetch(path)
        require(downloaded == (ROOT / "web/public" / path).read_bytes(), f"{path} differs from checkout")
        data = gzip.decompress(downloaded) if path.endswith(".gz") else downloaded
        require(sha(data) == meta[key], f"{filename} mismatch in {path}")
    source = ROOT / "web/public" / ("lab" if study == "insertion" else folder)
    if study in ("landing", "shapes"):
        source = source.parent
    if study == "landing":
        require(meta["wasmRuns"] == 2340 and meta["nativeRuns"] == 14040
                and meta["fixtures"] == 780 and meta["mirrorGroups"] == 396, "Go2 dimensions")
    if study == "shapes":
        require(meta["learnedRuns"] == 5184 and meta["referenceRuns"] == 432
                and meta["fixtures"] == 54 and meta["training"] == 6144, "FR3 dimensions")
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
            elif study == "clocks" and path.startswith("source/"):
                expected_file = ROOT / "web/public/robots/foothold/data" / path[len("source/"):]
                require(data == expected_file.read_bytes(), f"{path} differs from the original rig")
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
