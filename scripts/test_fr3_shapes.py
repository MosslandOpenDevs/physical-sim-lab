"""Unit and native integration checks. Run with python scripts/test_fr3_shapes.py."""
import csv
import json
import unittest
from itertools import product

import numpy as np

from fr3_step_runtime import CORNERS, EDGES, clipped_margins
from shape_physics import Socket, aperture, envelope, final_duration, label
from shape_policy import features, load_policies
from shape_protocol import (FAMILIES, SITE, SPEC, WINDOW, fixtures, model_name, verify_design)
from train_fr3_shapes import read_teachers


def slow_clip(xyz, rotation, normals, half):
    points = xyz+CORNERS @ rotation.T
    inside = [p for p in points if 0 <= p[2] <= 30]
    for a, b in EDGES:
        p, q = points[a], points[b]
        for z in (0, 30):
            if min(p[2], q[2]) < z < max(p[2], q[2]):
                inside.append(p+(q-p)*((z-p[2])/(q[2]-p[2])))
    return min((w-abs(n @ x[:2]) for x in inside for n, w in zip(normals, half)), default=np.nan)


class Geometry(unittest.TestCase):
    def test_design(self):
        self.assertEqual(verify_design(), (6144, 54))
        self.assertEqual((WINDOW.start*2, WINDOW[-1]*2, len(WINDOW)), (1880, 2120, 25))

    def test_placed(self):
        for family, c, x, _ in fixtures():
            normals, half = aperture(family, c)
            z = np.array([-20.001, -20, 0, 25, 50, 50.001])
            centers = np.column_stack((np.full_like(z, x), z*0, z))
            v = envelope(centers, np.array([np.eye(3)]*len(z)), normals, half)
            self.assertTrue(np.isnan(v[[0, -1]]).all())
            np.testing.assert_allclose(v[1:-1], c-abs(x)*(2**-.5 if family == "diamond" else 1), atol=1e-10)

    def test_oriented(self):
        rng = np.random.default_rng(1731)
        centres = rng.uniform((-3, -3, -24), (3, 3, 54), size=(97, 3))
        rot = np.linalg.qr(rng.normal(size=(97, 3, 3)))[0]
        for f, c in product(FAMILIES, SPEC["clearancesMm"]):
            n, half = aperture(f, c)
            a = envelope(centres, rot, n, half)
            b = np.array([slow_clip(x, r, n, half) for x, r in zip(centres, rot)])
            np.testing.assert_allclose(a, b, rtol=0, atol=1e-12, equal_nan=True)
            if f == "square":
                other = clipped_margins(centres, rot, c)
                np.testing.assert_allclose(a, np.where(np.isfinite(other), other, np.nan),
                                           atol=1e-12, rtol=0, equal_nan=True)

    def test_hold(self):
        ok = np.ones(2001, dtype=bool)
        depth, gap = np.full(2001, 24.), np.zeros(2001)
        for i, expected, outcome in [(1899, 200, "held"), (1900, 198, "late"), (1999, 0, "late")]:
            ok[i] = False
            self.assertEqual(final_duration(ok), expected)
            self.assertEqual(label(depth, gap, ok), outcome)
        ok[-1] = False
        gap[-1] = -1e-12
        self.assertEqual(label(depth, gap, ok), "interference")
        gap[-1] = np.nan
        self.assertEqual(label(depth, gap, ok), "outside")
        depth[-1] = 23.9999
        self.assertEqual(label(depth, gap, ok), "shallow")


class Inputs(unittest.TestCase):
    def test_boundary(self):
        x = np.arange(500).reshape(25, 20)
        y = x.copy()
        y[:, :6] = -400
        ref = features(x, "joints")
        np.testing.assert_array_equal(ref, features(y, "joints", 50))
        self.assertFalse(ref.reshape(25, 20)[:, :6].any())
        frozen = features(x, "both", 50).reshape(25, 20)
        np.testing.assert_array_equal(frozen[:20], x[:20])
        np.testing.assert_array_equal(frozen[:, 6:], x[:, 6:])
        np.testing.assert_array_equal(frozen[20:, :6], np.tile(x[19, :6], (5, 1)))
        np.testing.assert_array_equal(features(x, "both"), np.arange(500))
        with self.assertRaises(ValueError):
            features(x, "both", 60)
        with self.assertRaises(ValueError):
            features(x[:, :18], "both")

    def test_inputs_fit_and_export(self):
        rows, x, y, files = read_teachers(SITE/"teachers")
        models = load_policies(SITE/"fits")
        fits = json.loads((SITE/"fits/fits.json").read_text(encoding="utf-8"))
        self.assertEqual(fits["inputFiles"], files)
        for key, policy in models.items():
            family, demo, signals, _ = key.split("-")
            idx = [i for i, r in enumerate(rows) if r["family"] != family and r["demo"] == demo]
            self.assertEqual(len(idx), 2048)
            train = features(x[idx], signals)
            np.testing.assert_array_equal(policy.mean, train.mean(axis=0, dtype=float).astype("f4"))
            with self.subTest(model=key):
                pred = policy.predict(x[idx])
                self.assertAlmostEqual(np.mean((pred-y[idx])**2), fits["policies"][key]["trainingMseMm2"], places=8)


class Native(unittest.TestCase):
    def test_known_and_unknown(self):
        rig = Socket(250)
        with (SITE/"data/runs.csv").open(encoding="utf-8", newline="") as f:
            first = list(csv.DictReader(f))[:1296]
        policies = load_policies(SITE/"fits")
        packets = np.fromfile(SITE/"data/packets.f32", dtype="<f4").reshape(216, 25, 20)
        for f, c, x in [("square", .4, .8), ("diamond", .4, .8), ("skew", .7, -1.6), ("skew", .7, 1.6)]:
            signal = rig.observe(f, c, x, 0, "probe")
            row = next(r for r in first if r["family"] == f and float(r["clearanceMm"]) == c
                       and float(r["xMm"]) == x and r["policy"] == model_name(f, "probe", "both", 17))
            # Keep cross-machine float checks separate from byte integrity.
            np.testing.assert_allclose(signal, packets[int(row["packet"])], atol=2e-4, rtol=3e-5)
            self.assertEqual(rig.finish((-x, 0))["outcome"], "held")
            rig.check_clock()
            self.assertEqual(rig.finish((0, 0))["firstContactMs"], int(row["firstContactMs"]))
            result = rig.finish(policies[row["policy"]].predict(signal))
            self.assertEqual(result["outcome"], row["outcome"])
            self.assertAlmostEqual(result["peakContactN"], float(row["peakContactN"]), places=2)
            rig.check_clock()
        with self.assertRaises(ValueError):
            rig.finish([5.1, 0])


if __name__ == "__main__":
    unittest.main()
