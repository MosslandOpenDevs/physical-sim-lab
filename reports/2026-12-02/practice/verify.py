"""Recalculate issue 02 from the enclosed measurements, Python 3.9+.

    python3 verify.py                 # verify bytes, results and examples
    python3 verify.py --json          # same checks, machine-readable results

Neither command needs third-party packages or network access.
"""
import argparse
import csv
import hashlib
import json
import math
from bisect import bisect_right
from collections import Counter, defaultdict
from itertools import product
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROFILES = ("A", "B", "C")
POSES = list(product(range(36, 81, 4), range(-32, 33)))
MARGINS = {"reference": 1, "margin0995": .995, "margin099": .99,
           "margin095": .95, "margin050": .5, "noBodyMargin": 0}
FAMILIES = ("square", "diamond", "skew")
SEEDS = (1731, 17, 37)
DEMOS = ("straight", "probe")
SIGNALS = ("joints", "both")
BLOCKS = ("primary", "medium", "coarse", "axial")
EXAMPLE = "primary-square-400--3200-0-17-straight-both"


def require(ok, label):
    if not ok:
        raise ValueError("Check failed: " + str(label))


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def integer(v):
    return int(v) if v else None


def percentile(values, p=95):
    return sorted(values)[math.ceil(p * len(values) / 100) - 1]


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def unique(rows, key):
    result = {key(row): row for row in rows}
    require(len(result) == len(rows), "duplicate keys")
    return result


