"""Reproduce terminal contact point differences at the identified placements."""

import argparse
from itertools import combinations
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np

from g1_foothold import DATA, FIELDS, MODES, NAME, native_compiler, sha


def area(points):
    return max((.5*abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))
                for a, b, c in combinations(points, 3)), default=0.)


def inspect(source, located, verify):
    details = json.loads(located.read_bytes())
    rigs = json.loads((source/"rigs.json").read_bytes())
    initial = np.fromfile(source/"initial.bin", dtype="<f8").reshape(-1, 10)
    check = sha((source/"runtime.json").read_bytes())
    if details["study"] != NAME or details["runtimeSha256"] != check:
        raise ValueError("Stale location report")
    with tempfile.TemporaryDirectory() as tmp:
        exe = Path(tmp)/"inspect"
        native_compiler(exe)
        for item in details["examples"]:
            k = MODES.index(item["policy"])
            model = item["name"]+("-fixed.mjb" if k < 2 else "-ankle.mjb")
            values = np.r_[initial[item["site"]], rigs["draws"][item["draw"]]].astype("<f8")
            cmd = [exe, source/"models"/model, str(item["us"]/1e6), str(k % 2), "--points"]
            proc = subprocess.run(cmd, input=values.tobytes(), capture_output=True, check=True)
            points = [[float(x) for x in row.split()] for row in proc.stderr.splitlines()]
            result = np.frombuffer(proc.stdout, dtype="<f8")
            saved = np.array([item["saved"][key] for key in FIELDS])
            if not np.array_equal(result.astype("<f4"), saved):
                raise ValueError("Different native replay")
            if abs(area(points)-result[11]) > 1e-12 or abs(area(item["frame"]["points"])-item["wasm"]["triangleM2"]) > 1e-12:
                raise ValueError("Inconsistent support area")
            item["nativePoints"] = points
            print(item["site"], item["draw"], len(points), len(item["frame"]["points"]),
                  result[11]*1e6, item["wasm"]["triangleM2"]*1e6)
    content = (json.dumps(details, allow_nan=False, indent=2)+"\n").encode()
    if verify:
        if content != (source/"contacts.json").read_bytes():
            raise ValueError("Different contact inspection")
    else:
        (source/"contacts.json").write_bytes(content)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("located", type=Path)
    parser.add_argument("--source", type=Path, default=DATA)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    inspect(args.source, args.located, args.verify)
