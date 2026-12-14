"""Reproduce the paired timing analysis from deterministic G1 drop summaries.

Endpoint and observation-window comparisons use identical (site, draw) rows.
The 560–600 ms evaluation is a post hoc diagnostic. Do not use it to replace
the original 600 ms result when ranking the seven timing settings.
"""
import argparse
import csv
import gzip
import io
import itertools
import json
from pathlib import Path
import numpy as np

from run_g1_clocks import (DATA, DRAWS, FIELDS, PERIODS, SITES, STUDY,
                           baseline, checked, inputs, sha)

DEST = DATA.parent/"clocks/data"
N = SITES*DRAWS
TIMES = list(range(560, 601, 2))
# Each fixed-period run comes before the one that updates on every step.
ORDER = (0, 2, 1, 4, 3, 6, 5)
PAIRS = list(itertools.combinations(ORDER, 2))
FEEDBACK = [(2, 1), (4, 3), (6, 5)]
FILES = [f"physics-{us}-feedback-{p}.bin" for us, p in PERIODS]


def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2, allow_nan=False)+"\n").encode()


def verify(value, name):
    if not value:
        raise ValueError("Invalid timing study data: "+name)


def table(fields, rows):
    content = io.StringIO(newline="")
    writer = csv.writer(content, lineterminator="\n")
    writer.writerow(fields)
    for line in rows:
        verify(len(line) == len(fields), "row length")
        writer.writerow(line)
    return content.getvalue().encode()


def decode(folder, source):
    layout, rigs, _ = inputs(source)
    meta = json.loads((folder/"clocks.json").read_bytes())
    verify(meta["study"] == STUDY and meta["sourceSha256"] == sha((source/"layout.json").read_bytes())
           and meta["fields"] == list(FIELDS) and meta["engine"] == rigs["engine"]
           and meta["shape"] == [SITES, DRAWS, 14] and meta["dtype"] == "<f4"
           and [tuple(s) for s in meta["modes"]] == PERIODS, "source")
    data = np.empty((7, N, 14), dtype="<f4")
    for i, name in enumerate(FILES):
        if i < 2:
            data[i] = baseline(source, rigs, PERIODS[i][0])
        else:
            raw = checked(folder/name, meta["files"][name])
            data[i] = np.frombuffer(raw, "<f4").reshape(N, 14)
    verify(np.isfinite(data).all(), "finite native rows")
    flags = data[:, :, 1].astype("u1")
    code = np.where(flags & 1, 3, np.where(flags & 62, 2, np.where(flags & 64, 1, 0)))
    verify(np.array_equal(flags, data[:, :, 1]) and np.array_equal(code, data[:, :, 0]), "flags")
    verify(meta["windows"] == dict(shape=[7, SITES, DRAWS, len(TIMES)], dtype="uint8", ms=TIMES), "window layout")
    raw = checked(folder/"windows.bin", meta["files"]["windows.bin"])
    history = np.frombuffer(raw, "u1").reshape(7, N, len(TIMES))
    verify(not np.any(history >= 128) and np.array_equal(history[:, :, -1], flags), "window ending")
    # Maximum travel and hitting a limit are cumulative, independent of
    # observation time. These two bits can never revert within a trajectory.
    for bit in (16, 64):
        x = (history & bit) != 0
        verify(not np.any(x[:, :, :-1] & ~x[:, :, 1:]), "cumulative criterion")
    return data, history, layout, rigs


def grid_groups(rigs, layout):
    yield "all", slice(0, N)
    for ground in rigs["terrains"]:
        lo = layout["offsets"][ground["name"]]*DRAWS
        yield ground["name"], slice(lo, lo+ground["sites"]*DRAWS)


def sites(rigs):
    where = []
    for g in rigs["terrains"]:
        for angle in rigs["anglesDeg"]:
            for y in g["y"]:
                for x in g["x"]:
                    where.append((g["name"], angle, round(1000*x, 6), round(1000*y, 6)))
    verify(len(where) == SITES, "placements")
    return where


def pair_stats(left, right):
    return [int((left & ~right).sum()), int((right & ~left).sum()),
            int((left & right).sum()), int((~left & ~right).sum())]


def first_row(left, right, start=0):
    diff = left ^ right
    return start+int(np.argmax(diff)) if diff.any() else start


