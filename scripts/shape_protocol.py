"""Fixed factors, split keys and units shared by the held-out socket study."""
import hashlib
import json
from itertools import product
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web/public"
SITE = WEB / "lab/shapes"
PROTOCOL = SITE / "protocol.json"
SPEC = json.loads(PROTOCOL.read_text(encoding="utf-8"))
MODEL = WEB / SPEC["model"]
FAMILIES = list(SPEC["families"])
CLEARANCES = SPEC["clearancesMm"]
DEMOS = SPEC["demoPaths"]
SIGNALS = SPEC["signals"]
SEEDS = SPEC["seeds"]
TRAIN = SPEC["training"]
BLOCKS = SPEC["blocks"]
CONDITIONS = list(product(DEMOS, SIGNALS))
N = SPEC["durationMs"] // SPEC["controlMs"]
WINDOW = range(SPEC["probeStartMs"] // 2, SPEC["probeEndMs"] // 2 + 1, SPEC["windowPeriodMs"] // 2)
SPLIT = SPEC["withdrawEndMs"] // 2
HOLD = SPEC["endpoint"]["holdSamples"]
assert SPEC["id"] == "fr3-heldout-sockets-v1"
assert N == 2000 and len(WINDOW) == 25 and SPLIT == 1150 and HOLD == 101
assert len(SPEC["observations"]) == 20


def sha(data):
    return hashlib.sha256(data).hexdigest()


def stamp():
    return {"study": SPEC["id"], "protocolSha256": sha(PROTOCOL.read_bytes()),
            "modelSha256": SPEC["modelSha256"]}


def write_json(path, value):
    with path.open("x", encoding="utf-8") as out:
        json.dump(value, out, ensure_ascii=False, allow_nan=False, indent=2)
        out.write("\n")


def pilot():
    settings = SPEC["pilot"]
    for family, c, path, x in product(FAMILIES, CLEARANCES, DEMOS, settings["xMm"]):
        yield (family, c, x, settings["yMm"], path)


def fixtures():
    for family, c, x in product(FAMILIES, CLEARANCES, SPEC["lateralMm"]):
        yield (family, c, x, SPEC["transverseMm"])


def inverse(index, base):
    value, unit = 0, 1
    while index:
        unit /= base
        index, digit = divmod(index, base)
        value += digit * unit
    return value


def directions():
    # Skip a later radical-inverse point if either sign is already present.
    seen = set()
    index = 0
    while len(seen) < TRAIN["directions"]:
        index += 1
        x, y = (round(TRAIN["radiusMm"] * (2*inverse(index, base)-1), 9) for base in (2, 3))
        key = min((x, y), (-x, -y))
        if key in seen:
            continue
        seen.add(key)
        yield index, x, y


def training_grid():
    """Keep both demonstrations and reflected examples in a single group."""
    for family, c, (index, x, y) in product(FAMILIES, CLEARANCES, directions()):
        group = f"{family}-{int(c*1000)}-{index:03d}"
        for path, sign in product(DEMOS, (1, -1)):
            yield (family, c, sign*x, sign*y, path, group, sign)


def model_name(family, demo, signals, seed):
    return f"{family}-{demo}-{signals}-{seed}"


def case_id(block, family, c, x, freeze, seed, demo, signals):
    return f"{block}-{family}-{round(c*1000)}-{round(x*1000):+05d}-{freeze}-{seed}-{demo}-{signals}"


def verify_design():
    assert [i for i in range(1, 259) if i not in {p[0] for p in directions()}] == TRAIN["skipMirrors"]
    train = list(training_grid())
    test = list(fixtures())
    assert len(train) == len(set(train)) == 6144
    assert len(set(row[:5] for row in train)) == len(train)
    assert len(set(row[5] for row in train)) == 1536
    assert len(test) == len(set(test)) == 54
    assert len(list(pilot())) == SPEC["pilot"]["runs"]
    assert len(test)*len(CONDITIONS)*len(SEEDS)*len(SPEC["freezeMs"]) == SPEC["evaluationsPerBlock"]
    assert not {row[:4] for row in train}.intersection(test)
    assert not {row[:4] for row in pilot()}.intersection(test)
    assert not {row[:4] for row in train}.intersection(row[:4] for row in pilot())
    for family, demo in product(FAMILIES, DEMOS):
        fit = [row for row in train if row[0] != family and row[4] == demo]
        reserved = {row[5] for row in train if row[0] == family}
        assert len(fit) == 2048
        assert not {row[5] for row in fit}.intersection(reserved)
        assert not {(row[0], row[1]) for row in fit}.intersection(row[:2] for row in test if row[0] == family)
    return len(train), len(test)


if __name__ == "__main__":
    print("Demonstrations, held-out settings", *verify_design())
