"""Publish the FR3 stale-sensor comparison and an offline NumPy exercise."""

import json
from itertools import product

if __package__:
    from .fr3_wrist_kit import build_kit
    from .lab_archive import file_entry, package_files, sha
    from .step_bundle import rows, slim, FIELDS, SIGNALS, KEYS
else:
    from fr3_wrist_kit import build_kit
    from lab_archive import file_entry, package_files, sha
    from step_bundle import rows, slim, FIELDS, SIGNALS, KEYS

STUDY = "fr3-wrist-v1"
POLICIES = ("Dense", "DenseBurst", "Attention", "AttentionBurst")
SEEDS = (1731, 17, 37)
CASES = {"full": (25, 0), "tail": (20, 5), "middle": (8, 7), "long": (17, 8)}
EXTRA = {f"end{ms}": f"duration/{ms}ms" for ms in range(10, 121, 10) if ms not in (50, 80)}
RESTORED = {f"restore/{i}": f"restore/{i}" for i in range(20, 25)}
SIZE = 8


def require(condition, label):
    if not condition:
        raise ValueError("Unexpected wrist study data in " + label)


def slices(root, grid, report, blobs, example):
    """Place all 142 policy and signal pairs for eight fixtures in one response."""
    folder = root / "slices"
    folder.mkdir(exist_ok=True)
    configs = [*product(POLICIES, SEEDS), ("Ridge", None)]
    table = {s: iter(rows(blobs[EXTRA.get(s, s)+".csv"])) for s in (*CASES, *EXTRA, *RESTORED)}
    ridge = list(rows(blobs["ridge.csv"]))
    require(len(grid) == 1024 and len(ridge) == 4096, "fixtures")
    parts, hashes = [], []
    for i, fixture in enumerate(grid):
        require(i == int(fixture["index"]), "grid order")
        item = {}
        for j, s in enumerate(table):
            for name, seed in configs:
                if s in EXTRA and not name.endswith("Burst"):
                    continue
                if s in RESTORED and not name.startswith("Attention"):
                    continue
                key = name+"-"+str(seed) if seed else name
                row = next(table[s]) if seed else ridge[j*1024+i]
                require(row["controller"] == name and row["seed"] == (str(seed) if seed else "") and
                        slim(row, KEYS) == slim(fixture, KEYS), "paired inputs")
                if not seed:
                    require(int(row["index"]) == i and (int(row["start"]), int(row["length"])) == CASES[s] and
                            slim(row, ("shiftX", "shiftY")) == example[s][i], "example")
                require(row["seated"] in ("true", "false") and row["held"] in ("true", "false")
                        and (row["held"] == "false" or row["seated"] == "true"), "verdict")
                state = ("H" if row["held"] == "true" else "L" if row["seated"] == "true" else
                         "S" if float(row["depthMm"]) < 24 else "I")
                require(state == report["layers"][s][key]["codes"][i], "state")
                item[s+"/"+key] = slim(row, FIELDS+SIGNALS)
        parts.append(item)
        if len(parts) == SIZE:
            data = json.dumps(parts, separators=(",", ":"), allow_nan=False).encode()
            (folder / f"{len(hashes)}.json").write_bytes(data)
            hashes.append(sha(data))
            parts = []
    for reader in table.values():
        require(next(reader, None) is None, "row count")
    return {"size": SIZE, "columns": FIELDS+SIGNALS, "sha256": hashes}


