"""Validate the G1 trajectories, numerical checks and policy before publishing."""

import gzip
import json

if __package__:
    from .lab_archive import file_entry, package_files, sha
else:
    from lab_archive import file_entry, package_files, sha


def require(value, label):
    if not value:
        raise ValueError(f"Invalid G1 {label}")


def build_g1_bundle(output):
    folder = output / "robots/balance"
    g1 = output / "robots/g1"
    steps = [2000, 1000, 500, 250]
    paths = {"sweep.csv": "Evaluation", **{f"native/dt-{us}us.csv": "Native" for us in steps},
             "protocol.json": "Checks", "resolution.json": "Checks", "feedback.json": "Checks",
             "feedback/motion.json": "Recordings", "feedback/motion.bin.gz": "Recordings"}
    payloads = {name: (folder / name).read_bytes() for name in paths}
    files = [file_entry(k, data, group=paths[k]) for k, data in payloads.items()]
    meta = json.loads(payloads["protocol.json"])
    settings = meta["settings"]
    require(settings["protocol"] == "g1-pulse-v1", "protocol")
    require(sha(gzip.decompress((g1 / "g1.mjb.gz").read_bytes())) == settings["modelSha256"], "model hash")
    require(sha((g1 / "policy.f32").read_bytes()) == settings["policySha256"], "policy hash")
    index = json.loads(payloads["resolution.json"])
    require(index["rows"] == files[0]["rows"] == meta["rows"] == 4096, "sweep size")
    require(index["sha256"] == files[0]["sha256"] == meta["sha256"], "sweep hash")
    require([t["us"] for t in index["tables"]] == steps, "step sizes")
    for table, source in zip(index["tables"], files[1:5]):
        require(table["file"] == source["path"] and table["sha256"] == source["sha256"], "native table")
        require(source["rows"] == 4097 and len(table["fallMs"]) == 4096, "native trial count")
        times = [round(float(t)*1000) if t else None for line in payloads[table["file"]].splitlines()[2:]
                 for t in [line.split(b",")[source["columns"].index("fallTime")]]]
        require(times == table["fallMs"], "native trial order")
    require(index["feedbackSha256"] == sha(payloads["feedback.json"]), "feedback summary")
    check = json.loads(payloads["feedback.json"])
    require(check["trials"] == 129 and check["modelSha256"] == settings["modelSha256"], "feedback sample")
    motion = json.loads(payloads["feedback/motion.json"])
    raw = gzip.decompress(payloads["feedback/motion.bin.gz"])
    require(motion["source"] == settings and motion["dtype"] == "<f8" and
            motion["modes"] == ["browser", "torque", "target", "policy"], "motion protocol")
    require(len(raw) == 4 * 4001 * 22 * 8 and motion["frames"] == 4001 and
            len(motion["columns"]) == 22 and sha(raw) == motion["sha256"], "motion data")
    metadata = {"version": 1, "study": settings["protocol"], "engine": settings["engine"],
                "native": check["native"], "numpy": check["numpy"], "modelSha256": settings["modelSha256"],
                "policySha256": settings["policySha256"], "stepMicroseconds": steps,
                "controlPeriodSeconds": settings["step"], "duration": settings["duration"],
                "fixtures": meta["rows"], "referenceRows": 4,
                "rows": sum(item.get("rows", 0) for item in files), "files": files}
    package_files(folder, "g1-balance", "g1-balance", payloads, metadata)
