"""Reconstruct the grid's sensitivity tables from the two kinds of raw runs.

Uses only Python's standard library. A record is (controller, height, signed roll).
Changing the disqualification rule does not change the original support flags.
Changing a physics margin requires a separate run for each record and margin.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path

GRID = Path(__file__).resolve().parents[1] / "web/public/robots/landing-grid"
NAMES = {"A": "reference", "B": "damped", "C": "example"}
MODES = {"reference": 1, "margin0995": .995, "margin099": .99,
         "margin095": .95, "margin050": .5, "noBodyMargin": 0}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def rows(path):
    with path.open(encoding="utf-8", newline="") as handle:
        yield from csv.DictReader(handle)


def rescore(row, cutoff):
    if not row["finalStableMs"]:
        return False
    gap = row["minContactGapMm"]
    return gap == "" or float(gap) > cutoff


def summarize(folder):
    info = json.loads((folder / "native.json").read_text(encoding="utf-8"))
    sha_model = sha(GRID.parent / "assets" / "go2.mjb")
    assert info["model"] == sha_model and info["mujoco"] == "4.1.0"
    assert info["csvSha256"] == sha(folder / "native.csv")
    assert not info["wasmNativeDifferences"]
    live, recorded, hashes = {}, {}, {}
    for id_, filename in NAMES.items():
        path = GRID / "data" / (filename + ".csv")
        hashes[filename] = sha(path)
        for row in rows(path):
            key = (id_, int(row["baseCm"]), int(row["rollDeg"]))
            assert key not in recorded
            assert rescore(row, 1) == bool(row["stableMs"])
            recorded[key] = row
    for row in rows(folder / "native.csv"):
        key = (row["id"], int(row["heightCm"]), int(row["rollDeg"]))
        assert row["mode"] in MODES and key in recorded
        assert (row["mode"], key) not in live
        live[row["mode"], key] = row
        if row["mode"] == "reference":
            assert row["failure"] == recorded[key]["failure"]
            assert row["stableMs"] == recorded[key]["stableMs"]
            assert row["finalStableStartMs"] == recorded[key]["finalStableMs"]
            assert row["firstOtherMs"] == recorded[key]["nonFootMs"]
        assert bool(row["failure"]) != bool(row["stableMs"])
        if row["firstOtherMs"]:
            assert row["failure"] == "Non-foot floor contact"
            assert float(row["minOtherDistanceMm"]) <= MODES[row["mode"]] + 1e-8
        else:
            assert row["minOtherDistanceMm"] == ""
            assert row["stableMs"] == row["finalStableStartMs"]
    assert len(recorded) == 3*780 and len(live) == 14040 == info["tested"]
    profiles = []
    for mode, cutoff in MODES.items():
        assert abs(info["nonFootMarginsM"][mode]*1000 - cutoff) < 1e-10
        measured = {}
        for id_, name in NAMES.items():
            keys = [key for key in recorded if key[0] == id_]
            assert len(keys) == 780
            fixed = sum(rescore(recorded[key], cutoff) for key in keys)
            updated = sum(bool(live[mode, key]["stableMs"]) for key in keys)
            assert updated == info["scores"][mode][id_]
            flips = []
            for key in keys:
                original = recorded[key]
                new = live[mode, key]
                if rescore(original, cutoff) != bool(new["stableMs"]):
                    flips.append(dict(baseCm=key[1], rollDeg=key[2],
                                      beforeMm=float(original["minContactGapMm"]),
                                      afterMm=float(new["minOtherDistanceMm"]),
                                      flagMs=int(new["firstOtherMs"])))
            measured[name] = dict(fixed=fixed, rerun=updated, disagreements=flips)
        profiles.append(dict(cutoffMm=cutoff, mode=mode, controllers=measured))
    return dict(model=sha_model, recordSha256=hashes, rawSha256=info["csvSha256"], profiles=profiles)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, nargs="?", default=GRID / "margins")
    parser.add_argument("--write", action="store_true", help="write a new recap.json in the folder")
    args = parser.parse_args()
    summary = summarize(args.folder)
    file = args.folder / "recap.json"
    if args.write:
        with file.open("x", encoding="utf-8") as handle:
            handle.write(json.dumps(summary, indent=2)+"\n")
    assert summary == json.loads(file.read_text(encoding="utf-8"))
    for profile in summary["profiles"]:
        print(profile["cutoffMm"], "mm", *[f"{name}: {item['fixed']}/{item['rerun']}"
              for name, item in profile["controllers"].items()])


if __name__ == "__main__":
    main()