class Study:
    """Reads an unpacked issue. CSV row numbers start at 1, after the header."""

    def __init__(self, root=HERE):
        self.root = Path(root)
        self.manifest = read_json(self.root / "sources.json")
        self.files = {}
        self.tables = {}
        self.records = {}
        for info in self.manifest["inputs"]:
            name = info["name"]
            path = self.root / "data" / name
            require(Path(name).name == name and name not in self.files, name)
            raw = path.read_bytes()
            require(len(raw) == info["bytes"] and digest(raw) == info["sha256"], name)
            self.files[name] = path

    def csv(self, stem):
        if stem not in self.tables:
            with self.files[stem + ".csv"].open(encoding="utf-8", newline="") as stream:
                self.tables[stem] = list(csv.DictReader(stream))
        return self.tables[stem]

    def json(self, stem):
        return read_json(self.files[stem + ".json"])

    def table(self, profile):
        if profile in self.records:
            return self.records[profile]
        rows = self.csv("go2-" + profile)
        table = unique(rows, lambda r: (int(r["baseCm"]), int(r["rollDeg"])))
        require(list(table) == POSES, profile)
        for r in rows:
            stable = integer(r["finalStableMs"])
            if stable is not None:
                require(0 <= stable <= 2600 and stable % 2 == 0, r)
            passed = stable if not r["nonFootMs"] else None
            require(integer(r["stableMs"]) == passed and bool(r["failure"]) == (passed is None), r)
        self.records[profile] = table
        return table

    def scores(self):
        frozen = self.json("grid")
        require(len(frozen["profiles"]) == 3 and frozen["rules"]["holdMs"] == 400, "Go2 rules")
        result, when = {}, {}
        for code, profile in zip(PROFILES, frozen["profiles"]):
            require(digest(self.files["go2-" + code + ".csv"].read_bytes()) == profile["sha256"], code)
            rows = self.table(code).values()
            passed = sorted(int(r["stableMs"]) for r in rows if r["stableMs"])
            when[code] = passed
            result[code] = {"passes": len(passed), "p90Ms": percentile(passed, 90),
                                "by500": bisect_right(passed, 500), "by700": bisect_right(passed, 700)}
        counts = Counter()
        for pose in POSES:
            a, c = [integer(self.table(p)[pose]["stableMs"]) for p in "AC"]
            if a is None or c is None:
                counts["bothFail" if a == c else "onlyA" if c is None else "onlyC"] += 1
            else:
                counts["same" if a == c else "fasterA" if a < c else "fasterC"] += 1
        diff = {ms: bisect_right(when["C"], ms) - bisect_right(when["A"], ms)
                for ms in range(0, 2601, 2)}
        result["paired"] = {k: counts[k] for k in ("fasterA", "fasterC", "same", "onlyA", "onlyC", "bothFail")}
        result["deadlines"] = {
            "n": len(diff), "min": min(diff.values()), "firstMinMs": min(diff, key=diff.get),
            "max": max(diff.values()), "firstMaxMs": max(diff, key=diff.get),
            "aLeads": sum(v < 0 for v in diff.values()), "cLeads": sum(v > 0 for v in diff.values()),
        }
        return result

    def by_time(self, ms, profile="A"):
        """Failures never meet a deadline. Times include equality."""
        require(ms in range(0, 2601, 2), "use an even deadline between 0 and 2600 ms")
        return sum(1 for r in self.table(profile).values() if r["stableMs"] and int(r["stableMs"]) <= ms)

    def margins(self):
        rows = self.csv("native")
        result, changes = [], []
        def key(r):
            return r["id"], int(r["heightCm"]), int(r["rollDeg"]), r["mode"]

        raw = unique(rows, key)
        require(len(raw) == 14040, "native trials")
        for mode, threshold in MARGINS.items():
            for code in PROFILES:
                fixed = fresh = 0
                for (h, roll), row in self.table(code).items():
                    old = row["minContactGapMm"]
                    a = integer(row["finalStableMs"]) if not old or float(old) > threshold else None
                    b = integer(raw[code, h, roll, mode]["stableMs"])
                    fixed += a is not None
                    fresh += b is not None
                    if mode == "reference":
                        require(a == b == integer(row["stableMs"]), (code, h, roll))
                    if (a is None) != (b is None):
                        changes.append([code, h, roll, threshold, a, b])
                result.append([code, threshold, fixed, fresh])
        events = []
        for name, roll, mode in [("left", -31, "margin095"), ("right", 31, "margin099")]:
            trace = self.csv(name)
            require([int(r["ms"]) for r in trace] == list(range(0, 3001, 2)), name)
            s = self.table("A")[40, roll]
            r = raw["A", 40, roll, mode]
            t = next(int(f["ms"]) for f in trace if abs(float(f["originalGapMm"]) - float(f["rerunGapMm"])) > 1e-6)
            event = [roll, MARGINS[mode], int(s["nonFootMs"]), t, int(r["firstOtherMs"])]
            for prefix, start, closest in [("original", event[2], s["minContactGapMm"]),
                                           ("rerun", event[4], r["minOtherDistanceMm"])]:
                field = prefix + "MinContactMm"
                points = [(int(f["ms"]), float(f[field])) for f in trace if f[field]]
                low = min(x[1] for x in points)
                require(points[0][0] == start and abs(low - float(closest)) <= 1e-6, field)
                event.append(round(low, 8))
            events.append(event)
        return {"runs": len(raw), "totals": result, "changes": changes, "events": events}

    def traces(self):
        if "courses" in self.records:
            return self.records["courses"]
        recorded = defaultdict(list)
        for r in self.csv("courses"):
            recorded[r["profile"], r["course"]].append(
                (int(r["ms"]), float(r["travelM"]), float(r["baseM"])))
        require(len(recorded) == 12, "G1 traces")
        self.records["courses"] = recorded
        return recorded

    def courses(self):
        cfg = self.json("courses")
        result = []
        for profile in cfg["profiles"]:
            require(len(cfg["cases"]) == len(profile["trials"]) == 4, "courses")
            for course, sample in zip(cfg["cases"], profile["trials"]):
                key = (profile["code"], course["id"])
                values = self.traces()[key]
                require(all(t == i * 2 for i, (t, _, _) in enumerate(values)), key)
                fall = next((t for t, _, h in values if h < .50), None)
                require(values[-1][0] == (8000 if fall is None else fall), key)

                def first(metres, samples=values):
                    # Checkpoints only count while still upright.
                    return next((t for t, x, h in samples if t % 20 == 0 and h >= .50 and x >= metres), None)

                entry, exit_ms = first(1.5), first(course["end"])
                events = [entry, exit_ms, fall]
                require(events == [None if sample[k] is None else round(sample[k] * 1000)
                                   for k in ("enter", "exit", "fallTime")], key)
                status = "Fall" if fall is not None else "Timeout" if exit_ms is None else "Clear"
                require(status == sample["outcome"] and sample["id"] == key[1], key)
                gap = None if exit_ms is None or fall is None else fall - exit_ms
                result.append([*key, *events, gap, status])
        return result

    def design(self):
        examples = self.csv("teachers")
        groups = defaultdict(list)
        for i, r in enumerate(examples):
            require(int(r["index"]) == i and r["outcome"] == "held", "teacher")
            groups[r["mirrorGroup"], r["demo"]].append(r)
        for g in groups.values():
            require(len(g) == 2 and {a["mirrorSign"] for a in g} == {"-1", "1"}, "mirror group")
            require(all(float(g[0][k]) == -float(g[1][k]) for k in ("xMm", "yMm")), "reflection")
        fits = self.json("fits")["policies"]
        require(len(examples) == 6144 and len(fits) == 36, "FR3 coverage")
        for shape, seed in product(FAMILIES, SEEDS):
            train = set(FAMILIES) - {shape}
            same = set()
            for demo, sense in product(DEMOS, SIGNALS):
                policy = fits["-".join([shape, demo, sense, str(seed)])]
                require(set(policy["trainFamilies"]) == train and policy["reserved"] == shape, shape)
                require(policy["demo"] == demo and policy["signals"] == sense and policy["seed"] == seed, policy)
                n = sum(r["family"] in train and r["demo"] == demo for r in examples)
                require(n == policy["demonstrations"] == 2048 and policy["uniqueMirrorGroups"] == 1024, policy)
                same.add((policy["initialSha256"], policy["shuffleSha256"]))
            require(len(same) == 1, "shared initialization and shuffling")
        return {"teachers": len(examples), "models": len(fits), "perFit": 2048}

    def by_condition(self):
        cfg = self.json("shapes")
        if "conditions" in self.records:
            return self.records["conditions"]
        data = {}
        for number, r in enumerate(self.csv("runs"), 1):
            setup = cfg["blocks"][r["block"]]
            require(r["path"] == setup["path"] and int(r["integrationUs"]) == setup["integrationUs"], r["id"])
            require((r["outcome"] == "held") == (int(r["seatedSamples"]) == 101), r["id"])
            require(float(r["yMm"]) == 0, "y offset")
            key = (r["block"], int(r["freezeMs"]), r["family"], float(r["clearanceMm"]), float(r["xMm"]),
                   int(r["seed"]), r["demo"], r["signals"])
            require(key not in data, r["id"])
            data[key] = (number, r)
        require(len(data) == 5184, "learned rows")
        for key, (_, a) in data.items():
            if key[1] == 0 and key[-1] == "joints":
                _, b = data[(key[0], 50, *key[2:])]
                require(all(a[k] == b[k] for k in a if k not in {"id", "freezeMs"}), "masked negative control")
        self.records["conditions"] = data
        return data

    def pairs(self, block="primary", freeze=0, demo="probe", shape=None, seed=None):
        """Returns matched joint-only and wrist-augmented rows, never pooled across tasks."""
        configs = self.by_condition()
        xs = self.json("shapes")["lateralMm"]
        for family, s, clearance, dx in product(FAMILIES, SEEDS, (.4, .7), xs):
            if (shape and family != shape) or (seed and s != seed):
                continue
            key = (block, freeze, family, clearance, dx, s, demo)
            yield configs[key + ("joints",)], configs[key + ("both",)]

    def contrast(self, block="primary", freeze=0, shape=None, seed=None):
        result = {}
        for demo in DEMOS:
            rows = list(self.pairs(block, freeze, demo, shape, seed))
            require(len(rows) > 0, "filter")
            changes = Counter((a["outcome"] == "held", b["outcome"] == "held") for (_, a), (_, b) in rows)
            gained, lost, both = changes[False, True], changes[True, False], changes[True, True]
            result[demo] = {"joints": both + lost, "wrist": both + gained, "gained": gained, "lost": lost,
                                "both": both, "neither": changes[False, False], "net": gained - lost}
            result["pairs"] = len(rows)
        diff = result["probe"]["net"] - result["straight"]["net"]
        result.update(delta=diff, points=round(100 * diff / result["pairs"], 4))
        return result

    def trials(self):
        rows = self.csv("runs") + self.csv("references")
        merged = unique(self.csv("sampling"), lambda r: r["id"])
        require(len(rows) == len(merged) == len(unique(rows, lambda r: r["id"])) == 5616, "study totals")
        for r in rows:
            s = merged[r["id"]]
            require(bool(int(s["denseHeld"])) == (r["outcome"] == "held"), r["id"])
            require(float(s["wallPeakN"]) + 1e-7 >= float(r["peakContactN"]), r["id"])
        result = {}
        for demo, sense in product(DEMOS, SIGNALS):
            group = [r for r in rows if r["block"] == "primary" and r.get("freezeMs") == "0"
                     and r["demo"] == demo and r["signals"] == sense]
            require(len(group) == 162, "primary trials")
            result[demo + "-" + sense] = {
                "outcomes": dict(Counter(r["outcome"] for r in group)),
                "wall95": round(percentile([float(r["peakContactN"]) for r in group]), 3),
                "wrist95": round(percentile([float(r["peakWristN"]) for r in group]), 3)}
        result["references"] = {cond: sum(r["reference"] == cond and r["block"] == "primary"
                                          and r["outcome"] == "held" for r in self.csv("references"))
                                for cond in ["noShift", "knownOffset"]}
        return result

    def phase_table(self):
        """First 1,999 control bins and the separate final bin of each run."""
        if "clocks" in self.records:
            return self.records["clocks"]
        rows = [r for r in self.csv("runs") if r["block"] == "primary" and r["freezeMs"] == "0"]
        index = unique(rows, lambda r: r["id"])
        dense = unique(self.csv("sampling"), lambda r: r["id"])
        groups = defaultdict(list)
        for r in self.csv("phases"):
            phase = int(r["phaseUs"])
            t, v, last = integer(r["earlyPeakUs"]), float(r["earlyPeakN"]), float(r["lastN"])
            require(phase == 250 * len(groups[r["id"]]) and min(v, last) >= 0, r)
            require((t is None and v == 0) or (t is not None and t < 3998000 and t % 2000 == phase), r)
            groups[r["id"]].append((t, v, last))
        require(len(groups) == 648 and groups.keys() == index.keys(), "all 648 commands")
        for key, g in groups.items():
            require(len(g) == 8, key)
            peaks = clock(g, 2000)
            high = earliest(peaks)
            for (time, value), label, force, factor, item in [
                (peaks[0], "peakContactMs", "peakContactN", 1000, index[key]),
                (high, "peakUs", "wallPeakN", 1, dense[key]),
            ]:
                target = int(item[label]) * factor if item[label] else None
                require(time == target and abs(value - float(item[force])) < 1e-7, key)
        raw = self.csv("force")
        require([int(r["us"]) for r in raw] == list(range(0, 4000000, 250)), EXAMPLE)
        for cut, step in product((True, False), (2000, 1000, 500, 250)):
            n = step // 250
            for start, maximum in enumerate(clock(groups[EXAMPLE], step, cut)):
                subset = raw[start:(15992 if cut else 16000):n]
                peak = max(subset, key=lambda row: float(row["wallN"]))
                require((int(peak["us"]), float(peak["wallN"])) == maximum, "example clock")
        self.records["clocks"] = dict(groups)
        return self.records["clocks"]

    def sensitivity(self, step=2000, trim=False):
        spans, aligned = {}, []
        for key, readings in self.phase_table().items():
            values = [v for t, v in clock(readings, step, trim)]
            spans[key] = max(values) - min(values)
            aligned.append(max(values) - values[0])
        widest = max(spans, key=spans.get)
        return {"n": len(spans), "over1": sum(x > 1 for x in spans.values()),
                    "over10": sum(x > 10 for x in spans.values()),
                    "alignedOver1": sum(x > 1 for x in aligned),
                    "alignedOver10": sum(x > 10 for x in aligned),
                    "p95": round(percentile(list(spans.values())), 6),
                    "alignedP95": round(percentile(aligned), 6),
                    "alignedMax": round(max(aligned), 6),
                    "max": round(spans[widest], 6), "id": widest if spans[widest] else None,
                    "example": round(spans[EXAMPLE], 6)}

    def fixtures(self, columns=4, examples=False):
        require(columns in (2, 3, 4), "columns")
        keys = ("dxMm", "dyMm", "clearanceMm", "timeMs")

        def key(r, n=columns):
            return tuple(float(r[k]) for k in keys[:n])

        left, right = [unique(self.csv(name), key) for name in ("probe", "transfer")]
        require(len(left) == len(right) == 5184, "fixture tables")
        pairs = [(a, right[k]) for k, a in left.items() if k in right]
        if examples:
            return pairs
        return {"matches": len(pairs), "different": sum(key(a, 4) != key(b, 4) for a, b in pairs),
                    "crossSplit": sum(a["split"] != b["split"] for a, b in pairs),
                    "bothWindows": sum(a["windowIndex"] != "" and b["windowIndex"] != "" for a, b in pairs)}

    def results(self):
        return {
            "go2": self.scores(), "margins": self.margins(), "courses": self.courses(),
            "design": self.design(), "primary": self.trials(),
            "effects": {b + "-" + str(f): self.contrast(b, f) for b, f in product(BLOCKS, (0, 50))},
            "shapes": {s: self.contrast(shape=s) for s in FAMILIES},
            "seeds": {str(s): self.contrast(seed=s) for s in SEEDS},
            "clocks": {str(t) + ("-trim" if trim else ""): self.sensitivity(t, trim)
                       for t, trim in product((2000, 1000, 500, 250), (False, True))},
            "joins": {str(n): self.fixtures(n) for n in (2, 3, 4)},
        }


