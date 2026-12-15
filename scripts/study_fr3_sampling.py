"""Post-hoc resolution check. Integrate the saved commands and read EVERY physics step.

Use the frozen reference shift from the primary data, with the same arm
controller and fixed 2 ms clock. No model selection or refitting here.
"""
import argparse
import csv
import multiprocessing as mp
from collections import defaultdict
from pathlib import Path
from time import perf_counter

import mujoco as mj
import numpy as np
import torch

from shape_physics import Socket, contact, envelope
from shape_protocol import N, SITE, SPEC, sha, stamp, write_json


class Instrument(Socket):
    def __init__(self, us):
        super().__init__(us)
        ticks = self.substeps*N
        n = self.substeps*100
        self.dense_force = np.zeros(ticks)
        self.dense_active = np.zeros(ticks, dtype=bool)
        self.dense_wrist = np.zeros(ticks)
        self.dense_center = np.zeros((n+1, 3))
        self.dense_rotation = np.zeros((n+1, 3, 3))

    def tick(self, d, commands, start, bias):
        # Duplicate the instrumentation in a separate roll-out. Update the bias
        # on the FIRST substep only. Do not call mj_forward between substeps.
        m, n = self.m, self.substeps
        for i, ctrl in enumerate(commands, start):
            d.ctrl[:] = ctrl
            d.qfrc_applied[:] = bias
            self.q[i] = d.qpos
            self.vel[i] = d.qvel
            self.target[i] = ctrl
            for j in range(n):
                k = i*n+j
                mj.mj_step(m, d)
                if not j:
                    bias[:] = d.qfrc_bias
                    self.centres[i] = d.geom_xpos[self.plug]
                    self.bases[i] = d.geom_xmat[self.plug].reshape(3, 3)
                    self.wrench[i] = d.sensordata
                self.dense_active[k], self.dense_force[k] = (
                    contact(m, d, self.plug, self.walls, self.contact_force) if d.ncon else (False, 0.))
                v = d.sensordata
                a, b, c = v[0]-self.tare[0], v[1]-self.tare[1], v[2]-self.tare[2]
                self.dense_wrist[k] = (a*a+b*b+c*c)**.5
                if not j:
                    self.active[i], self.load[i] = self.dense_active[k], self.dense_force[k]
                if i >= 1900:
                    self.dense_center[k-1900*n] = d.geom_xpos[self.plug]
                    self.dense_rotation[k-1900*n] = d.geom_xmat[self.plug].reshape(3, 3)

    def dense(self, row):
        result = self.finish((float(row["shiftXmm"]), float(row["shiftYmm"])))
        if any(result[k] != row[k] for k in ["outcome"]):
            raise ValueError("Control-rate label changed " + row["id"])
        for name, value in result.items():
            if value is None:
                assert not row[name]
            elif name != "outcome":
                assert abs(value-float(row[name])) < 1e-7, (row["id"], name, value, row[name])
        self.dense_center[-1] = self.centres[N]
        self.dense_rotation[-1] = self.bases[N]
        center = (self.dense_center-self.origin) @ self.rotation*1000
        rotation = self.rotation.T @ self.dense_rotation
        z = center[:, 2] + rotation[:, 2, 2]*20
        gap = envelope(center, rotation, self.normals, self.half)
        np.testing.assert_allclose(z[::self.substeps], self.depth[1900:], atol=1e-11, rtol=0)
        np.testing.assert_allclose(gap[::self.substeps], self.gap[1900:], atol=1e-11, rtol=0, equal_nan=True)
        n = int(((z >= 24) & (gap >= 0)).sum())
        first = np.flatnonzero(self.dense_active)
        peak = int(np.argmax(self.dense_force))
        held = int(n == len(z))
        assert held <= int(row["outcome"] == "held")
        return dict(id=row["id"], packet=row["packet"], integrationUs=self.us,
                    minDepthMm=self.depth[1900:].min(), minGapMm=result["holdGapMm"],
                    denseDepthMm=z.min(), denseGapMm=gap.min() if np.isfinite(gap).all() else None,
                    samples=len(z), denseSeated=n, denseHeld=held,
                    firstUs=int(first[0])*self.us if len(first) else None,
                    peakUs=peak*self.us if self.dense_force[peak] else None,
                    wallPeakN=self.dense_force[peak], wristPeakN=self.dense_wrist.max(),
                    impulseNs=self.dense_force.sum()*self.us/1e6)


engines = {}


def group(rows):
    torch.set_num_threads(1)
    base = rows[0]
    us = int(base["integrationUs"])
    if us not in engines:
        engines[us] = Instrument(us)
    rig = engines[us]
    rig.observe(base["family"], float(base["clearanceMm"]), float(base["xMm"]), 0, base["path"])
    return [rig.dense(r) for r in rows]


def observe(folder, workers, limit):
    source = SITE/"data"
    groups = defaultdict(list)
    for name in ["runs.csv", "references.csv"]:
        with (source/name).open(encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f):
                groups[int(r["packet"])].append(r)
    assert len(groups) == 216 and all(len(g) == 26 for g in groups.values())
    folder.mkdir(parents=True)
    path = folder/"sampling.csv"
    start = perf_counter()
    count = 0
    with path.open("x", encoding="utf-8", newline="") as f, mp.get_context("spawn").Pool(workers) as pool:
        for i, rows in enumerate(pool.imap(group, list(groups.values())[:limit])):
            if not i:
                writer = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
                writer.writeheader()
            writer.writerows(rows)
            count += len(rows)
            if i % 9 == 0:
                print(i+1, count, round(perf_counter()-start, 1), flush=True)
    if not limit:
        assert count == 5616
        write_json(folder/"sampling.json", dict(
            **stamp(), analysis="Post-hoc time resolution audit", rows=count, trialsAdded=0,
            commandSource={k: sha((source/k).read_bytes()) for k in ["runs.csv", "references.csv"]},
            controlMs=SPEC["controlMs"], samplingSha256=sha(path.read_bytes())))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--limit", type=int, help="Test only the first N settings")
    args = parser.parse_args()
    observe(args.output, args.workers, args.limit)
