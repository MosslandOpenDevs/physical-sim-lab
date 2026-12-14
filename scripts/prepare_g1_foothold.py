"""Derive exact launch states and a compact outcome map from native records."""

import argparse
import json
from pathlib import Path

import numpy as np

from g1_foothold import (ANGLES, DRAWS, DT, FIELDS, MODES, NAME, TERRAINS,
                         bank, primary, sha, sites)


def records(source, item, us):
    name = "records/"+item["name"]+"-"+str(us)+".bin"
    raw = (source/name).read_bytes()
    if sha(raw) != item["files"][name]:
        raise ValueError("Different native record "+name)
    return np.frombuffer(raw, dtype="<f4").reshape(len(MODES), item["sites"], DRAWS, len(FIELDS))


def build(source):
    spec = json.loads((source/"rigs.json").read_text())
    checks = ((spec["study"], NAME), (spec["anglesDeg"], list(ANGLES)), (spec["modes"], list(MODES)),
              (spec["fields"], list(FIELDS)), (spec["dtUs"], list(DT)), (spec["draws"], bank().tolist()))
    if any(a != b for a, b in checks):
        raise ValueError("Incompatible native data")
    sites_total = spec["sites"]
    initial = np.empty((sites_total, 10), dtype="<f8")
    flags = np.empty((len(DT), len(MODES), sites_total, DRAWS), dtype="u1")
    start = 0
    offsets = {}
    for g, item in zip(TERRAINS, spec["terrains"], strict=True):
        n = len(sites(g))
        if item["sites"] != n or any(item[k] != v for k, v in g.items()):
            raise ValueError("Mismatched terrain")
        target = slice(start, start+n)
        offsets[item["name"]] = start
        start += n
        inputs = primary(g).reshape(n, DRAWS, 14)
        if not (inputs[:, 1:, :10] == inputs[:, :1, :10]).all():
            raise ValueError("Different launch across draws")
        initial[target] = inputs[:, 0, :10]
        for i, us in enumerate(DT):
            rows = records(source, item, us)
            f = flags[i, :, target] = rows[..., 1].astype(np.uint8)
            if not np.array_equal(rows[..., 0], np.where(f & 1, 3, np.where(f & 62, 2, np.where(f & 64, 1, 0)))):
                raise ValueError("Wrong code")
    if start != sites_total or flags.size != spec["rows"]:
        raise ValueError("Missing positions")
    spec = {"study": NAME, "offsets": offsets, "rigsSha256": sha((source/"rigs.json").read_bytes())}
    for key, data in (("flags.bin", flags), ("initial.bin", initial)):
        data.tofile(source/key)
        spec[key] = {"shape": data.shape, "sha256": sha(data.tobytes())}
    (source/"layout.json").write_text(json.dumps(spec, indent=2)+"\n")
    print(json.dumps(spec))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path)
    build(parser.parse_args().data)
