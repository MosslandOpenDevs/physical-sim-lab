"""Publish paired G1 ankle drops, predictor weights, terrain definitions and training data."""

import csv
import gzip
import io
import json
from pathlib import PurePosixPath
import struct

if __package__:
    from .lab_archive import file_entry, package_files, sha
else:
    from lab_archive import file_entry, package_files, sha

STUDY = "g1-foothold-v1"
TERRAINS = ("flat", "edge", "gap", "rail", "island", "tiles", "ramp")
MODES = ("Fixed", "FixedUpright", "Ankle", "AnkleUpright")
SITES = 2588
DRAWS = 48
RUNS = SITES*DRAWS*8


def require(value, label):
    if not value:
        raise ValueError("G1 foothold mismatch in "+label)


def build_foothold_bundle(output):
    root = output/"robots/foothold/data"
    upstream = output/"robots/g1"
    items, files = [], {}

    def add(name, group="Checks", digest=None, **extra):
        path = PurePosixPath(name)
        require(not path.is_absolute() and ".." not in path.parts and name not in files and
                path.as_posix() == name and "\\" not in name and
                (root/path).resolve().is_relative_to(root.resolve()), name)
        raw = (root/path).read_bytes()
        require(not digest or sha(raw) == digest, name)
        files[name] = raw
        items.append(file_entry(name, raw, group=group, **extra))
        return raw

    def load(name, digest=None):
        obj = json.loads(add(name, digest=digest))
        require(obj["study"] == STUDY, name)
        return obj

    report = load("report.json")
    layout = load("layout.json", report["layoutSha256"])
    rigs = load("rigs.json", layout["rigsSha256"])
    require(rigs["sites"] == SITES and rigs["rows"] == RUNS and len(rigs["draws"]) == DRAWS and
            rigs["modes"] == list(MODES) and rigs["dtUs"] == [2000, 1000] and
            [g["name"] for g in rigs["terrains"]] == list(TERRAINS), "protocol")
    require(rigs["sourceSha256"] == sha(gzip.decompress((upstream/"g1.mjb.gz").read_bytes())), "G1 model")
    notice = add("models/UNITREE-LICENSE.txt", "Models")
    require(notice == (upstream/"UNITREE-LICENSE.txt").read_bytes(), "models/UNITREE-LICENSE.txt model license")
    runtime = load("runtime.json")
    validate = runtime["totals"]
    require(runtime["layoutSha256"] == report["layoutSha256"] and validate["trials"] == RUNS and
            validate["traces"] == 8*SITES and validate["flagChanges"] == validate["holdChanges"] ==
            validate["stateChanges"] == 0 and not runtime["changes"], "runtime labels")
    details = load("contacts.json")
    require(details["runtimeSha256"] == sha(files["runtime.json"]) and len(details["examples"]) == 1 and
            details["examples"][0]["difference"] == validate["maxAbs"]["triangleM2"], "contact comparison")
    flags = add("flags.bin", "Evaluation", layout["flags.bin"]["sha256"])
    initial = add("initial.bin", "Evaluation", layout["initial.bin"]["sha256"])
    require(len(initial) == SITES*10*8 and len(flags) == RUNS and sha(flags) == runtime["flagsSha256"] and
            flags.count(0) == validate["nativeHeld"] == validate["wasmHeld"], "records")

    start = 0
    for terrain in rigs["terrains"]:
        name, n = terrain["name"], terrain["sites"]
        require(layout["offsets"][name] == start and n == len(terrain["x"])*len(terrain["y"])*4, name)
        for stem in ("fixed", "ankle"):
            for ext in ("xml", "mjb"):
                path = f"models/{name}-{stem}.{ext}"
                add(path, "Models", terrain["files"][path])
        for j, us in enumerate(rigs["dtUs"]):
            path = f"records/{name}-{us}.bin"
            raw = add(path, "Native", terrain["files"][path])
            width = len(rigs["fields"])
            require(len(raw) == n*DRAWS*4*width*4, path)
            for k, mode in enumerate(MODES):
                begin = (j*4+k)*SITES*DRAWS+start*DRAWS
                segment = flags[begin:begin+n*DRAWS]
                offset = k*n*DRAWS*width*4
                view = memoryview(raw)[offset:offset+n*DRAWS*width*4]
                marks = bytes(int(r[0]) for r in struct.iter_unpack("<4xf"+str((width-2)*4)+"x", view))
                require(marks == segment and segment.count(0) == report["outcomes"][name][str(us)][mode][0], path)
        start += n
    require(start == SITES, "terrain count")
    fit = load("fitting.json")
    require(fit["rows"] == 129024 and len(fit["groups"]) == 36 and
            sum(group["rows"] for group in fit["groups"] if group["split"] == "train") == 122880 and
            len(add("fitting.bin", "Training", fit["sha256"])) == 129024*14*8, "fitting records")
    for name, dims, count in (("models", 33, 7), ("sampling", 330, 9)):
        family = load(name+".json", report[name+"Sha256"])
        require(family["training"] == fit["sha256"] and family["layoutSha256"] == sha(files["fitting.json"]) and
                family["widths"] == [dims, 128, 128, 64, 1] and len(family["weights"]) == count and
                family["seeds"] == [1731, 17, 37], name)
        for key, info in family["weights"].items():
            require(info["file"] == "weights/"+key.lower()+".bin", key)
            policy, _, seed = key.partition("-")
            binary = add(info["file"], "Weights", info["sha256"], controller=policy, seed=int(seed) if seed else None)
            require(len(binary) == 4*info["floats"], key)
    inference = load("inference.json")
    require(inference["reportSha256"] == sha(files["report.json"]) and inference["validation"] == 256 and
            inference["placements"] == 46584 and list(inference["fits"]) == report["methods"] and
            all(0 <= row["maxAbs"] < .0001 for row in inference["fits"].values()), "classifier replay")
    predictions = add("predictions.bin", "Evaluation", report["predictionsSha256"])
    require(report["shape"] == [18, SITES] and len(predictions) == 46584*4, "probabilities")
    for name, expected in [("support.csv", 20704), ("estimates.csv", 46584)]:
        table = add(name, "Evaluation", report["tables"][name])
        require(items[-1]["rows"] == expected, name)
        for j, row in enumerate(csv.DictReader(io.StringIO(table.decode("utf-8")))):
            i = int(row["site"])
            require(0 <= i < SITES, name)
            if name == "support.csv":
                k = MODES.index(row["controller"])
                step = rigs["dtUs"].index(int(row["stepUs"]))
                first = ((step*4+k)*SITES+i)*DRAWS
                values = flags[first:first+DRAWS]
                require(int(row["holds"]) == values.count(0) and float(row["holdRate"]) == values.count(0)/DRAWS, name)
            else:
                key = row["controller"]+("-"+row["seed"] if row["seed"] else "")
                require(i == j//18 and report["methods"][j % 18] == key and
                        float(row["probability"]) == struct.unpack_from("<f", predictions, 4*((j % 18)*SITES+i))[0], name)
    shifted = load("registration.json")
    validation = load("registration-checks.json")
    require(shifted["shape"] == [3, 25, 3, SITES] and shifted["reportSha256"] == sha(files["report.json"]) and
            shifted["flagsSha256"] == sha(flags) and shifted["count"] == validation["count"] == 582300 and
            validation["registrationSha256"] == sha(files["registration.json"]) and
            0 <= validation["maxAbs"] < .0001 and 0 <= validation["maxBrierDiff"] < 1e-12, "sensor offsets")
    probs = add("registration.bin", "Evaluation", shifted["dataSha256"])
    errors = add("registration.csv", "Evaluation", shifted["tableSha256"])
    require(items[-1]["rows"] == len(shifted["scores"]) == 225 and len(probs) == 582300*4, "sensor sweep")
    for j, row in enumerate(csv.DictReader(io.StringIO(errors.decode("utf-8")))):
        site = int(row["site"])
        series = row["controller"]+"-"+row["seed"]
        dx, dy = int(row["xErrorMm"]), int(row["yErrorMm"])
        first = ((3*SITES)+site)*DRAWS
        start = j*SITES*4
        require(0 <= site < SITES and [dx, dy] == shifted["offsetsMm"][(j//3) % 25] and
                all(str(v) == row[k] for k, v in shifted["scores"][j].items()) and
                float(row["probability"]) == struct.unpack_from("<f", probs, start+4*site)[0] and
                float(row["observed"]) == flags[first:first+DRAWS].count(0)/DRAWS, "sensor result")
        if not dx and not dy:
            ref = report["methods"].index(series)*SITES*4
            require(predictions[ref:ref+SITES*4] == probs[start:start+SITES*4], "aligned predictor")
    require(len(items) == 78, "study archive")
    meta = dict(version=1, study=STUDY, engine=rigs["engine"], modelSha256=rigs["sourceSha256"],
                runs=RUNS, nativeRuns=RUNS, wasmRuns=RUNS, training=122880, validation=6144,
                fixtures=SITES, draws=DRAWS, estimates=46584, shiftedEstimates=582300,
                stepMicroseconds=rigs["dtUs"], files=items)
    package_files(root, "g1-foothold", "g1-foothold", files, meta)
