"""Recompute selected comparisons from a frozen public release. Python 3.9+."""
import csv
import gzip
import hashlib
import json
from collections import Counter, defaultdict
from fractions import Fraction
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
SITE_COUNT = 2588
LOADS = 48
WINDOWS = 21
SEED = 1731


def check(condition, description):
    if not condition:
        raise ValueError(description)


def rows(name):
    with (DATA / name).open(encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)


def verify_inputs():
    manifest = json.loads((ROOT / "sources.json").read_text(encoding="utf-8"))
    check(manifest["commit"] == "cded23cb43980ef4cd042c6f6eb9b8ddbfa2a54f", "release mismatch")
    files = manifest["files"]
    check(len(files) == 10, "file count")
    for name, meta in files.items():
        digest = hashlib.sha256((DATA / name).read_bytes()).hexdigest()
        check(digest == meta["sha256"], f"SHA-256 mismatch: {name}")
    return {"release": manifest["commit"][:7], "files": len(files),
            "csv_rows": sum(x.get("rows", 0) for x in files.values())}


def insertion(offset=3.2, method="Direct", time_ms=20):
    candidates = [r for r in rows("study.csv") if float(r["offset"]) == offset
                  and r["controller"] == method and int(r["timeMs"]) == time_ms]
    check(len(candidates) == 1, "unknown or duplicate insertion condition")
    r = candidates[0]
    return (r["state"], round(float(r["depthMm"]), 3), round(float(r["peakN"]), 3),
            round(float(r["peakTime"]) * 1000))


def fr3_table(name, seed=SEED):
    """Pair on all four inputs. CSV order and row number are irrelevant."""
    table = defaultdict(dict)
    for r in rows(name):
        if "seed" in r and r["seed"] != str(seed):
            continue
        key = tuple(r[k] for k in ("clearanceMm", "timeMs", "dxMm", "dyMm"))
        by_pose = table[r["controller"]]
        check(key not in by_pose, f"duplicate FR3 condition: {key}")
        check(r["held"] in ("true", "false"), "invalid held flag")
        by_pose[key] = r["held"] == "true"
    check(bool(table), "unknown seed or empty table")
    poses = next(iter(table.values())).keys()
    check(len(poses) == 1024 and all(m.keys() == poses for m in table.values()), name)
    return dict(table)


def paired(a, b):
    check(a.keys() == b.keys(), "unmatched FR3 inputs")
    return {"n": len(a), "A": sum(a.values()), "B": sum(b.values()),
            "gained": sum(b[k] and not a[k] for k in a),
            "lost": sum(a[k] and not b[k] for k in a)}


def wrist(seed=SEED, model="Attention"):
    return paired(fr3_table("tail.csv", seed)[model], fr3_table("23.csv", seed)[model])


def freeze(seed=SEED):
    clean, frozen = [fr3_table(n + ".csv", seed) for n in ("clean", "frozen")]
    return {k: paired(clean[k], frozen[k]) for k in sorted(frozen)}


def transfer():
    table = fr3_table("dt-250us.csv")
    return {k: paired(table[k], table[k + "Mix"]) for k in ("Wrench", "Joints", "Fusion")}


def go2():
    poses = defaultdict(dict)
    for r in rows("recovery.csv"):
        key = int(r["baseCm"]), int(r["rollDeg"])
        c = int(r["controller"])
        check(c not in poses[key], "duplicate Go2 controller")
        # A missing stabilization time is a failure. Never impute a zero.
        poses[key][c] = int(r["stableMs"]) if r["stableMs"] else None
    check(len(poses) == 780 and all(set(v) == {0, 1} for v in poses.values()), "Go2 pairs")
    return {k: (v[0], v[1]) for k, v in poses.items()}


def categories(poses):
    def outcome(a, b):
        if a is None:
            return "neither" if b is None else "onlyB"
        if b is None:
            return "onlyA"
        return "A_faster" if a < b else "B_faster" if b < a else "tie"
    c = Counter(outcome(*p) for p in poses.values())
    return {k: c[k] for k in ("A_faster", "B_faster", "tie", "onlyA", "onlyB", "neither")}


@lru_cache(maxsize=1)
def ankle():
    # The mask layout is [mode][placement][shared load][time]. Zero is a pass.
    with gzip.open(DATA / "windows.bin.gz", "rb") as f:
        mask = f.read()
    check(len(mask) == 7 * SITE_COUNT * LOADS * WINDOWS, "mask shape")
    sites = {}
    for r in rows("placements.csv"):
        if r["a"] == "6" and r["b"] == "5":
            s = int(r["site"])
            check(s not in sites, "duplicate site")
            sites[s] = r["terrain"]
    check(set(sites) == set(range(SITE_COUNT)) and len(set(sites.values())) == 7, "site labels")
    return mask, sites


