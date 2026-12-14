"""Build verified, deterministic downloads and small static browser slices."""

import csv
import hashlib
import io
import json
import zipfile
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TABLES = {2000: "scores.csv", 1000: "dt-1000us.csv", 500: "dt-500us.csv", 250: "dt-250us.csv"}
KEY = ["clearanceMm", "timeMs", "dxMm", "dyMm", "controller"]


def sha(content):
    return hashlib.sha256(content).hexdigest()


def parse(content):
    return list(csv.DictReader(io.StringIO(content.decode("utf-8"))))


def key(row):
    return tuple(row[k] for k in KEY)


def build_slices(target, tables, members):
    """Join individual seed results at 2 ms and integration-step outcomes by key."""
    target.mkdir(exist_ok=True)
    votes = {}
    for row in members:
        slot = votes.setdefault(key(row), {})
        if row["seed"] in slot:
            raise ValueError("Duplicate seed result")
        slot[row["seed"]] = row["held"] == "true"
    if len(votes) != 4 * 1734 or any(set(s) != {"1731", "17", "37"} for s in votes.values()):
        raise ValueError("Incomplete single-seed results")
    mask = defaultdict(int)
    base_keys = {key(row) for row in tables[2000]}
    if not votes.keys() <= base_keys:
        raise ValueError("Missing ensemble rows")
    for i, step in enumerate(TABLES):
        if step not in tables:
            continue
        table = tables[step]
        if len(table) != 12138 or len(base_keys) != len(table) or {key(row) for row in table} != base_keys:
            raise ValueError("Incomplete or duplicate evaluation rows")
        for row in table:
            mask[key(row)] |= int(row["held"] == "true") << i
    for step, table in tables.items():
        groups = defaultdict(list)
        for row in table:
            uid = key(row)
            clearance = round(100 * float(row["clearanceMm"]))
            groups[(clearance, row["timeMs"])].append({
                **row, "votes": sum(votes[uid].values()) if uid in votes else "",
                "stepMask": mask[uid],
            })
        for (clearance, time), rows in groups.items():
            if len(rows) != 7 * 289:
                raise ValueError("Incomplete slice")
            with (target / f"{clearance}-{time}-{step}.csv").open("w", newline="", encoding="utf-8") as f:
                writer = csv.DictWriter(f, list(rows[0]), lineterminator="\n")
                writer.writeheader()
                writer.writerows(rows)


def build_probe_bundle(output):
    root = output / "lab/probe"
    folder = root / "data"
    manifest = json.loads((folder / "models.json").read_text(encoding="utf-8"))
    observations = json.loads((folder / "observations.json").read_text(encoding="utf-8"))
    model = output / "robots/assets/fr3-probe.mjb"
    if sha(model.read_bytes()) != manifest["modelSha256"] or manifest["modelSha256"] != observations["modelSha256"]:
        raise ValueError("Instrumented model hash mismatch")
    if observations["files"] != manifest["inputs"]:
        raise ValueError("Observation manifest disagrees with the trainer")
    hashes = dict(observations["files"])
    for models in manifest["models"].values():
        for model_info in models:
            hashes[model_info["file"]] = model_info["sha256"]
    payloads = {}
    files = []
    for name in [*hashes, "observations.json", "models.json", "native.json", *TABLES.values(), "seeds.csv"]:
        data = (folder / name).read_bytes()
        digest = sha(data)
        if name in hashes and hashes[name] != digest:
            raise ValueError(f"Hash mismatch for {name}")
        record = {"path": name, "bytes": len(data), "sha256": digest}
        if name.endswith(".csv"):
            record["columns"] = data.split(b"\n", 1)[0].decode().split(",")
            record["rows"] = data.count(b"\n") - 1
        files.append(record)
        payloads[name] = data
    tables = {step: parse(payloads[name]) for step, name in TABLES.items()}
    members = parse(payloads["seeds.csv"])
    build_slices(root / "slices", tables, members)
    metadata = {"version": 1, "engine": observations["engine"], "modelSha256": manifest["modelSha256"],
                "stepMicroseconds": list(TABLES), "controlPeriodSeconds": .002,
                "fixtures": len(tables[2000]) // 7, "runs": sum(map(len, tables.values())) + len(members),
                "fitting": observations["selection"], "files": files}
    payloads["manifest.json"] = (json.dumps(metadata, indent=2) + "\n").encode()
    (folder / "manifest.json").write_bytes(payloads["manifest.json"])
    payloads["README.md"] = (ROOT / "docs/fr3-probe.md").read_bytes()
    payloads["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    archive = folder / "fr3-probe.zip"
    with zipfile.ZipFile(archive, "w") as package:
        for name, content in payloads.items():
            info = zipfile.ZipInfo(name)
            info.external_attr = 0o100644 << 16
            package.writestr(info, content, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    (folder / "SHA256SUMS").write_text(f"{sha(archive.read_bytes())}  {archive.name}\n", encoding="utf-8")
