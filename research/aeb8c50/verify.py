"""Offline consistency checks for the 2026-12-15 validation snapshot. Python 3.9+."""
import argparse
import csv
import hashlib
import itertools
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EVIDENCE = ROOT / "evidence"
REVISION = "aeb8c50bc55bc0bd1af185a7aa64adbc94777af4"
LANGUAGES = ("en", "ko", "ja")
BROWSERS = ("chromium", "firefox", "webkit")


def require(condition, context):
    if not condition:
        raise ValueError(context)


def digest(path):
    with path.open("rb") as fp:
        h = hashlib.sha256()
        for chunk in iter(lambda: fp.read(1 << 20), b""):
            h.update(chunk)
        return h.hexdigest()


def load(name):
    return json.loads((EVIDENCE / name).read_text(encoding="utf-8"))


def rows(path):
    with path.open(encoding="utf-8", newline="") as fp:
        yield from csv.DictReader(fp)


def check_files():
    covered = set()
    for line in (ROOT / "SHA256SUMS").read_text(encoding="ascii").splitlines():
        expected, name = line.split("  ", 1)
        path = ROOT / name
        require(name not in covered and ROOT in path.resolve().parents and not path.is_symlink(),
                f"Unexpected file {name}")
        require(digest(path) == expected, f"Changed file {name}")
        covered.add(name)
    files = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*")
             if p.is_file() and "__pycache__" not in p.parts and p.name != ".DS_Store"}
    require(files == covered | {"SHA256SUMS"}, f"File list mismatch {files ^ (covered | {'SHA256SUMS'})}")
    return sorted(covered)


def extract(root):
    """Make the compact, derived records again from the published source tree."""
    paths = {}

    def source(name):
        path = root / name
        paths[name] = digest(path)
        return path

    go2 = {}
    order = [(h, roll) for h in range(36, 81, 4) for roll in range(-32, 33)]
    for gain, profile in (("34", "reference"), ("39", "example")):
        data = list(rows(source(f"web/public/robots/landing-grid/data/{profile}.csv")))
        require([(int(r["baseCm"]), int(r["rollDeg"])) for r in data] == order, "Go2 pose order")
        require(all(bool(r["stableMs"]) != bool(r["failure"]) for r in data), "Go2 failure")
        go2[gain] = [int(r["stableMs"]) if r["stableMs"] else None for r in data]

    courses = "reports/2026-12-02/evidence/courses"
    meta = json.loads(source(courses + ".json").read_text(encoding="utf-8"))
    g1 = {}
    for course, code in (("reference", "after"), ("slick", "shorter"), ("fast", "shorter")):
        entry = next(r for r in meta["profiles"] if r["code"] == code)
        event = next(r for r in entry["trials"] if r["id"] == course)
        exit_ms, fall_ms = [round(event[k] * 1000) for k in ("exit", "fallTime")]
        trace = [(int(r["ms"]), float(r["baseM"])) for r in rows(source(courses + ".csv"))
                 if r["profile"] == code and r["course"] == course]
        require(next(t for t, z in trace if z < .5) == fall_ms, f"G1 first crossing {course}")
        selected = [(t, z) for t, z in trace if exit_ms <= t <= fall_ms]
        require([t for t, _ in selected] == list(range(exit_ms, fall_ms + 1, 2)), "G1 clock")
        g1[course] = dict(profile=code, speedScale=entry["entry"]["slow"], exitMs=exit_ms,
                          fallMs=fall_ms, pelvisM=[z for _, z in selected])

    # At 2 ms the recorder sees one out of every eight solver steps.
    force = [(int(r["us"]), float(r["wallN"])) for r in rows(source("docs/fr3-recording/evidence/force.csv"))]
    require([t for t, _ in force] == list(range(0, 4_000_000, 250)), "FR3 clock")
    fr3 = []
    for i in range(8):
        peak_us, peak = max(force[i:-8:8], key=lambda pair: pair[1])
        last_us, last = force[i - 8]
        fr3.append(dict(phaseUs=250 * i, earlyPeakUs=peak_us, earlyPeakN=peak,
                        lastUs=last_us, lastN=last))
    return dict(revision=REVISION, sha256=paths, go2StableMs=go2, g1=g1, fr3=fr3)


