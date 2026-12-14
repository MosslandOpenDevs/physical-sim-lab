"""Bundle the G1 timing experiment and verify the link to the original rig."""
import csv
import gzip
import io
import json
import math
import struct
from pathlib import PurePosixPath

if __package__:
    from .lab_archive import file_entry, package_files, sha
    from .foothold_bundle import TERRAINS, DRAWS, SITES
else:
    from lab_archive import file_entry, package_files, sha
    from foothold_bundle import TERRAINS, DRAWS, SITES


STUDY = "g1-ankle-clocks-v1"
PERIODS = [[2000, 2000], [1000, 1000], [1000, 2000], [500, 500], [500, 2000], [250, 250], [250, 2000]]
RUNS = SITES*DRAWS*7
ROWS = SITES*DRAWS
OBS = 21


def require(value, message):
    if not value:
        raise ValueError("G1 timing study mismatch in "+message)


def build_clocks_bundle(output):
    parent = output/"robots/foothold/data"
    root = output/"robots/foothold/clocks/data"
    items, files = [], {}
    prior = json.loads((parent/"manifest.json").read_bytes())
    hashes = {i["path"]: i["sha256"] for i in prior["files"]}

    def add(name, group="Checks", digest=None):
        path = PurePosixPath(name)
        require(not path.is_absolute() and ".." not in path.parts and path.as_posix() == name
                and "\\" not in name and name not in files and
                (root/path).resolve().is_relative_to(root.resolve()), name)
        if name.startswith("source/"):
            origin = name[len("source/"):]
            data = (parent/origin).read_bytes()
            require(sha(data) == hashes[origin], name)
            (root/path).parent.mkdir(parents=True, exist_ok=True)
            (root/path).write_bytes(data)
        else:
            data = (root/path).read_bytes()
        require(not digest or digest == sha(data), name)
        files[name] = data
        items.append(file_entry(name, data, group=group))
        return data

    summary = json.loads(add("summary.json"))
    layout = json.loads(add("source/layout.json", "Models", summary["sourceSha256"]))
    rigs = json.loads(add("source/rigs.json", "Models", layout["rigsSha256"]))
    require(summary["study"] == STUDY and summary["engine"] == rigs["engine"] and
            summary["periods"] == PERIODS and summary["ms"] == list(range(560, 601, 2)) and
            summary["historyShape"] == [7, SITES, DRAWS, OBS] and summary["modeOrder"] == [0, 2, 1, 4, 3, 6, 5] and
            summary["dtype"] == "<f4" and summary["shape"] == [SITES, DRAWS, 14] and
            summary["fields"] == rigs["fields"] and len(summary["modes"]) == 7, "protocol")
    add("source/initial.bin", "Models", layout["initial.bin"]["sha256"])
    add("source/models/UNITREE-LICENSE.txt", "Models")
    for name in TERRAINS:
        for extension in ("xml", "mjb"):
            add(f"source/models/{name}-ankle.{extension}", "Models")
    base = json.loads(add("source/report.json"))
    require(base["layoutSha256"] == summary["sourceSha256"] and
            base["predictionsSha256"] == summary["predictionsSha256"], "prediction source")
    add("source/predictions.bin", "Evaluation", base["predictionsSha256"])

    def measurement(name):
        return add(name, "Evaluation", summary["files"][name])

    history = gzip.decompress(measurement("windows.bin.gz"))
    require(sha(history) == summary["historySha256"] and len(history) == RUNS*OBS and
            max(history) < 128, "observations")
    example = json.loads(add("trace.json"))
    require(example["site"] == 1947 and example["draw"] == 4 and example["mode"] == 4 and
            example["historySha256"] == summary["historySha256"] and len(example["frames"]) == 1201 and
            example["modelSha256"] == hashes["models/tiles-ankle.mjb"], "trace.json")
    start = ((4*SITES+1947)*DRAWS+4)*OBS
    require([row[4] for row in example["frames"][-81::4]] == list(history[start:start+OBS]), "trace flags")
    for mode, (us, feedback) in enumerate(PERIODS):
        name = f"physics-{us}-feedback-{feedback}.bin"
        raw = measurement(name)
        require(len(raw) == 56*ROWS, name)
        if mode < 2:
            # The fourth controller in each terrain file is AnkleUpright.
            original = []
            for terrain in rigs["terrains"]:
                path = parent/"records"/(terrain["name"]+"-"+str(us)+".bin")
                original.append(path.read_bytes()[-56*terrain["sites"]*DRAWS:])
            require(b"".join(original) == raw, "original records")
        flags = history[(mode*ROWS+1)*OBS-1:(mode+1)*ROWS*OBS:OBS]
        info = summary["modes"][mode]
        require(info["holds"] == flags.count(0) and [info["physicsUs"], info["feedbackUs"]] == [us, feedback]
                and sum(info["votes"]) == ROWS and sum(info["codes"]) == ROWS, "counts")
        require(all(f == pair[0] for f, pair in zip(flags, struct.iter_unpack("<4xf48x", raw))), name)
    for name, limit in [("pairs", 168), ("horizons", 7056), ("switches", 6541), ("placements", 18116)]:
        raw = measurement(name+".csv")
        require(items[-1]["rows"] == limit, name)
        for row in csv.DictReader(io.StringIO(raw.decode())):
            site, draw = int(row["site"]), int(row["draw"])
            a, b = int(row["a"]), int(row["b"])
            require(0 <= site < SITES and 0 <= draw < DRAWS and
                    0 <= a < 7 and 0 <= b < 7 and a != b, name)
            offset = site*DRAWS+draw
            values = [history[((k*ROWS+offset)+1)*OBS-1] for k in (a, b)]
            if name == "switches":
                require(values == [int(row["flagsA"]), int(row["flagsB"])] and
                        values.count(0) == 1 and row["supportedBy"] == ("B" if values[0] else "A"), name)
            elif name == "placements":
                start = (a*ROWS+site*DRAWS)*OBS
                require(history[start+OBS-1:start+OBS*DRAWS:OBS].count(0) == int(row["holds"]), name)
            else:
                require(sum(int(row[k]) for k in ("onlyA", "onlyB", "both", "neither")) == int(row["trials"])
                        and int(row["changed"]) == int(row["onlyA"])+int(row["onlyB"]), name)
    checks = {}
    probes = {}
    for name in ("runtime", "replay-chromium", "replay-webkit"):
        runtime = json.loads(add(name+".json"))
        key = runtime.get("browser", "node")
        require(runtime["study"] == STUDY and runtime["runs"] == RUNS and runtime["traces"] == SITES*7
                and (name == "runtime" and key == "node" or name == "replay-"+key)
                and runtime["nativeWindowsSha256"] == summary["historySha256"]
                and runtime["sourceSha256"] == summary["sourceSha256"]
                and len(runtime["modes"]) == 7 and sum(m["trials"] for m in runtime["modes"]) == RUNS and
                len(runtime["differences"]) == sum(m["prefixMismatch"] for m in runtime["modes"]), name)
        # Reconstruct each recorded prefix from the public reference and
        # sparse differences. The full WASM set need not be shipped twice.
        reconstructed = bytearray(history)
        for mode, site, draw, ms, before, after in runtime["differences"]:
            require(0 <= mode < 7 and 0 <= site < SITES and 0 <= draw < DRAWS and
                    ms in summary["ms"] and before != after and 0 <= after < 128, name)
            index = ((mode*SITES+site)*DRAWS+draw)*OBS + (ms-560)//2
            require(history[index] == reconstructed[index] == before, name)
            reconstructed[index] = after
        require(sha(reconstructed) == runtime["windowsSha256"], name+".json")
        checks[key] = {k: sum(m[k] for m in runtime["modes"])
                       for k in ("codes", "flags", "supported", "prefixMismatch", "areaOverOneMm2")}
    node_trace = json.loads(add("trace-node.json"))
    require(len(node_trace["frames"]) == 1201 and node_trace["windows"] == [x[4] for x in node_trace["frames"][-81::4]]
            and all(node_trace[k] == example[k] for k in ("site", "draw", "mode", "historySha256", "modelSha256"))
            and node_trace["summary"]["flags"] == 0 and example["native"]["flags"] == 32, "trace-node.json")
    for key in ("chromium", "webkit"):
        name = "rounding-"+key+".json"
        probe = json.loads(add(name))
        require(probe["browser"] == key and probe["study"] == STUDY and probe["site"] == 1947 and
                probe["draw"] == 4 and probe["mode"] == 4 and probe["physicsUs"] == 500 and
                probe["feedbackUs"] == 2000 and probe["modelSha256"] == example["modelSha256"] and
                probe["sourceSha256"] == summary["sourceSha256"] and len(probe["rows"]) == 283, name)
        original = probe["variants"][0]
        require(original["name"] == "hypot" and original["flags"] in (0, 32), name)
        altered, flips = [0, 0], [0, 0]
        for i, row in enumerate(probe["rows"]):
            x = row["value"]
            require(row["ms"] == 34+2*i and 1e-10 < x <= 1 and len(row["trials"]) == 2, name)
            for j, trial in enumerate(row["trials"]):
                require(trial["sign"] == 2*j-1 and trial["adjusted"] == math.nextafter(x, math.inf if j else 0.) and
                        len(trial["history"]) == 21 and trial["flags"] == trial["history"][-1] and
                        trial["flags"] == (32 if trial["areaMm2"] < 1 else 0) and
                        (any(trial["delta"]) or trial["flags"] == original["flags"]), name)
                altered[j] += int(any(trial["delta"]))
                flips[j] += int(trial["flags"] != original["flags"])
        probes[key] = dict(runs=566, changedTorque=altered, changedVerdict=flips)
    require(len(items) == 40, "archive file count")
    meta = dict(version=1, study=STUDY, engine=rigs["engine"], modelSha256=rigs["sourceSha256"],
                runs=RUNS, nativeRuns=RUNS, wasmRuns=RUNS, fixtures=SITES, draws=DRAWS, originalRuns=ROWS*2,
                stepMicroseconds=[2000, 1000, 500, 250], periods=PERIODS, observations=OBS*RUNS,
                comparison=checks, rounding=probes, files=items)
    package_files(root, "g1-clocks", "g1-clocks", files, meta)
