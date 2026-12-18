"""Recount Go2 benchmark tables and ranks using only the Python standard library."""
import argparse
import csv
import hashlib
import io
import json
from collections import Counter
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
SIZES = (1, 10, 50)
POSES = [(h, r) for h in range(36, 81, 4) for r in range(-32, 33)]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def summarize(raw):
    rows = list(csv.DictReader(io.StringIO(raw.decode())))
    require([(int(r["baseCm"]), int(r["rollDeg"])) for r in rows] == POSES, "Wrong grid")
    times = []
    failures = Counter()
    for r in rows:
        if r["failure"]:
            require(not r["stableMs"], "Failed pose with a score")
            failures[r["failure"]] += 1
        else:
            t = int(r["stableMs"])
            require(0 <= t <= 2600 and t % 2 == 0, "Invalid stabilization time")
            times.append(t)
    times.sort()
    stats = dict(runs=len(rows), passes=len(times), contact=failures["Non-foot floor contact"],
                 unstable=failures["No stable finish"])
    require(stats["passes"] + stats["contact"] + stats["unstable"] == 780, "Unknown failure")
    for p in (50, 90, 95):
        stats[f"p{p}Ms"] = times[(p * len(times) + 99) // 100 - 1] if times else None
    return stats


def check_board(board, read, n, duplicate=False):
    ranked = board["results"]
    ids = {"reference", "damped"} | {f"entry-{i}" for i in range(1, n + 2 + duplicate)}
    require(len(ranked) == len(ids) and {r["id"] for r in ranked} == ids, "Unexpected roster")
    require(board["example"]["id"] == "example", "Missing tutorial")
    for r in ranked + [board["example"]]:
        raw = read("tables/" + r["sha256"] + ".csv")
        require(digest(raw) == r["sha256"], "Table hash mismatch")
        require(all(r[k] == v for k, v in summarize(raw).items()), "Incorrect score " + r["id"])
        if r["id"].startswith("entry-"):
            i = int(r["id"][6:])
            kp = 30 + i / 4 + .125 if i <= n else 41.0625
            require(r["entry"]["kp"] == [kp, 34, 34], "Unexpected gain")
    order = sorted(ranked, key=lambda r: (-r["passes"], r["p90Ms"] or 0, r["id"]))
    require(order == ranked, "Board order changed")
    previous, place = None, None
    for i, r in enumerate(ranked, 1):
        score = (r["passes"], r["p90Ms"])
        if previous != score:
            place = i if r["passes"] else None
        require(r["rank"] == place, "Rank mismatch")
        previous = score
    return {r["id"]: r for r in ranked}


def check(read, n):
    report = json.loads(read(f"{n}/report.json"))
    require(report["n"] == n, "Wrong study size")
    runs = {r["mode"]: r for r in report["runs"]}
    for mode, expected in [("initial", n+3), ("incremental", 1), ("clean", n+4),
                           ("repaired", 1), ("duplicate", 0)]:
        run = runs[mode]
        computed = [e["id"] for e in run["events"] if e["action"] == "compute"]
        require(len(computed) + run.get("freshEvaluations", 0) == expected, mode)
        if expected == 1:
            require(computed == [f"entry-{n+1}"], "Wrong entry recomputed")
    raw = read(f"{n}/board.json")
    board = json.loads(raw)
    require(board["fingerprint"] == report["fingerprint"], "Environment mismatch")
    manifest = [line.split("  ") for line in report["hashes"].splitlines()]
    hashes = {r["file"]: r["sha256"] for r in board["results"] + [board["example"]]}
    hashes["board.json"] = digest(raw)
    require(len(manifest) == len(hashes) and {f: h for h, f in manifest} == hashes, "Manifest mismatch")
    scores = check_board(board, read, n)
    twins = check_board(json.loads(read(f"{n}/duplicate.json")), read, n, True)
    new = scores[f"entry-{n+1}"]
    for i in (n+1, n+2):
        twin = twins[f"entry-{i}"]
        require(twin["sha256"] == new["sha256"] and twin["rank"] == new["rank"], "Duplicate differs")
    print(f"{n} -> {n+1}: {(n+4)*780:,} rows, new entry rank {new['rank']}, "
          f"incremental {runs['incremental']['seconds']} s, clean {runs['clean']['seconds']} s")


def collect(folder, n):
    records = {f"{n}/report.json": (folder / "report.json").read_bytes()}
    for mode, name in [("incremental", "board"), ("duplicate", "duplicate")]:
        records[f"{n}/{name}.json"] = (folder / mode / "board.json").read_bytes()
    for f in (folder / "incremental").iterdir():
        data = f.read_bytes()
        for mode in ("clean", "repaired"):
            require((folder / mode / f.name).read_bytes() == data, f"{mode} mismatch {f.name}")
        if f.suffix == ".csv":
            records[f"tables/{digest(data)}.csv"] = data
    check(records.__getitem__, n)
    return records


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pack", nargs=3, type=Path, metavar=("ONE", "TEN", "FIFTY"))
    parser.add_argument("--archive", type=Path, default=ROOT / "runs.zip")
    args = parser.parse_args()
    if args.pack:
        files = {}
        for folder, n in zip(args.pack, SIZES):
            files.update(collect(folder, n))
        with ZipFile(args.archive, "x") as z:
            for name, data in sorted(files.items()):
                z.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
    else:
        with ZipFile(args.archive) as z:
            for n in SIZES:
                check(z.read, n)
    print(digest(args.archive.read_bytes()), args.archive.name)