def build_wrist_bundle(output):
    lab = output / "lab"
    root = lab / "wrist"
    folder = root / "data"
    payloads, items = {}, []

    def append(name, group, expected=None, **extra):
        data = (folder/name).read_bytes()
        entry = file_entry(name, data, group=group, **extra)
        require(not expected or expected == entry["sha256"], name)
        payloads[name] = data
        items.append(entry)
        return data

    report = json.loads(append("report.json", "Checks"))
    sources = report["sources"]
    models = json.loads(append("models.json", "Checks", report["modelsSha256"]))
    torch = json.loads(append("torch.json", "Checks"))
    attention = json.loads(append("pooling.json", "Checks", sources["pooling.json"]))
    example = json.loads(append("ridge.json", "Checks", sources["ridge.json"]))
    for obj in [report, models, torch, attention]:
        require(obj["study"] == STUDY, "study ID")
    model_hash = sha((output / "robots/assets/fr3-probe.mjb").read_bytes())
    require(models["modelSha256"] == report["modelSha256"] == model_hash, "robot")
    require(attention["modelsSha256"] == torch["modelsSha256"] == report["modelsSha256"], "weights")
    require(attention["sha256"] == torch["poolingSha256"] == sources["pooling.bin"], "observations")
    require(torch["runs"] == report["runs"] == 49152 and torch["histories"] == 24576
            and report["ridgeRuns"] == 4096 and report["fixtures"] == 1024, "total")
    require(0 <= torch["commandMm"]["maxAbs"] < .0001 and 0 <= torch["pooling"]["maxAbs"] < .0001,
            "inference check")
    require(len(append("pooling.bin", "Observations", attention["sha256"])) == 24576*25*4, "pooling")
    for s in CASES:
        require(torch["groups"][s]["sha256"] == sources[s+".csv"], s)
        append(s+".csv", "Evaluation", sources[s+".csv"])
    append("ridge.csv", "Evaluation", sources["ridge.csv"])
    more = json.loads(append("duration.json", "Checks"))
    checks = json.loads(append("duration-checks.json", "Checks"))
    require(more["mainSha256"] == sha(payloads["report.json"]) and
            more["modelsSha256"] == checks["modelsSha256"] == report["modelsSha256"] and
            checks["evaluationSha256"] == attention["evaluationSha256"] and
            more["study"] == checks["study"] == STUDY and more["modelSha256"] == model_hash and
            more["runs"] == checks["runs"] == 61440 and 0 <= checks["commandMm"]["maxAbs"] < .0001,
            "extra durations")
    for key, path in EXTRA.items():
        expected = checks["groups"][path]["sha256"]
        require(expected == more["sources"][path+".csv"], key)
        append(path+".csv", "Evaluation", expected)
    report["layers"].update(more["layers"])
    restored = json.loads(append("restore.json", "Checks"))
    restore_checks = json.loads(append("restore-checks.json", "Checks"))
    require(restored["mainSha256"] == sha(payloads["report.json"]) and
            restored["modelsSha256"] == restore_checks["modelsSha256"] == report["modelsSha256"] and
            restore_checks["evaluationSha256"] == attention["evaluationSha256"] and
            restored["study"] == restore_checks["study"] == STUDY and restored["modelSha256"] == model_hash and
            restored["runs"] == restore_checks["runs"] == 30720 and 0 <= restore_checks["commandMm"]["maxAbs"] < .0001,
            "one-reading interventions")
    for path in RESTORED:
        expected = restore_checks["groups"][path]["sha256"]
        require(expected == restored["sources"][path+".csv"], path)
        append(path+".csv", "Evaluation", expected)
        report["layers"][path] = restored["layers"][path.split("/")[1]]
    for key in POLICIES:
        entries = models["models"][key]
        require([item["seed"] for item in entries] == list(SEEDS), "model order")
        for item in entries:
            name = f'{key.lower()}-{item["seed"]}.bin'
            require(item["file"] == name, "model path")
            append(name, "Weights", item["sha256"], controller=key, seed=item["seed"])
    require(len(items) == 42 and sum(item.get("rows", 0) for item in items) == 145408, "archive")
    for name, expected in models["inputs"].items():
        require(sha((lab / "transfer/data" / name).read_bytes()) == expected, "training source")
    base = lab / "step/data"
    require(sha((base / "evaluation.bin").read_bytes()) == attention["evaluationSha256"], "windows")
    kit = build_kit(lab, folder)
    require(kit["inputs.f32"] == example["inputs"] == report["inputs"], "kit")
    grid = list(rows((base/"grid.csv").read_bytes()))
    spec = slices(root, grid, report, payloads, example["commands"])
    meta = {"version": 1, "study": STUDY, "modelSha256": model_hash, "engine": "MuJoCo WASM 4.1.0",
            "stepMicroseconds": [250], "controlPeriodSeconds": .002, "samplePeriodSeconds": .01,
            "fixtures": 1024, "runs": 145408, "learnedRuns": 49152, "sharedBaselineRuns": 6144,
            "restoredRuns": 30720, "restoredIndices": [20, 21, 22, 23, 24],
            "durationRuns": 61440, "scenarios": CASES, "extraDurations": EXTRA,
            "kit": kit, "files": items, "slices": spec}
    package_files(folder, "fr3-wrist", "fr3-wrist", payloads, meta)
