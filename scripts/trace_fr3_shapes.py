"""Rerun a selected native row and export 2,001 instrument samples as CSV."""
import argparse
import csv
from pathlib import Path

import numpy as np

from report_fr3_shapes import METRICS, read
from shape_physics import Socket
from shape_policy import load_policies
from shape_protocol import N, SITE, SPEC, WINDOW, sha


def export(path, source, rig, packet, freeze, signals):
    axes = "xyz"
    raw = SPEC["observations"][:6]
    header = ["ms", "inputIndex", "wristSourceMs", "active", "normalN", *raw,
              *(f"tip{k.upper()}mm" for k in axes), "gapMm", "seated",
              *(f"center{k.upper()}mm" for k in axes), *(f"R{i}{j}" for i in axes for j in axes),
              *(f"q{i+1}Rad" for i in range(7)), *(f"velocity{i+1}RadS" for i in range(7)),
              *(f"target{i+1}Rad" for i in range(7))]
    with path.open("x", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(header)
        for i in range(N+1):
            idx, src = None, None
            if i in WINDOW and signals:
                idx = WINDOW.index(i)
                if signals == "both":
                    src = 2070 if freeze and idx >= 20 else 2*i
                np.testing.assert_allclose(packet[idx, :6], rig.ft[i], rtol=0, atol=1e-9)
            tip = rig.xyz[i]+20*rig.axes[i, :, 2]
            sensors = [int(rig.active[i]), rig.load[i], *rig.ft[i]] if i < N else [None]*8
            ctrl = rig.target[i] if i < N else [None]*7
            writer.writerow([2*i, idx, src, *sensors, *tip, rig.gap[i] if np.isfinite(rig.gap[i]) else None,
                             int(rig.seated[i]), *rig.xyz[i], *rig.axes[i].ravel(), *rig.q[i], *rig.vel[i], *ctrl])
    print(source["id"], sha(path.read_bytes()), path.name)


def trace(ids, dest):
    data, refs, meta = read(SITE/"data")
    rows = {r["id"]: r for r in (*data.values(), *refs.values())}
    if not set(ids) <= set(rows):
        raise ValueError("Use the exact id from runs.csv or references.csv")
    models = load_policies(SITE/"fits")
    assert meta["fitsSha256"] == sha((SITE/"fits/fits.json").read_bytes())
    dest.mkdir(parents=True)
    rigs = {}
    for key in dict.fromkeys(ids):
        row = rows[key]
        us = int(row["integrationUs"])
        if us not in rigs:
            rigs[us] = Socket(us)
        rig = rigs[us]
        x = float(row["xMm"])
        packet = rig.observe(row["family"], float(row["clearanceMm"]), x, 0, row["path"])
        freeze = int(row.get("freezeMs", "0"))
        if "policy" in row:
            shift = models[row["policy"]].predict(packet, freeze)
        else:
            shift = (-x, 0) if row["reference"] == "knownOffset" else (0, 0)
        result = rig.finish(shift)
        rig.check_clock()
        for name in METRICS:
            a, b = row[name], result[name]
            if a == b:
                continue
            if name == "outcome" or a is None or b is None or abs(a-b) > (.02 if name.endswith("N") else .001):
                print("Difference against saved native row", key, name, a, b)
        export(dest/(key+".csv"), row, rig, packet, freeze, row.get("signals"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dest", type=Path, help="New directory")
    parser.add_argument("ids", nargs="+")
    args = parser.parse_args()
    trace(args.ids, args.dest)
