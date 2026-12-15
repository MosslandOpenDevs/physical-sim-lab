"""Generate and check study metadata without changing any published ZIP.

Only the committed CSV payloads determine the example charts. Each sampled row
has a canonical byte representation for comparison with a web row reference.
"""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
from urllib.parse import urlencode
from zipfile import ZipFile

if __package__:
    from .verify_lab_downloads import STUDIES
else:
    from verify_lab_downloads import STUDIES

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SITE = "https://mosslandopendevs.github.io/physical-sim-lab/"
REPO = "https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/"
MENAGERIE = "https://github.com/google-deepmind/mujoco_menagerie/tree/526cc497b73413ecd990200b926be9357c6e6b26/"
UNITREE = "https://github.com/unitreerobotics/unitree_rl_gym/tree/276801e46c5d433564f24658bac64f254b7d2d4b"
STATS = {"insertion": (16605, 16419), "probe": (74544, 48552), "transfer": (56384, 32768),
         "balance": (20484, 4096), "step": (101376, 50176), "wrist": (145408, 145408),
         "foothold": (67513, 67513), "clocks": (31881, 31881), "landing": (16380, 16380),
         "shapes": (17376, 11232)}
MISSING = {
    "insertion": "A missing trigger has no measured correction.",
    "probe": "A missing trigger has no signal window. No overlap with the bore leaves the gap undefined.",
    "transfer": "The fit margin is undefined if the plug is outside the opening.",
    "balance": "No fall during the eight-second trial leaves fallTime empty.",
    "step": "A controller with no learned seed leaves seed empty. The gap may be undefined.",
    "wrist": "The ridge baseline has no training seed. A plug outside the opening can have no gap.",
    "foothold": "Baseline predictors may have no seed.",
    "clocks": "Check fields are counts or codes. A zero is a measured value.",
    "landing": "No contact means no listed gap. Failure means no recovery time.",
    "shapes": "A missing peak time indicates no positive wall load. A missing gap means no intersection with the bore at a required check.",
}
# For grouped results, name the source payloads and the code that defines the aggregation.
DERIVATIONS = {
    ("foothold", "support.csv"): (["flags.bin", "rigs.json", "layout.json"],
                                 "Classify 48 draws from the native flags at one placement, policy and step. Read the 46th sorted travel and force values from records/."),
    ("foothold", "estimates.csv"): (["flags.bin", "predictions.bin", "report.json", "layout.json", "rigs.json"],
                                   "Compare each site prediction with AnkleUpright support over the same 48 draws."),
    ("foothold", "registration.csv"): (["flags.bin", "registration.bin", "registration.json", "layout.json", "rigs.json"],
                                      "At each scan shift, score the predictions over all 2,588 placements. The site is the largest error."),
    ("shapes", "data/sampling.csv"): (["data/runs.csv", "data/references.csv", "data/sampling.json"],
                                      "Join one-to-one by id and check packet and integrationUs. Reintegrate the saved shifts at the original step."),
}
PAIRING = [
    {"fields": ["dxMm", "dyMm"], "pairs": 5156, "differentConditions": 236, "differentSplits": 17,
     "withBothWindows": 5049, "trainingPairs": 4591, "validationPairs": 548},
    {"fields": ["dxMm", "dyMm", "clearanceMm"], "pairs": 5086, "differentConditions": 166, "differentSplits": 0,
     "withBothWindows": 4981, "trainingPairs": 4583, "validationPairs": 503},
    {"fields": ["dxMm", "dyMm", "clearanceMm", "timeMs"], "pairs": 4920, "differentConditions": 0,
     "differentSplits": 0, "withBothWindows": 4821, "trainingPairs": 4550, "validationPairs": 370},
]
OVERLAP = {
    "insertion": [{"with": "insertion", "count": 300, "unit": "paired controller trials",
                   "definition": "The nominal and biased tables use the same time constant, offset and controller."}],
    "probe": [{"with": "transfer", "count": 4920, "unit": "matching fitting or validation fixtures",
               "definition": "Both XY offsets, clearance and contact time constant agree. The sensing protocols can differ."}],
    "transfer": [{"with": "probe", "count": 5156, "unit": "shared XY offsets",
                  "definition": "236 differ in physical settings and 17 have different split labels. Group by XY for unseen-location tests."}],
    "foothold": [{"with": "clocks", "count": 248448, "unit": "drops",
                  "definition": "Both AnkleUpright baselines also occur in the timing study."}],
    "clocks": [{"with": "foothold", "count": 248448, "unit": "drops",
                "definition": "AnkleUpright at matching 2/2 ms and 1/1 ms physics/control. 2,588 placements × 48 draws × 2."}],
    "landing": [{"with": "landing", "count": 2340, "unit": "matched launch and controller pairs",
                 "definition": "The 1 mm native model repeats the three frozen 780-pose browser grids."}],
    "shapes": [{"with": "shapes", "count": 5616, "unit": "additional measurements",
                "definition": "Physics-step samples reuse the command identities from both evaluation tables."},
               {"with": "shapes", "count": 1296, "unit": "masked pairs",
                "definition": "Joint-only inputs are identical with fresh or frozen wrist signals."}],
    "step": [{"with": "wrist", "count": 1024, "unit": "shared evaluation fixtures",
              "definition": "All XY positions, clearances and contact time constants in the held-out grid are reused."},
             {"with": "step", "count": 50176, "unit": "matched controller trials",
              "definition": "Both engines evaluate the same conditions. Seven hold labels disagree."}],
    "balance": [{"with": "balance", "count": 4096, "unit": "paired push conditions",
                 "definition": "Every step size and the web path reuse the same pushes. Native tables add one no-push reference each."}],
    "wrist": [{"with": "step", "count": 6144, "unit": "earlier dense-model trials",
               "definition": "Full and last-50-ms results reuse the regression baseline."}],
}