def earliest(peaks):
    # Each item is (time in microseconds, force in N). Null time denotes no force.
    return max(peaks, key=lambda z: (z[1], -(z[0] or 0)))


def clock(readings, step=2000, trim=False):
    """Interleave 2 ms subseries for faster logging. All intervals are half-open."""
    require(step in (2000, 1000, 500, 250) and len(readings) == 8, "recorder step")
    peaks = [(t, v) if trim or v >= last else (3998000 + 250 * j, last)
             for j, (t, v, last) in enumerate(readings)]
    stride = step // 250
    return [earliest(peaks[k::stride]) for k in range(stride)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    study = Study()
    actual = study.results()
    require(actual == read_json(HERE / "expected.json"), "report totals")
    if args.json:
        print(json.dumps(actual, ensure_ascii=False, indent=2))
        return
    print(f"OK {len(study.files)} digests. All recorded checks matched.")
    print("Go2 780 poses:", actual["go2"]["A"], actual["go2"]["C"])
    print("Margin disagreements:", actual["margins"]["changes"])
    print("G1 exit, fall, difference (ms):", actual["courses"][8][3:6])
    print("FR3 primary wrist comparison:", actual["effects"]["primary-0"])
    for key, value in actual["clocks"].items():
        print(key, "us | range >1 N:", value["over1"], "of", value["n"], "| largest (N):", value["max"])
    print("Fixture keys:", actual["joins"])


if __name__ == "__main__":
    main()