def horizon_comparisons(history, groups):
    # Visit every row for the common end times and every possible vote count.
    votes = (history == 0).sum(axis=2, dtype=np.uint8)
    for kind in ("time", "votes"):
        for j, key in enumerate(TIMES if kind == "time" else range(1, 22)):
            support = history[:, :, j] == 0 if kind == "time" else votes >= key
            for name, sl in groups:
                for a, b in PAIRS:
                    x, y = support[a, sl], support[b, sl]
                    values = pair_stats(x, y)
                    yield [name, a, b, kind, key, len(x), *values, values[0]+values[1],
                           *divmod(first_row(x, y, sl.start), DRAWS)]


def all_pairs(data, history, groups):
    codes = data[:, :, 0]
    for name, sl in groups:
        for a, b in PAIRS:
            flags, other = history[a, sl, -1], history[b, sl, -1]
            x, y = flags == 0, other == 0
            diff = x != y
            delta = data[b, sl, 12].astype(float)-data[a, sl, 12]
            area = data[b, sl, 11].astype(float)-data[a, sl, 11]
            travel = data[b, sl, 3].astype(float)-data[a, sl, 3]
            first = first_row(x, y, sl.start)
            mask = (flags[diff] ^ other[diff])
            bits = [int(np.count_nonzero(mask & (1 << j))) for j in range(7)]
            yield [name, a, b, *PERIODS[a], *PERIODS[b], len(x), *pair_stats(x, y), int(diff.sum()),
                   int(np.count_nonzero(codes[a, sl] != codes[b, sl])), int(np.count_nonzero(flags != other)),
                   *bits, int((mask == 32).sum()), int(np.count_nonzero((flags & 95 == 0) != (other & 95 == 0))),
                   float(np.median(delta)), float(np.quantile(abs(delta), .95)), float(np.max(abs(delta))),
                   float(np.quantile(abs(area)*1e6, .95)), float(np.quantile(abs(travel)*1e3, .95)),
                   *divmod(first, DRAWS)]


def changed_examples(data, history, where):
    final = history[:, :, -1]
    for a, b in FEEDBACK:
        for i in np.flatnonzero((final[a] == 0) != (final[b] == 0)):
            site, draw = divmod(int(i), DRAWS)
            yield [site, *where[site], draw, a, b, PERIODS[a][0], "A" if final[a, i] == 0 else "B",
                   int(final[a, i]), int(final[b, i]),
                   *[float(data[k, i, j])*scale for j, scale in [(11, 1e6), (3, 1000), (12, 1)] for k in (a, b)],
                   *[int(np.count_nonzero(history[k, i] == 0)) for k in (a, b)]]


def per_placement(data, history, where):
    flags = history[:, :, -1]
    other = [2, 2, 1, 4, 3, 6, 5]
    p95 = np.quantile(data.reshape(7, SITES, DRAWS, 14)[:, :, :, [3, 12]], .95, axis=2)
    for site, place in enumerate(where):
        sl = slice(site*DRAWS, (site+1)*DRAWS)
        for j in ORDER:
            supported, ref = flags[j, sl] == 0, flags[other[j], sl] == 0
            votes = np.count_nonzero(history[j, sl] == 0, axis=1)
            yield [site, *place, j, other[j], *PERIODS[j], first_row(supported, ref),
                   int(supported.sum()), float(supported.mean()), int(np.count_nonzero(supported != ref)),
                   int(np.count_nonzero(votes >= 11)), int(np.count_nonzero(votes == 21)),
                   int(np.count_nonzero((votes > 0) & (votes < 21))), float(p95[j, site, 0])*1000,
                   float(p95[j, site, 1])]


