"""Check the extracted Go2 classroom kit with the Python standard library."""
import csv
import hashlib
import io
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
GRID = "robots/landing-grid/"
FROZEN = "9522115930acf3378c122b8798bfbaac58f65deb8013783a7e38f5dde97196b6"


def require(condition, what):
    if not condition:
        raise ValueError("Mismatch in " + what)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def checked_files():
    """Read only the class assets listed in the kit. Leave student work alone."""
    files = {}
    for line in (ROOT / "SHA256SUMS").read_text(encoding="utf-8").splitlines():
        digest, name = line.split("  ")
        path = ROOT / name
        require(re.fullmatch(r"[0-9a-f]{64}", digest) and re.fullmatch(r"[\w./-]+", name)
                and not path.is_symlink() and ROOT in path.resolve().parents
                and path.relative_to(ROOT).as_posix() == name and ".." not in path.parts
                and name not in files, "manifest paths")
        data = path.read_bytes()
        require(sha(data) == digest, name)
        files[name] = data
    for name in ("classroom/index.html", "classroom/main.js", "vendor/mujoco.wasm",
                 "classroom/go2.ipynb", "classroom/go2.ko.ipynb", "classroom/go2.ja.ipynb",
                 "classroom/guide.html", "classroom/guide.ko.html", "classroom/guide.ja.html",
                 "robots/assets/go2-LICENSE.txt", "verify-worksheet.js", "check.py", "serve.py"):
        require(name in files, name)
    return files


def study(files):
    """Recalculate all decisions without importing the browser's scoring code."""
    metadata = files[GRID + "study/frozen.json"]
    require(sha(metadata) == FROZEN, "experiment header")
    reference = json.loads(metadata)
    require(sha(files["robots/assets/go2.mjb"]) == reference["rules"]["modelSha256"], "Go2")
    expected = [(h, r) for h in range(36, 81, 4) for r in range(-32, 33)]
    tables = {}
    for item in reference["profiles"]:
        raw = files[GRID + item["file"]]
        require(sha(raw) == item["sha256"], item["id"])
        rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8"))))
        require([(int(r["baseCm"]), int(r["rollDeg"])) for r in rows] == expected, "pose order")
        for row in rows:
            reported = row["stableMs"]
            require(bool(reported) != bool(row["failure"]), "outcome")
            require(reported == ("" if row["nonFootMs"] else row["finalStableMs"]), "contact veto")
            if reported:
                require(int(reported) in range(0, 2601, 2), "onset")
        tables[item["id"]] = rows
    a, b, c = (tables[key] for key in ("reference", "damped", "example"))

    def time(row):
        return int(row["stableMs"] or 3002)

    def p90(times):
        return sorted(times)[math.ceil(len(times)*.9)-1]

    def stats(rows):
        times = [time(r) for r in rows if r["stableMs"]]
        return len(times), p90(times), sum(t <= 500 for t in times)

    values = [stats(rows) for rows in (a, b, c)]
    require(values == [(752, 680, 413), (746, 668, 450), (754, 690, 405)], "aggregate scores")
    pair = [(time(x), time(y)) for x, y in zip(a, c) if x["stableMs"] and y["stableMs"]]
    require((len(pair), *[p90(times) for times in zip(*pair)]) == (752, 680, 690), "paired P90")
    require([sum(time(r) <= 700 for r in rows) for rows in (a, c)] == [696, 696], "tie")
    require([int(t[expected.index((40, 8))]["firstFootMs"]) for t in (a, b)] == [138, 138], "touch")
    require([time(t[expected.index((40, 8))]) for t in (a, b, c)] == [330, 310, 330], "8 degrees")
    require([time(t[expected.index((40, 28))]) for t in (a, c)] == [610, 618], "28 degrees")
    changes = [i for i, (x, y) in enumerate(zip(a, c)) if bool(x["stableMs"]) != bool(y["stableMs"])]
    require(changes == [66, 128] and all(c[i]["stableMs"] for i in changes), "reversals")
    require(expected[128] == (40, 31) and int(a[128]["nonFootMs"]) == 1742
            and a[128]["firstBody"] == "RR_thigh" and a[128]["firstGapMm"] == "0.99366101"
            and time(c[128]) == 1786, "data row 129")
    delta = [0]*1301
    for sign, rows in ((-1, a), (1, c)):
        for r in rows:
            if r["stableMs"]:
                delta[time(r)//2] += sign
    for i in range(1, len(delta)):
        delta[i] += delta[i-1]
    require([min(delta), delta.index(min(delta))*2, max(delta), delta.index(max(delta))*2]
            == [-16, 686, 4, 672], "first extremes")
    proof = json.loads(files["classroom/example.json"])
    require(proof["results"].encode() == files[GRID+"data/example.csv"], "example table")
    require(proof["scores"]["valid"] == [413, 405] and proof["scores"]["leaders"] ==
            {"coverage": "C", "byTime": "A", "shared": "A"}, "example decisions")
    return values


if __name__ == "__main__":
    files = checked_files()
    values = study(files)
    print("OK", len(files), "file digests, 2,340 rows and 1,301 deadlines")
    for name, (passes, percentile, count) in zip("ABC", values):
        print(name, passes, "/ 780   P90", percentile, "ms   by 500 ms", count)
