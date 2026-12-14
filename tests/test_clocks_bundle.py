import gzip
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
import zipfile

from scripts.clocks_bundle import build_clocks_bundle, PERIODS
from scripts.foothold_bundle import build_foothold_bundle
from scripts.lab_archive import ROOT, sha
from scripts.verify_lab_downloads import verify

PUBLIC = ROOT/"web/public"
FOOT = PUBLIC/"robots/foothold"
CLOCKS = FOOT/"clocks/data"


class TimingStudyTest(unittest.TestCase):
    def test_archive_replay_and_corruption(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            foot = base/"robots/foothold"
            data = foot/"clocks/data"
            shutil.copytree(FOOT/"data", foot/"data")
            shutil.copytree(CLOCKS, data)
            src = base/"robots/g1"
            src.mkdir(parents=True)
            for name in ["g1.mjb.gz", "UNITREE-LICENSE.txt"]:
                shutil.copyfile(PUBLIC/"robots/g1"/name, src/name)

            def read(name):
                return (base/name).read_bytes()

            build_foothold_bundle(base)
            build_clocks_bundle(base)
            reference = verify("clocks", read)
            self.assertEqual(reference["files"], 40)
            self.assertEqual(reference["runs"], 869568)
            with zipfile.ZipFile(data/reference["name"]) as z:
                manifest = json.loads(z.read("manifest.json"))
                self.assertEqual(manifest["observations"], 18260928)
                self.assertEqual(manifest["runs"] - manifest["originalRuns"], 621120)
                self.assertEqual(sum(f.get("rows", 0) for f in manifest["files"]), 31881)
                self.assertEqual(manifest["periods"], PERIODS)
                self.assertEqual(z.read("source/models/UNITREE-LICENSE.txt"), (src/"UNITREE-LICENSE.txt").read_bytes())
                self.assertEqual(manifest["rounding"]["chromium"]["changedVerdict"], [46, 40])
                self.assertEqual(manifest["rounding"]["webkit"]["changedVerdict"], [61, 59])
                self.assertEqual(manifest["comparison"]["node"]["supported"], 1)
                self.assertEqual(manifest["comparison"]["webkit"]["prefixMismatch"], 0)
                self.assertEqual(len(gzip.decompress(z.read("windows.bin.gz"))), manifest["observations"])
            build_clocks_bundle(base)
            self.assertEqual(verify("clocks", read), reference)
            for name in ("physics-250-feedback-250.bin", "switches.csv", "windows.bin.gz"):
                path = data/name
                original = path.read_bytes()
                path.write_bytes(original[:-1])
                with self.assertRaisesRegex(ValueError, name):
                    build_clocks_bundle(base)
                path.write_bytes(original)
            for name in ("rounding-webkit.json", "replay-chromium.json"):
                path = data/name
                original = path.read_bytes()
                altered = json.loads(original)
                if "rounding" in name:
                    row = altered["rows"][4]
                    row["trials"][0]["adjusted"] = row["value"]
                else:
                    altered["windowsSha256"] = sha(b"other observations")
                path.write_text(json.dumps(altered))
                with self.assertRaisesRegex(ValueError, name):
                    build_clocks_bundle(base)
                path.write_bytes(original)
            origin = foot/"data/records/flat-1000.bin"
            origin.write_bytes(origin.read_bytes()[:-1])
            with self.assertRaisesRegex(ValueError, "original records"):
                build_clocks_bundle(base)

    @unittest.skipUnless(sys.platform in ("darwin", "linux") and shutil.which("c++"),
                         "Native test needs a C++17 compiler on macOS or Linux")
    def test_native_feedback_holds_and_prefixes(self):
        import numpy as np
        from scripts.g1_foothold import native_compiler, run

        spec = json.loads((FOOT/"data/rigs.json").read_bytes())
        initial = np.fromfile(FOOT/"data/initial.bin", dtype="<f8").reshape(2588, 10)
        history = np.frombuffer(gzip.decompress((CLOCKS/"windows.bin.gz").read_bytes()),
                                dtype=np.uint8).reshape(7, 2588, 48, 21)

        # Include the A-only, B-only, travel-limit and cross-runtime cases.
        # In the last one we require internal agreement and preserve the
        # possibility of a different set of contacts on another platform.
        probes = [("flat", 0, 0), ("tiles", 1879, 13), ("rail", 343, 24),
                  ("edge", 13, 23), ("tiles", 1947, 4)]
        with tempfile.TemporaryDirectory() as tmp:
            exe = Path(tmp)/"g1-clocks"
            native_compiler(exe)
            for terrain, site, draw in probes:
                path = FOOT/f"data/models/{terrain}-ankle.mjb"
                row = np.r_[initial[site], spec["draws"][draw]][None, :]
                for mode, (us, feedback) in enumerate(PERIODS):
                    with self.subTest(site=site, mode=mode):
                        args = (exe, path, us/1e6, True, row)
                        held = us != feedback
                        plain = run(*args, hold_2ms=held)
                        sampled = run(*args, hold_2ms=held, tail=True)
                        np.testing.assert_array_equal(sampled[:, :14], plain)
                        self.assertEqual(sampled[0, -1], plain[0, 1])
                        self.assertEqual(bool(int(plain[0, 1]) & 32), plain[0, 11] < 1e-6)
                        if (site, mode) == (1947, 4):
                            self.assertIn(plain[0, 1], [0, 32])
                        else:
                            np.testing.assert_array_equal(sampled[0, 14:], history[mode, site, draw])