def summarize(data, history, folder):
    old = json.loads((folder/"report.json").read_bytes())
    raw = checked(folder/"predictions.bin", old["predictionsSha256"])
    probabilities = np.frombuffer(raw, "<f4").reshape(len(old["methods"]), SITES).astype(float)
    estimates = {method: probabilities[i] for i, method in enumerate(old["methods"]) if method.startswith("Pitch")}
    verify(len(estimates) == 9, "prediction matrix")
    final = history[:, :, -1] == 0
    summary = []
    for j, (us, period) in enumerate(PERIODS):
        votes = (history[j] == 0).sum(1)
        indicators = (history[j] & 32) != 0
        target = final[j].reshape(SITES, DRAWS).mean(1)
        brier = {key: float(np.mean(prob*prob+(1-2*prob)*target)) for key, prob in estimates.items()}
        summary.append(dict(physicsUs=us, feedbackUs=period, holds=int(final[j].sum()),
                            flags=[int(np.count_nonzero(history[j, :, -1] & (1 << k))) for k in range(7)],
                            codes=np.bincount(data[j, :, 0].astype(int), minlength=4).tolist(),
                            changedAt598=int(np.count_nonzero(final[j] != (history[j, :, -2] == 0))),
                            mixed=int(np.count_nonzero((votes > 0) & (votes < 21))),
                            areaMixed=int(np.count_nonzero(indicators.any(1) & ~indicators.all(1))),
                            votes=np.bincount(votes, minlength=22).tolist(), brier=brier))
    paths = [[0, 2, 4, 6], [0, 1, 3, 5]]
    counts = [np.bincount((final[steps]*np.array([8, 4, 2, 1])[:, None]).sum(0),
                          minlength=16).tolist() for steps in paths]
    return dict(modes=summary, settings=[dict(order=v, patterns=c) for v, c in zip(paths, counts)],
                changedAnywhere=int(np.count_nonzero(np.any(final != final[0], axis=0))),
                predictionsSha256=old["predictionsSha256"])