UNITS = {
    "mm": "offset centroidMm correctionMm dxMm dyMm labelX labelY shiftX shiftY tipX tipY shiftXmm shiftYmm",
    "ms": "timeMs firstFLMs firstFRMs firstRLMs firstRRMs",
    "s": "contactTime peakTime triggerTime stableFrom time fallTime speedReturn",
    "m": "distance drift minHeight maxDrift",
    "m/s": "rmse",
    "N": "quietRms rawQuietRms roundedQuietRms",
    "N·s": "estX estY roundedX roundedY rawX rawY err roundedErr rawErr",
    "1": "absoluteError absoluteError1ms auc brier ece friction holdRate mae observed observed1ms probability",
    "count": ("attempt steps length draws falls holds slides tips always both changed changedCode changedFlags fell "
              "limit majority mixed neither onlyA onlyB pitch roll tilt travel trials triangle triangleOnly votesA "
              "votesB withoutTriangle nonFootSamples samples seatedSamples denseSeated"),
    "id": ("id controller seed split windowIndex index start site terrain example a b draw firstBody firstGeom mode "
           "block demo family mirrorGroup packet path policy reference signals"),
    "flag": "held seated unstable denseHeld",
    "category": "state outcome rule supportedBy failure",
    "bitmask": "flagsA flagsB",
    "sign": "mirrorSign",
    "ms or count by rule": "value",
}
SUFFIXES = {"Mm2": "mm²", "Mm": "mm", "Cm": "cm", "Us": "µs", "Ms": "ms", "Deg": "°", "Ns": "N·s", "N": "N"}
BY_NAME = {name: unit for unit, names in UNITS.items() for name in names.split()}


def unit(name):
    if name in BY_NAME:
        return BY_NAME[name]
    for suffix, label in SUFFIXES.items():
        if name.endswith(suffix):
            return label
    raise ValueError(f"Missing units for {name}")


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def ensure(ok, name):
    if not ok:
        raise ValueError("Study index mismatch in " + name)


def store(path, obj, check):
    data = (json.dumps(obj, ensure_ascii=False, indent=2, allow_nan=False) + "\n").encode()
    if check:
        ensure(path.read_bytes() == data, path.name)
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return sha(data)


def asset(site, path):
    return {"url": SITE+path, "sha256": sha((site/path).read_bytes())}


def source(file):
    data = (ROOT/file).read_bytes()
    return {"path": file, "url": REPO+file, "sha256": sha(data)}


def model_info(site, model, m):
    robot = model.split("-")[0]
    filename = "robots/g1/g1.mjb.gz" if model == "g1" else f"robots/assets/{model}.mjb"
    license_path = "robots/g1/UNITREE-LICENSE.txt" if robot == "g1" else f"robots/assets/{robot}-LICENSE.txt"
    origin = {"go2": MENAGERIE+"unitree_go2", "fr3": MENAGERIE+"franka_fr3", "g1": UNITREE}[robot]
    binary = (site/filename).read_bytes()
    if filename.endswith(".gz"):
        binary = gzip.decompress(binary)
    ensure(sha(binary) == m["modelSha256"], filename)
    info = {"id": model, "upstream": origin, "asset": asset(site, filename),
            "uncompressedSha256": m["modelSha256"], "license": asset(site, license_path)}
    if m.get("policySha256"):
        info["policy"] = asset(site, "robots/g1/policy.f32")
        ensure(info["policy"]["sha256"] == m["policySha256"], "policy")
    return info


