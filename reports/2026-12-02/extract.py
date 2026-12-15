"""Keep selectable records with the chapter text, including in the offline HTML."""
from itertools import product

from practice.verify import (
    BLOCKS,
    DEMOS,
    EXAMPLE,
    FAMILIES,
    POSES,
    SEEDS,
    integer,
    require,
)


def extract(lab, results):
    poses = []
    for pose in POSES:
        a, c = (lab.table(k)[pose] for k in "AC")
        poses.append([integer(row[field]) for field in ("stableMs", "nonFootMs", "finalStableMs")
                      for row in (a, c)])
    margins = []
    native = lab.csv("native")
    for name, event in zip(("left", "right"), results["margins"]["events"]):
        roll, cutoff = event[:2]
        mode = "margin095" if cutoff == .95 else "margin099"
        number = next(i for i, r in enumerate(native, 1)
                      if r["mode"] == mode and r["heightCm"] == "40"
                      and int(r["rollDeg"]) == roll and r["id"] == "A")
        points = [[int(r["ms"]), float(r["originalGapMm"]), float(r["rerunGapMm"])]
                  for r in lab.csv(name) if 1730 <= int(r["ms"]) <= 1760]
        margins.append({"event": event, "row": number, "points": points})
    records = lab.traces()
    slip = []
    for profile, course, entry, exit_ms, fall, _, status in results["courses"][4:]:
        ref = exit_ms if exit_ms is not None else fall
        series = records[profile, course]
        x0 = ref - 120
        window = [round(z * 1000, 6) for t, _, z in series if x0 <= t <= ref + 280]
        slip.append({"profile": profile, "course": course, "entry": entry, "exit": exit_ms,
                     "fall": fall, "status": status, "from": x0, "baseMm": window})

    # Each array is in the same (family, seed, clearance, offset) order.
    # A matching pair retains both 1-based source row numbers.
    outcomes = ["held", "shallow", "interference", "late"]
    pairs = {}
    for block, freeze, demo in product(BLOCKS, (0, 50), DEMOS):
        cells = []
        for (i, a), (j, b) in lab.pairs(block, freeze, demo):
            cells.append([i, j, outcomes.index(a["outcome"]), outcomes.index(b["outcome"]),
                          round(float(a["peakContactN"]), 6), round(float(b["peakContactN"]), 6)])
        require(len(cells) == 162, "cell count")
        pairs[f"{block}-{freeze}-{demo}"] = cells
    reversals = []
    for (i, a), (j, b) in lab.pairs(shape="skew", seed=17):
        if abs(float(a["xMm"])) == 1.6 and a["clearanceMm"] == "0.7":
            fields = ("shiftXmm", "shiftYmm", "depthMm", "holdGapMm", "heldMs", "peakContactN")
            reversals.append({"x": float(a["xMm"]), "rows": [i, j],
                              "readings": [[float(r[k]) for k in fields] for r in (a, b)]})

    numbers = {r["id"]: i for i, r in enumerate(lab.csv("sampling"), 1)}
    groups = lab.phase_table()
    require(numbers[EXAMPLE] == 11, "source example")
    # Keep all observed values in N at native precision. Link each offset
    # group to its real input row. No new independent trial per offset.
    # The sampling table has diagnostics interleaved with learned rows.
    # Join by command ID before selecting a raw row or one of the two arms.
    lookup = {}
    commands = lab.csv("runs")
    for demo in DEMOS:
        for cell, (i, j, *_) in enumerate(pairs[f"primary-0-{demo}"], 1):
            for side, row in enumerate((i, j)):
                entry = commands[row - 1]
                lookup[entry["id"]] = [demo, cell, side, row]
    require(set(lookup) == set(groups), "sampling links")
    phases = [[numbers[k], readings, *lookup[k]] for k, readings in groups.items()]
    trace = [float(r["wallN"]) for r in lab.csv("force")]
    xy = []
    left, right = [{id(row): i for i, row in enumerate(lab.csv(name), 1)}
                   for name in ("probe", "transfer")]
    for a, b in lab.fixtures(2, examples=True):
        dimensions = [float(r[k]) * 1000 for r, k in
                      ((a, "dxMm"), (a, "dyMm"), (a, "clearanceMm"), (b, "clearanceMm"))]
        require(all(abs(round(v) - v) < 1e-7 for v in dimensions), "fixture precision")
        xy.append([left[id(a)], right[id(b)], *map(round, dimensions),
                   int(a["timeMs"]), int(b["timeMs"]),
                   int(a["split"] == "train"), int(b["split"] == "train"),
                   int(a["windowIndex"] != "" and b["windowIndex"] != "")])
    return {"results": results, "poses": poses, "margins": margins, "slip": slip, "pairs": pairs,
            "conditions": {"families": FAMILIES, "seeds": SEEDS, "offsets": lab.json("shapes")["lateralMm"]},
            "reversals": reversals, "phases": phases, "trace": trace, "xy": xy}