@lru_cache(maxsize=21)
def splits(ms):
    check(isinstance(ms, int) and ms in range(560, 601, 2), "use 560, 562, ..., 600 ms")
    mask, sites = ankle()
    stride = SITE_COUNT * LOADS * WINDOWS
    # Each cell stores number of pairs, only A, only B and both.
    groups = {g: [[0] * 4 for _ in range(LOADS)] for g in sorted(set(sites.values()))}
    for site, terrain in sites.items():
        for draw, cell in enumerate(groups[terrain]):
            i = (site * LOADS + draw) * WINDOWS + (ms - 560) // 2
            a, b = mask[6 * stride + i] == 0, mask[5 * stride + i] == 0
            cell[0] += 1
            cell[1] += a and not b
            cell[2] += b and not a
            cell[3] += a and b
    return groups


def counts(ms, omit=None):
    if omit is not None:
        check(isinstance(omit, int) and omit in range(LOADS), "load index must be 0 to 47")
    # A load is shared across all placements. Remove it everywhere at once.
    return {k: [sum(col) for col in zip(*(c for d, c in enumerate(group) if d != omit))]
            for k, group in splits(ms).items()}


def g1(ms=600, omit=None):
    by_terrain = counts(ms, omit)
    n, a, b, both = map(sum, zip(*by_terrain.values()))
    equal = sum(Fraction(y - x, t) for t, x, y, _ in by_terrain.values()) / len(by_terrain)
    return {"n": n, "onlyA": a, "onlyB": b, "both": both, "neither": n - a - b - both,
            "per_pose_pp": float(100 * Fraction(b - a, n)), "per_terrain_pp": float(100 * equal)}


def flips(ms=600):
    reference = g1(ms)
    perturbations = [g1(ms, i) for i in range(LOADS)]
    return {k: [i for i, v in enumerate(perturbations) if v[k] * reference[k] < 0]
            for k in ("per_pose_pp", "per_terrain_pp")}


def audit_windows():
    checked = 0
    for r in rows("horizons.csv"):
        if (r["a"], r["b"], r["rule"]) != ("6", "5", "time"):
            continue
        ms, g = int(r["value"]), r["terrain"]
        by_group = counts(ms)
        n, a, b, both = map(sum, zip(*by_group.values())) if g == "all" else by_group[g]
        observed = (n, a, b, both, n - a - b - both, a + b)
        expected = tuple(int(r[k]) for k in ("trials", "onlyA", "onlyB", "both", "neither", "changed"))
        check(observed == expected, f"G1 mismatch: {ms} ms, {g}")
        checked += 1
    check(checked == 21 * 8, "missing published summaries")
    return checked


def main():
    report = verify_inputs()
    report["fr3"] = [insertion(3.2), insertion(3.3), insertion(3.2, "Search")]
    check(report["fr3"] == [("Outside tolerance", 24.796, 146.491, 2416),
                            ("Blocked", 0.544, 160.099, 4000),
                            ("Seated", 25.979, 66.990, 1866)], "insertion examples")
    report["wrist"] = wrist()
    check(report["wrist"] == dict(n=1024, A=178, B=336, gained=168, lost=10), "restoration")
    report["freeze"], report["transfer"] = freeze(), transfer()
    for name, expected in [("freeze", {"Regressor": (638, 248), "Flow1": (433, 95),
                                      "Flow16": (547, 101), "Mean": (514, 82), "Aligned": (355, 96)}),
                           ("transfer", {"Wrench": (58, 592), "Joints": (24, 245), "Fusion": (6, 512)})]:
        check({k: (v["A"], v["B"]) for k, v in report[name].items()} == expected, name)
    poses = go2()
    report["go2"] = categories(poses)
    check(list(report["go2"].values()) == [114, 628, 4, 6, 0, 28], "recovery")
    check([poses[k] for k in [(40, 8), (40, 28), (48, 31)]] ==
          [(330, 310), (610, 648), (1374, None)], "recovery examples")
    report["g1_checked_summaries"] = audit_windows()
    report["g1"] = [g1(598), g1(), g1(600, 45)]
    report["g1_flips"] = flips()
    check(report["g1_flips"] == {"per_pose_pp": [], "per_terrain_pp": [45]}, "load sensitivity")
    separate = [t for t in range(560, 601, 2) if g1(t)["per_pose_pp"] * g1(t)["per_terrain_pp"] < 0]
    check(len(separate) == 10, "weighting sensitivity")
    report["opposing_rank_ms"] = separate
    print(json.dumps(report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