def spotlight(note, name, record, payload):
    evidence = note["evidence"]
    field = evidence["metric"]
    lines = payload.splitlines()
    columns = lines[0].decode().split(",")
    ensure(columns == record["columns"] and len(lines) == record["rows"]+1, evidence["file"])
    examples = []
    for n, label in zip(evidence["numbers"], evidence["labels"], strict=True):
        ensure(0 < n < len(lines), "sample number")
        raw = lines[n]
        values = dict(zip(columns, raw.decode().split(","), strict=True))
        if evidence["unit"] == "controller":
            ensure(label == values["controller"], "example controller")
        else:
            k = {"balance": "phaseMs", "insertion": "timeMs", "clocks": "draw", "shapes": "integrationUs"}.get(name)
            if name == "landing":
                ensure({"reference": 1, "margin095": .95, "margin099": .99}[values["mode"]] == label, "example margin")
            else:
                ensure(float(values[k]) == label, "sample label")
        value = float(values[field])
        ensure(math.isfinite(value) and value >= 0, "chart range")
        params = urlencode(dict(set=name, file=evidence["file"], row=n))
        examples.append({"dataRow": n, "lineSha256": sha(raw), "label": label, "value": value,
                         "view": SITE+"lab/data/?"+params+"#record"})
    ensure(len({x["lineSha256"] for x in examples}) == len(examples) == 3, "sample identities")
    return {k: v for k, v in evidence.items() if k not in ("numbers", "labels")} | {
        "rows": examples, "tableSha256": sha(payload)}


def derive(name, path, files):
    definition = DERIVATIONS.get((name, path))
    if name == "clocks" and path.endswith(".csv"):
        base = sorted(p for p in files if p.startswith("physics-") and p.endswith(".bin"))
        ensure(len(base) == 7, "timing inputs")
        methods = {
            "pairs.csv": "Pair by placement and draw at 600 ms. Compare binary support, bit flags and force distributions.",
            "horizons.csv": "Compare A and B at one time or vote threshold using the same 21 readings per trajectory.",
            "switches.csv": "Find the feedback pairs with different support at 600 ms, then recount their 21 checks.",
            "placements.csv": "Pair 48 draws at one placement. Count outcome changes and interpolate the 95th percentiles.",
        }
        inputs = ["summary.json", "source/rigs.json", "source/layout.json"]
        if path != "pairs.csv":
            inputs.append("windows.bin.gz")
        if path != "horizons.csv":
            inputs.extend(base)
        definition = (inputs, methods[path])
    if (name, path) == ("foothold", "support.csv"):
        records = sorted(p for p in files if p.startswith("records/") and p.endswith(".bin"))
        ensure(len(records) == 14, "terrain inputs")
        definition = (definition[0] + records, definition[1])
    if definition:
        inputs, method = definition
        ensure(set(inputs) <= set(files), path)
        value = {"inputFiles": inputs, "calculation": method}
        if name in ("clocks", "foothold"):
            value["code"] = source("web/public/lab/data/aggregates.js")
        return value
    return None


def role(name, path):
    if path in ("teachers/demonstrations.csv", "fixtures.csv", "feedback/train.csv", "grid.csv"):
        return "source conditions or training"
    if path in ("data/sampling.csv", "registration.csv", "estimates.csv", "support.csv") or name == "clocks":
        return "derived or grouped"
    if path.startswith("native/") or path == "margins/native.csv":
        return "native evaluation"
    return "evaluation"


