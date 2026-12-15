"""Independently reconstruct the published phase spreads without a simulator."""
import csv
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / "web/public/lab/shapes/data"
EXAMPLE = "primary-square-400--3200-0-17-straight-both"


def read(path):
    with path.open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))


def check(ok, label):
    if not ok:
        raise ValueError(label)


def load():
    trials = [r for r in read(DATA / "runs.csv") if r["block"] == "primary" and r["freezeMs"] == "0"]
    dense = {r["id"]: r for r in read(DATA / "sampling.csv")}
    rows = read(HERE / "evidence/phases.csv")
    trace = read(HERE / "evidence/force.csv")
    check(len(trials) == 648 and len(rows) == 5184 and len(dense) == 5616, "Incomplete table")
    check([int(r["us"]) for r in trace] == list(range(0, 4000000, 250)), "Bad clock")
    values = [float(r["wallN"]) for r in trace]
    clocks = {}
    for i, trial in enumerate(trials):
        key = trial["id"]
        check(key not in clocks, key)
        readings, shortened = [], []
        for j in range(8):
            r = rows[i * 8 + j]
            check(r["id"] == key and int(r["phaseUs"]) == j * 250, key)
            early = float(r["earlyPeakN"])
            t = int(r["earlyPeakUs"]) if early else None
            end = float(r["lastN"])
            if key == EXAMPLE:
                first = values[j:-8:8]
                check(early == max(first) and end == values[-8 + j], j)
                check(t == 250 * j + 2000 * first.index(early), j)
            shortened.append(early)
            readings.append((early, t) if early >= end else (end, 3998000 + j * 250))
        highest = min(readings, key=lambda z: (-z[0], z[1] or 0))
        for item, (v, t), label, force, scale in [
                (trial, readings[0], "peakContactMs", "peakContactN", 1000),
                (dense[key], highest, "peakUs", "wallPeakN", 1)]:
            check((scale * int(item[label]) if item[label] else None) == t, key)
            check(abs(v - float(item[force])) <= 1e-7, key)
        clocks[key] = ([v for v, t in readings], shortened)
    return clocks


def stats(clocks, period, trim=False):
    # A 1 ms reading with a 250 µs phase combines two of the original
    # offsets, 250 and 1250 µs. The maximum is the larger of those peaks.
    stride = period // 250
    spreads = []
    for both in clocks.values():
        peaks = both[int(trim)]
        offsets = [max(peaks[j::stride]) for j in range(stride)]
        spreads.append(max(offsets) - min(offsets))
    p95 = sorted(spreads)[math.ceil(.95 * len(spreads)) - 1]
    return (sum(x > 1 for x in spreads), sum(x > 10 for x in spreads), round(p95, 3), round(max(spreads), 3))


if __name__ == "__main__":
    data = load()
    print("End (µs)    Period (µs)    >1 N    >10 N    P95 (N)    Max (N)")
    for cut, expected in enumerate([
        [(81, 9, 3.336, 96.998), (46, 3, 1.571, 47.824), (20, 2, .507, 47.147)],
        [(80, 8, 3.127, 80.967), (45, 3, 1.571, 47.824), (19, 2, .507, 47.147)],
    ]):
        for step, target in zip((2000, 1000, 500), expected):
            result = stats(data, step, cut)
            check(result == target, (cut, step, result))
            print(f"{4000000-2000*cut:8d} {step:13d} {result[0]:7d} {result[1]:8d} {result[2]:10.3f} {result[3]:10.3f}")
        check(stats(data, 250, cut) == (0, 0, 0, 0), "One offset at 250 µs")