def check_readings(data):
    require(data["revision"] == REVISION and len(data["sha256"]) == 5, "Source revision")
    for gain, expected in (("34", (413, 696, 752)), ("39", (405, 696, 754))):
        times = data["go2StableMs"][gain]
        require(len(times) == 780, "Go2 sample count")
        passed = [t for t in times if t is not None]
        require(all(0 <= t <= 2600 and t % 2 == 0 for t in passed), "Go2 time")
        counts = tuple(sum(t <= limit for t in passed) for limit in (500, 700, 2600))
        require(counts == expected, f"Go2 gain {gain}")
    for name, expected in (("reference", (4320, 4502, 3.77, -.13)),
                           ("slick", (4220, 4250, 1.25, -2.69)),
                           ("fast", (4120, 4314, 1.07, -2.84))):
        record = data["g1"][name]
        heights = record["pelvisM"]
        require(record["exitMs"] + 2 * (len(heights) - 1) == record["fallMs"], "Trace length")
        require(min(heights[:-1]) >= .50 > heights[-1], "Threshold")
        pair = [round(1000 * (z - .50), 2) for z in heights[-2:]]
        require((record["exitMs"], record["fallMs"], *pair) == expected, name)
    phases = data["fr3"]
    require([r["phaseUs"] for r in phases] == list(range(0, 2000, 250)), "FR3 phases")
    for r in phases:
        require(r["earlyPeakUs"] % 2000 == r["phaseUs"] and
                r["lastUs"] == 3_998_000 + r["phaseUs"], "FR3 timestamps")
    peaks = [max(r["earlyPeakN"], r["lastN"]) for r in phases]
    early = [r["earlyPeakN"] for r in phases]
    require([round(x, 3) for x in (peaks[0], peaks[1], max(peaks)-min(peaks),
                                    max(early)-min(early), phases[1]["lastN"]-phases[0]["lastN"])]
            == [167.450, 264.448, 96.998, .378, 116.921], "FR3 loads")


def check_views():
    views = list(rows(EVIDENCE / "views.csv"))
    manifest = load("view-summary.json")
    require(len(views) == 4176 + 288, "View count")
    for suite, count in (("matrix", 58), ("timeline", 4)):
        routes = {v["route"] for v in views if v["suite"] == suite}
        require(len(routes) == count, suite)
        expected = set(itertools.product(routes, ["320", "390", "768", "1440"], LANGUAGES, ["dark", "light"]))
        for engine in BROWSERS:
            summary = manifest[suite][engine]
            group = [v for v in views if v["browser"] == engine and v["suite"] == suite]
            cells = {(v["route"], v["width"], v["lang"], v["theme"]) for v in group}
            require(cells == expected and len(group) == len(expected) == summary["views"], engine)
            require(not summary["errors"] and summary["issues"] == summary["overflow"] == 0, engine)
            require(all(v["violations"] == v["overflow"] == "0" and int(v["passes"]) > 0 for v in group), engine)
    links = load("link-checks.json")
    require(set(links["browsers"]) == set(BROWSERS) and len(links["readme"]) == 20, "README links")
    for key, count in (("pdf", 144), ("pdfFollowUp", 6)):
        require(len({v["source"] for v in links[key] if v["ok"]}) == len(links[key]) == count, key)
    require({v["source"] for v in links["pdfFollowUp"]} <= {v["source"] for v in links["pdf"]}, "PDF subset")
    require({x["lang"] for x in links["readme"] if x["advanced"]} == set(LANGUAGES), "Timeline links")