def build(site, check=False):
    site = Path(site)
    notes = json.loads((HERE/"study_notes.json").read_bytes())
    ensure(list(notes) == list(STUDIES) == list(STATS), "collection order")
    public = site/"lab/data"
    entries = {}
    counts = dict(studies=len(STUDIES), payloads=0, tables=0, rows=0, linkedRows=0, examples=0)
    all_columns = set()
    for name, (folder, package, card, asset_name, _, expected) in STUDIES.items():
        directory = site/folder
        manifest = json.loads((directory/"manifest.json").read_bytes())
        files = {p["path"]: dict(p) for p in manifest["files"]}
        tables = [f for f in files.values() if f.get("rows")]
        ensure(len(files) == expected, "payloads")
        digest = sha((directory/(package+".zip")).read_bytes())
        ensure((directory/"SHA256SUMS").read_text().split() == [digest, package+".zip"], package)
        summary, linked = STATS[name]
        ensure(sum(f["rows"] for f in tables) == summary, "row count")
        note = notes[name]
        feature = note["evidence"]["file"]
        with ZipFile(directory/(package+".zip")) as archive:
            preview = spotlight(note, name, files[feature], archive.read(feature))
        ensure(preview["tableSha256"] == files[feature]["sha256"], "preview provenance")
        counts["payloads"] += len(files)
        counts["tables"] += len(tables)
        counts["rows"] += summary
        counts["linkedRows"] += linked
        counts["examples"] += len(preview["rows"])
        for f in tables:
            path = f["path"]
            f["role"] = role(name, path)
            f["units"] = {k: unit(k) for k in f["columns"]}
            all_columns.update(f["columns"])
            calculation = derive(name, path, files)
            if calculation:
                f["derivedFrom"] = calculation
        model = model_info(site, asset_name, manifest)
        short = {k: note[k] for k in ["observation", "split", "limits"]}
        short.update(key=name, study=manifest.get("study", package+"-v1"),
                     version=manifest.get("version", 1), rows=summary, linkedRows=linked,
                     missing=MISSING[name], modelLicense=model["license"], evidence=preview,
                     overlap=OVERLAP.get(name, []), manifest=asset(site, folder+"/manifest.json"),
                     archive={"path": folder+"/"+package+".zip", "sha256": digest})
        recipe = {"setup": ["npm --prefix web ci", "python3 scripts/build_cable_site.py _site"],
                  "verify": [f"python3 scripts/verify_lab_downloads.py --site _site --study {name}",
                             "python3 scripts/study_catalog.py _site --check", "node web/verify-rows.js _site",
                             "node web/verify-overlaps.js _site"],
                  "guide": source("docs/"+card+".md"), "sources": [source(p) for p in note["code"]]}
        runtime = {"engine": manifest["engine"], "physicsStepsUs": manifest.get("stepMicroseconds", [2000]),
                   "webDependencies": source("web/package-lock.json"),
                   "versions": {"mujoco": "4.1.0", "three": "0.187.0"}}
        if name in ("balance", "step", "transfer", "foothold", "clocks"):
            runtime["versions"].update(python="3.11.14", numpy="2.4.6")
        if name in ("probe", "wrist"):
            runtime["pythonSeries"] = "3.11"
            runtime["versions"]["numpy"] = "2.4.6"
        if name in ("probe", "transfer", "step", "foothold", "wrist", "shapes"):
            runtime["versions"]["torch"] = "2.9.1"
        if name != "insertion":
            runtime["versions"]["node"] = "25.4.0"
        if name == "balance":
            runtime["policyPeriodUs"] = 20000
        if name in ("probe", "transfer"):
            short["fixtureMatching"] = {"tables": ["probe/fixtures.csv", "transfer/fixtures.csv"],
                                      "results": PAIRING, "code": source("web/public/lab/data/split.js"),
                                      "example": SITE+"lab/data/?set=probe&join=xy&pair=4609#overlap"}
        if name in ("clocks", "foothold"):
            recipe["verify"].append("node web/verify-aggregates.js _site")
        if name == "clocks":
            runtime["physicsAndControlUs"] = manifest["periods"]
        elif name == "foothold":
            runtime["physicsAndControlUs"] = [[2000, 2000], [1000, 1000]]
        else:
            runtime["controlPeriodUs"] = 2000
        if name in ("shapes", "landing"):
            meta = json.loads((site/("lab/shapes/data/evaluation.json" if name == "shapes" else
                                     "robots/landing-grid/margins/native.json")).read_bytes())
            runtime["versions"].update({k: meta[k] for k in ("numpy", "python")})
        if name == "wrist":
            short["practiceKit"] = manifest["kit"]
        metadata = {"schema": "mossland-lab-study-v1", **short, "kind": "simulation", "model": model,
                    "runtime": runtime, "reproduce": recipe, "projectLicense": source("LICENSE"),
                    "artifacts": list(files.values())}
        path = f"metadata/{name}.json"
        short["metadata"] = {"path": path, "sha256": store(public/path, metadata, check)}
        entries[name] = short
    ensure(counts == {"studies": 10, "payloads": 323, "tables": 71, "rows": 547951, "linkedRows": 424425,
                      "examples": 30}, str(counts))
    result = {"schema": "mossland-lab-library-v1", "counts": counts, "studies": entries,
              "distinctColumns": len(all_columns),
              "counting": "Count CSV rows, including training inputs, repeats and aggregates. Replays can show a representative member of a group.",
              "indexing": "One-based data rows. SHA-256 uses the UTF-8 bytes of the CSV line with no line terminator."}
    sha256 = store(public/"catalog.json", result, check)
    content = sha256+"  catalog.json\n"
    if check:
        ensure((public/"catalog.sha256").read_text() == content, "catalog hash")
    else:
        (public/"catalog.sha256").write_text(content)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    print(json.dumps(build(args.site, args.check)["counts"]))
