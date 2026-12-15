"""Create the two additional public research archives independently of the live board."""
import json

if __package__:
    from .lab_archive import file_entry, package_files, sha
else:
    from lab_archive import file_entry, package_files, sha


def require(ok, name):
    if not ok:
        raise ValueError("Study package does not match " + name)


def build_shape_bundle(site):
    root = site/"lab/shapes"
    folder = root/"data"
    meta = json.loads((folder/"evaluation.json").read_bytes())
    teachers = json.loads((root/"teachers/collection.json").read_bytes())
    fits = json.loads((root/"fits/fits.json").read_bytes())
    outcome = json.loads((folder/"summary.json").read_bytes())
    audit = json.loads((folder/"wasm.json").read_bytes())
    model = sha((site/"robots/assets/fr3-probe.mjb").read_bytes())
    spec = sha((root/"protocol.json").read_bytes())
    for check in [meta, teachers, fits, outcome, audit]:
        require(check["study"] == "fr3-heldout-sockets-v1" and check["protocolSha256"] == spec
                and check["modelSha256"] == model, "the FR3 design")
    require(teachers["files"] == fits["inputFiles"] and teachers["dimensions"] == [6144, 25, 20], "teachers")
    require(sha((root/"fits/fits.json").read_bytes()) == meta["fitsSha256"] == outcome["fitsSha256"]
            == audit["fitsSha256"] and len(fits["policies"]) == 36, "fitted policies")
    require(outcome["files"] == audit["files"] == meta["files"] and meta["dimensions"] == [216, 25, 20],
            "FR3 tables")
    payloads, entries = {}, []

    def add(group, name, digest=None, **attrs):
        data = (root/name).read_bytes()
        item = file_entry(name, data, group=group, **attrs)
        require(digest is None or item["sha256"] == digest, name)
        entries.append(item)
        payloads[name] = data
        return item

    for name, expected in (("runs.csv", 5184), ("references.csv", 432)):
        item = add("Evaluation", "data/"+name, meta["files"][name]["sha256"])
        require(item["rows"] == expected, name)
    add("Evaluation", "data/packets.f32", meta["files"]["packets.f32"]["sha256"])
    for name in ("demonstrations.csv", "sensors.f32"):
        item = add("Training", "teachers/"+name, teachers["files"][name]["sha256"])
        if name.endswith(".csv"):
            require(item["rows"] == 6144, name)
    for name in ("protocol.json", "teachers/collection.json", "fits/fits.json", "data/evaluation.json",
                 "data/summary.json", "data/wasm.json"):
        add("Checks", name)
    for key, policy in sorted(fits["policies"].items()):
        require(policy["reserved"] not in policy["trainFamilies"] and policy["demonstrations"] == 2048, key)
        add("Weights", "fits/"+key+".bin", policy["sha256"], controller=key, seed=policy["seed"])
    sensitivity = json.loads((root/"data/sampling.json").read_bytes())
    require(sensitivity["trialsAdded"] == 0 and
            all(meta["files"][k]["sha256"] == v for k, v in sensitivity["commandSource"].items()),
            "FR3 sampling inputs")
    add("Checks", "data/sampling.json")
    add("Checks", "data/substeps.json")
    dense = add("Checks", "data/sampling.csv", sensitivity["samplingSha256"])
    require(dense["rows"] == 5616 and len(entries) == 50, "FR3 study files")
    manifest = dict(study=meta["study"], engine="MuJoCo 4.1.0", modelSha256=model,
                    protocolSha256=spec, fitsSha256=meta["fitsSha256"],
                    runs=5616, learnedRuns=5184, referenceRuns=432, training=6144,
                    primaryRuns=1296, fixtures=54, jointOnlyDuplicatePairs=1296,
                    stepMicroseconds=[250, 500, 2000], controlMicroseconds=2000,
                    split="Leave out one socket family before standardizing and fitting.",
                    files=entries)
    package_files(folder, "fr3-shapes", "fr3-shapes", payloads, manifest)


def build_landing_bundle(site):
    root = site/"robots/landing-grid"
    fixed = json.loads((root/"study/frozen.json").read_bytes())
    rules = fixed["rules"]
    native = json.loads((root/"margins/native.json").read_bytes())
    model = sha((site/"robots/assets/go2.mjb").read_bytes())
    require(model == rules["modelSha256"] == native["model"] and rules["id"] == "go2-grid-v1", "Go2 model")
    require([p["id"] for p in fixed["profiles"]] == ["reference", "damped", "example"], "frozen profiles")
    payloads, entries = {}, []
    for profile in fixed["profiles"]:
        name = profile["file"]
        data = (root/name).read_bytes()
        item = file_entry(name, data, group="Evaluation", controller=profile["id"])
        require(item["sha256"] == profile["sha256"] and item["rows"] == 780, name)
        entries.append(item)
        payloads[name] = data
    for name in ("margins/native.csv", "margins/native.json", "margins/recap.json", "study/frozen.json"):
        data = (root/name).read_bytes()
        item = file_entry(name, data, group="Native" if name.endswith(".csv") else "Checks")
        if "rows" in item:
            require(item["rows"] == native["tested"] == 14040 and item["sha256"] == native["csvSha256"], name)
        entries.append(item)
        payloads[name] = data
    manifest = dict(study=fixed["study"], engine="MuJoCo 4.1.0", modelSha256=model, rules=rules["id"],
                    runs=16380, nativeRuns=14040, wasmRuns=2340, rankedReferenceRuns=1560, tutorialRuns=780,
                    fixtures=780, mirrorGroups=396, stepMicroseconds=[2000], nonFootMarginsM=native["nonFootMarginsM"],
                    split="Keep both signs of roll together at each height. The three profiles share all 780 poses.",
                    files=entries)
    package_files(root/"study", "go2-grid", "go2-grid", payloads, manifest)


def build_additional_bundles(site):
    build_shape_bundle(site)
    build_landing_bundle(site)
