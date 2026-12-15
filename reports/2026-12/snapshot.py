"""Recompute the report's offline lookups from the archived experiment results."""
import argparse
import hashlib
import json
import tempfile
from pathlib import Path

from practice import verify

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / "web/public"
EDITION = json.loads((HERE / "edition.json").read_text(encoding="utf-8"))
SOURCES = json.loads((HERE / "practice/sources.json").read_text(encoding="utf-8"))


def pinned_files():
    """Read unmodified source data. All ten SHA-256 checks precede publication."""
    verify.check(SOURCES["commit"] == EDITION["commit"], "wrong study revision")
    for name, meta in SOURCES["files"].items():
        blob = (HERE.parents[1] / meta["path"]).read_bytes()
        verify.check(hashlib.sha256(blob).hexdigest() == meta["sha256"], meta["path"])
        yield name, blob


def wrist():
    def layers(name):
        path = SOURCE / "lab/wrist/data" / (name + ".json")
        return json.loads(path.read_text(encoding="utf-8"))["layers"]
    base, scan = layers("report"), layers("duration")
    samples = {0: base["full"], 50: base["tail"], 80: base["long"]}
    for ms in range(0, 121, 10):
        if ms not in samples:
            samples[ms] = scan[f"end{ms}"]
    return [[samples[t][model + "-1731"]["held"] for t in sorted(samples)]
            for model in ("DenseBurst", "AttentionBurst")]


def record(site):
    with tempfile.TemporaryDirectory() as temp:
        verify.DATA = Path(temp)
        for name, blob in pinned_files():
            (verify.DATA / name).write_bytes(blob)
        verify.verify_inputs()
        verify.audit_windows()
        poses = verify.go2()
        pose_table = [poses[h, d] for h in range(80, 35, -4) for d in range(-32, 33)]
        verify.check(not verify.categories(poses)["onlyB"], "update the five map classes")
        timing = []
        for ms in range(560, 601, 2):
            def rates(r):
                return [r["per_pose_pp"], r["per_terrain_pp"]]
            pair = verify.g1(ms)
            omitted = [rates(verify.g1(ms, d)) for d in range(48)]
            timing.append([ms, pair["onlyA"], pair["onlyB"], rates(pair), omitted])
        verify.check(verify.flips(600)["per_terrain_pp"] == [45], "load sensitivity")
    sizes = {k: f"{(site / path).stat().st_size / 1e6:.1f}" for k, path in EDITION["archives"].items()}
    return {"source": EDITION["commit"], "poses": pose_table, "timing": timing,
            "outage": wrist(), "archiveMB": sizes}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, help="output from scripts/build_cable_site.py")
    parser.add_argument("--write", action="store_true", help="write instead of comparing")
    args = parser.parse_args()
    output = HERE / "records.json"
    data = json.dumps(record(args.site), separators=(",", ":")) + "\n"
    if args.write:
        output.write_text(data, encoding="utf-8")
    else:
        verify.check(output.read_text(encoding="utf-8") == data, "offline records differ")
        print("Verified 780 Go2 pairs, 21 G1 times × 49 load sets, two 13-point FR3 curves and 8 ZIP sizes.")
