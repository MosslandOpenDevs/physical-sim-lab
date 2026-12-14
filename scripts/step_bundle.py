"""Publish the FR3 inference study and small, integrity-checked comparison slices."""

import csv
import io
import json
from itertools import product

if __package__:
    from .lab_archive import file_entry, package_files, sha
else:
    from lab_archive import file_entry, package_files, sha

MODES = ("Regressor", "Flow1", "Flow16", "Mean", "Aligned")
STUDY = "fr3-inference-v1"
CASES = ("clean", "frozen", "coarse")
KEYS = ["clearanceMm", "timeMs", "dxMm", "dyMm"]
FIELDS = ["shiftX", "shiftY", "depthMm", "marginMm", "seated", "held", "peakN", "impulseNs", "errorMm"]
SIGNALS = ["triggerTime", "peakTime", "tipX", "tipY"]
CHUNK = 8


def require(ok, name):
    if not ok:
        raise ValueError("Unexpected inference data in " + name)


def numeric(raw):
    if raw in ("true", "false"):
        return raw == "true"
    return float(raw) if raw else None


def rows(blob):
    return csv.DictReader(io.StringIO(blob.decode()))


def slim(row, fields):
    return [numeric(row[k]) for k in fields]


def make_chunks(root, payloads, report, audit):
    """Group eight adjacent grid cells so a full CSV is unnecessary for a single replay."""
    folder = root / "slices"
    folder.mkdir(exist_ok=True)
    grid = list(rows(payloads["grid.csv"]))
    require(len(grid) == 1024, "grid.csv")
    specs = [("Repeat", ""), *product(MODES, ("1731", "17", "37")), ("Oracle", "")]
    readers = {(s, source): iter(rows(payloads[source+s+".csv"])) for s in CASES for source in ("", "native/")}
    files, block = [], []
    native_totals = {}
    for i, fixture in enumerate(grid):
        require(int(fixture["index"]) == i, "grid order")
        item = {}
        for s in CASES:
            for mode, seed in specs:
                if s == "frozen" and not seed:
                    continue
                browser = next(readers[s, ""])
                native = next(readers[s, "native/"])
                title = mode+("-"+seed if seed else "")
                for row in [native, browser]:
                    require(row["controller"] == mode and row["seed"] == seed and
                            slim(row, KEYS) == slim(fixture, KEYS), "paired conditions")
                    require(row["seated"] in ("true", "false") and row["held"] in ("true", "false") and
                            (row["held"] == "false" or row["seated"] == "true"), "verdict")
                code = "H" if browser["held"] == "true" else "L" if browser["seated"] == "true" else (
                    "S" if float(browser["depthMm"]) < 24 else "I")
                require(code == report["layers"][s][title]["codes"][i], "map code")
                item[s+"/"+title] = [slim(browser, FIELDS+SIGNALS), slim(native, FIELDS)]
                counters = native_totals.setdefault((s, title), [0, 0, 0, 0])
                counters[0] += int(browser["held"] == "true")
                counters[1] += int(native["held"] == "true")
                counters[2] += int(browser["held"] != native["held"] and browser["held"] == "true")
                counters[3] += int(browser["held"] != native["held"] and native["held"] == "true")
        block.append(item)
        if len(block) == CHUNK:
            name = f"{i//CHUNK}.json"
            blob = json.dumps(block, separators=(",", ":"), allow_nan=False).encode()
            (folder/name).write_bytes(blob)
            files.append(sha(blob))
            block = []
    for reader in readers.values():
        require(next(reader, None) is None, "row count")
    for (s, title), counts in native_totals.items():
        expected = audit["runs"][s]["tables"][title]
        require(counts == [expected[k] for k in ["wasmHeld", "nativeHeld", "wasmOnly", "nativeOnly"]], title)
    return {"size": CHUNK, "browser": FIELDS+SIGNALS, "native": FIELDS, "sha256": files}


def build_step_bundle(output):
    root = output / "lab/step"
    data = root / "data"
    payloads, items = {}, []

    def append(name, group, expected=None):
        blob = (data/name).read_bytes()
        entry = file_entry(name, blob, group=group)
        require(expected is None or expected == entry["sha256"], name)
        payloads[name] = blob
        items.append(entry)
        return blob

    report = json.loads(append("report.json", "Checks"))
    models = json.loads(append("models.json", "Checks", report["modelsSha256"]))
    audit = json.loads(append("native/checks.json", "Checks"))
    cross = json.loads(append("native/cross.json", "Checks"))
    require(cross["nativeChecksSha256"] == sha(payloads["native/checks.json"]), "command exchange")
    scores = json.loads(append("hold.json", "Checks"))
    minimum = append("hold.bin", "Checks", scores["sha256"])
    require(len(minimum) == 50176*32 and scores["samples"] == 101, "thresholds")
    evaluation = json.loads(append("evaluation.json", "Checks", report["evaluationSha256"]))
    model_hash = sha((output/"robots/assets/fr3-probe.mjb").read_bytes())
    for item in [report, models, audit, evaluation, cross, scores]:
        require(item["study"] == STUDY and item["modelSha256"] == model_hash, "model or study")
    require(audit["weightsManifestSha256"] == report["modelsSha256"], "weights")
    for key in CASES:
        native = audit["runs"][key]
        minima = scores["scenarios"][key]
        require(minima["wasmSha256"] == native["wasmSha256"] and minima["nativeSha256"] == native["sha256"],
                "minimum depth and gap")
        require(report["files"][key+".csv"] == native["wasmSha256"], key+" pair checks")
        append(key+".csv", "Evaluation", native["wasmSha256"])
        append("native/"+key+".csv", "Native", native["sha256"])
    for name in ("grid.csv", "evaluation.bin"):
        append(name, "Observations", evaluation["files"][name])
    require(len(payloads["evaluation.bin"]) == 2*1024*25*6*4, "wrist windows")
    for name, digest in models["inputs"].items():
        require(sha((output/"lab/transfer/data"/name).read_bytes()) == digest, "training set")
    for mode in ("Regressor", "Flow", "Mean", "Aligned"):
        entries = models["models"][mode]
        require([m["seed"] for m in entries] == [1731, 17, 37], "training seeds")
        for weight in entries:
            append(weight["file"], "Weights", weight["sha256"])
    require(len(items) == 27 and sum(v.get("rows", 0) for v in items) == 101376, "archive size")
    slices = make_chunks(root, payloads, report, audit)
    meta = {"version": 1, "study": STUDY, "modelSha256": model_hash, "engine": evaluation["engine"],
            "steps": [1, 16], "stepMicroseconds": [250, 2000], "controlPeriodSeconds": .002,
            "fixtures": 1024, "runs": 50176, "nativeRuns": 50176, "wristWindows": 2048,
            "files": items, "slices": slices}
    package_files(data, "fr3-step", "fr3-step", payloads, meta)