def check_archives(downloads=None):
    records = load("datasets.json")
    reports = load("release-files.json")
    require(len(records) == len({r["name"] for r in records}) == 10, "Data archive count")
    require(sum(r["bytes"] for r in records) == 165830859, "Data archive bytes")
    counts = [n for r in records for n in r["csv_counts"].values()]
    require(len(counts) == 71 and sum(counts) == 547951, "CSV record counts")
    require(len(reports) == 15 and sum(r["size"] for r in reports) == 54227505, "Report assets")
    for tag, count in (("reports-2026-12", 7), ("reports-2026-12-02", 8)):
        require(len({r["name"] for r in reports if r["tag"] == tag}) == count, tag)
    if downloads:
        for item in records + reports:
            path = downloads / item.get("tag", "") / item["name"]
            require(digest(path) == item["sha256"], str(path))
        require(digest(downloads / "go2-workshop.zip") == load("classroom.json")["archive"]["sha256"],
                "Workshop download")


def check_tests():
    ci = load("ci.json")
    require(ci["revision"] == REVISION and load("publication.json")["commit"] == REVISION, "Tested revision")
    jobs = [j for run in ci["checks"] for j in run["jobs"]]
    require(len(jobs) == 5 and all(j["conclusion"] == "success" for j in jobs), "CI jobs")
    checks = load("confirmed-repo.json")
    require(checks["head"] == REVISION and len(checks["items"]) == 23 and
            all(r["commit"] for r in checks["items"]), "Published paths")
    require(len(load("reject-altered-copies.json")) == 20, "Altered copies")
    for name, markers in (("node", ["pass 202", "fail 0"]), ("python", ["Ran 15 tests", "OK"])):
        report = (EVIDENCE / f"tests-{name}.txt").read_text(encoding="utf-8")
        require(all(m in report for m in markers), name)
    drop = load("drop.json")[0]
    require(drop["passed"] and drop["timestep_s"] == .001 and drop["first_contact_time_s"] == .32
            and round(drop["final_center_z_m"], 6) == .099892, "Drop")
    notebooks = load("public-notebooks.json")
    require(len(notebooks) == 3 and all((b["cells"], b["code"], len(b["svg"])) == (33, 11, 5)
                                        for b in notebooks.values()), "Report notebooks")
    lab = load("classroom.json")
    require(lab["archive"]["changedSinceIssue02"] == ["SHA256SUMS", "serve.py"], "Classroom version")
    require(len(lab["python"]) == 3, "Classroom runtimes")
    for env in lab["python"].values():
        net = env["requests"]
        require((net["threads"], net["partialWasm"], net["complete"], net["stderrBytes"]) == (12, 6, 68, 0),
                "Local downloads")
        books = env["notebooks"]
        require({b["language"] for b in books} == set(LANGUAGES) and
                all((b["cells"], b["codeCells"], len(b["figures"])) == (20, 10, 2) for b in books), "Lessons")
        require(len({b["numeric"] for b in books}) == 1, "Lesson results")
    require([(s["gain"], s["passes"], s["p90Ms"], s["onTime"]) for s in lab["worksheets"]]
            == [(37, 754, 688, [413, 409]), (39, 754, 690, [413, 405])], "Worksheet replays")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--source", type=Path, help="Recompute the three examples from the aeb8c50 source tree")
    cli.add_argument("--downloads", type=Path, help="Also check saved release files and dataset archives")
    args = cli.parse_args()
    print(f"{len(check_files())} SHA-256 checks passed")
    data = load("readings.json")
    check_readings(data)
    if args.source:
        require(extract(args.source) == data, "Readings differ from the source tree")
        print("Source records match all three comparisons")
    check_views()
    check_archives(args.downloads)
    check_tests()
    print("OK  aeb8c50  Go2 / G1 / FR3 / drop / classroom / reports / browser matrices")
    print("Checked saved records. No simulations, browser sessions or network requests were started.")


if __name__ == "__main__":
    main()