def replay_check(data, history, folder):
    spec = json.loads((folder/"wasm.json").read_bytes())
    verify(spec["shape"] == [7, SITES, DRAWS, 14] and spec["dtype"] == "<f8"
           and spec["fields"] == list(FIELDS) and [tuple(p) for p in spec["modes"]] == PERIODS
           and spec["traces"] == SITES*7, "web run protocol")
    wasm_raw = (folder/"wasm.bin").read_bytes()
    wasm = np.frombuffer(wasm_raw, "<f8").reshape(data.shape)
    verify(np.isfinite(wasm).all(), "web run finite values")
    windows_raw = (folder/"windows.bin").read_bytes()
    tail = np.frombuffer(windows_raw, "u1").reshape(history.shape)
    verify(np.array_equal(tail[:, :, -1], wasm[:, :, 1]) and not (tail > 127).any(), "web prefixes")
    rows = []
    divergences = []
    for j, (us, period) in enumerate(PERIODS):
        diff = np.abs(data[j]-wasm[j])
        worst = []
        for k in range(2, len(FIELDS)):
            i = int(np.argmax(diff[:, k]))
            worst.append(dict(field=FIELDS[k], abs=float(diff[i, k]), site=i//DRAWS, draw=i%DRAWS,
                              native=float(data[j, i, k]), wasm=float(wasm[j, i, k])))
        changed = tail[j] != history[j]
        for i, q in zip(*np.nonzero(changed)):
            divergences.append([j, int(i//DRAWS), int(i % DRAWS), TIMES[q], int(history[j, i, q]), int(tail[j, i, q])])
        rows.append(dict(physicsUs=us, feedbackUs=period, trials=N,
                         codes=int(np.count_nonzero(diff[:, 0])), flags=int(np.count_nonzero(diff[:, 1])),
                         supported=int(np.count_nonzero((data[j, :, 1] == 0) != (wasm[j, :, 1] == 0))),
                         areaOverOneMm2=int(np.count_nonzero(diff[:, 11] > 1e-6)), worst=worst,
                         prefixMismatch=int(changed.sum())))
    env = {k: spec[k] for k in ("node", "browser", "version", "parts", "frames") if k in spec}
    if "browser" in env:
        verify(spec["study"] == STUDY and spec["site"] is None and
               spec["frames"] == SITES*sum(1+600000//us for us, _ in PERIODS), "browser coverage")
    else:
        verify("node" in env, "runtime")
    return dict(study=STUDY, **env, shape=spec["shape"], traces=spec["traces"], runs=len(PERIODS)*N,
                wasmSha256=sha(wasm_raw), windowsSha256=sha(windows_raw), modes=rows,
                differences=divergences)


PAIR_FIELDS = ["terrain", "a", "b", "physicsAUs", "feedbackAUs", "physicsBUs", "feedbackBUs",
               "trials", "onlyA", "onlyB", "both", "neither", "changed", "changedCode", "changedFlags",
               "fell", "roll", "pitch", "tilt", "limit", "triangle", "travel", "triangleOnly", "withoutTriangle",
               "medianDeltaN", "p95DeltaN", "maxDeltaN", "p95AreaDeltaMm2", "p95TravelDeltaMm", "site", "draw"]
HORIZON_FIELDS = ["terrain", "a", "b", "rule", "value", "trials", "onlyA", "onlyB", "both",
                  "neither", "changed", "site", "draw"]
EXAMPLE_FIELDS = ["site", "terrain", "yawDeg", "xMm", "yMm", "draw", "a", "b", "stepUs", "supportedBy",
                  "flagsA", "flagsB", "areaAMm2", "areaBMm2", "maxTravelAMm", "maxTravelBMm", "peakAN", "peakBN", "votesA", "votesB"]
SITE_FIELDS = ["site", "terrain", "yawDeg", "xMm", "yMm", "a", "b", "stepUs", "feedbackUs", "draw",
               "holds", "holdRate", "changed", "majority", "always", "mixed", "p95SlideMm", "p95PeakN"]


def export(folder, source, output, wasm, check, browsers=()):
    data, history, layout, rigs = decode(folder, source)
    where = sites(rigs)
    groups = list(grid_groups(rigs, layout))
    if not check:
        output.mkdir(exist_ok=True, parents=True)

    def emit(name, content):
        if check:
            verify((output/name).read_bytes() == content, name)
        else:
            (output/name).write_bytes(content)
        return sha(content)

    digests = {}
    for i, name in enumerate(FILES):
        digests[name] = emit(name, data[i].tobytes())
    raw = history.tobytes()
    zipped = gzip.compress(raw, compresslevel=8, mtime=0)
    if check:
        # Different zlib versions can serialize the same bytes differently.
        zipped = (output/"windows.bin.gz").read_bytes()
        verify(gzip.decompress(zipped) == raw, "windows.bin.gz")
    digests["windows.bin.gz"] = emit("windows.bin.gz", zipped)
    digest = sha(raw)
    files = [("pairs", PAIR_FIELDS, all_pairs(data, history, groups)),
             ("horizons", HORIZON_FIELDS, horizon_comparisons(history, groups)),
             ("switches", EXAMPLE_FIELDS, changed_examples(data, history, where)),
             ("placements", SITE_FIELDS, per_placement(data, history, where))]
    for key, columns, rows in files:
        blob = table(columns, rows)
        print(key, blob.count(b"\n")-1, flush=True)
        digests[key+".csv"] = emit(key+".csv", blob)
    info = summarize(data, history, source)
    protocol = dict(study=STUDY, engine=rigs["engine"], sourceSha256=sha((source/"layout.json").read_bytes()),
                    periods=PERIODS, ms=TIMES, modeOrder=ORDER, fields=FIELDS, dtype="<f4", shape=[SITES, DRAWS, 14],
                    historyShape=[7, SITES, DRAWS, len(TIMES)], historySha256=digest, files=digests, **info)
    emit("summary.json", encode(protocol))
    for runtime in ([wasm] if wasm else [])+list(browsers):
        result = replay_check(data, history, runtime)
        name = result.get("browser", "node")
        verify(name in ("node", "chromium", "webkit", "firefox"), "runtime name")
        if name != "node":
            spec = json.loads((runtime/"wasm.json").read_bytes())
            verify(spec["layoutSha256"] == protocol["sourceSha256"] and
                   spec["engine"] == protocol["engine"]+" WASM", "browser source")
        result.update(nativeWindowsSha256=digest, sourceSha256=protocol["sourceSha256"])
        emit("runtime.json" if name == "node" else "replay-"+name+".json", encode(result))
        print(name, result["runs"], "code changes", sum(x["codes"] for x in result["modes"]),
              "flag changes", sum(x["flags"] for x in result["modes"]), "prefix changes", len(result["differences"]))
    for entry in info["modes"]:
        print(entry["physicsUs"], entry["feedbackUs"], entry["holds"], entry["changedAt598"],
              entry["mixed"], sum(entry["votes"][11:]), entry["votes"][-1])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Output of run_g1_clocks.py")
    parser.add_argument("--source", type=Path, default=DATA)
    parser.add_argument("--output", type=Path, default=DEST)
    parser.add_argument("--wasm", type=Path, help="Output of web/run-g1-clocks.js")
    parser.add_argument("--browser", type=Path, action="append", default=[], help="One check-clocks-full.cjs output")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    export(args.folder, args.source, args.output, args.wasm, args.verify, args.browser)
