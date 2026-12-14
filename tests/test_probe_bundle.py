import csv
import json
import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path

from scripts.probe_bundle import ROOT, TABLES, build_probe_bundle, sha


class ProbeBundleTest(unittest.TestCase):
    def test_hashes_and_browser_slices(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp)
            public = ROOT / "web/public"
            probe = output / "lab/probe"
            data = probe / "data"
            shutil.copytree(public / "lab/probe/data", data)
            assets = output / "robots/assets"
            assets.mkdir(parents=True)
            shutil.copyfile(public / "robots/assets/fr3-probe.mjb", assets / "fr3-probe.mjb")
            build_probe_bundle(output)
            archive = data / "fr3-probe.zip"
            digest = sha(archive.read_bytes())
            self.assertEqual(digest, (data / "SHA256SUMS").read_text().split()[0])
            with zipfile.ZipFile(archive) as package:
                self.assertIsNone(package.testzip())
                manifest = json.loads(package.read("manifest.json"))
                self.assertEqual(manifest["runs"], 69360)
                self.assertEqual(manifest["fixtures"], 1734)
                self.assertEqual(len(manifest["files"]), 23)
                for item in manifest["files"]:
                    payload = package.read(item["path"])
                    self.assertEqual(item["sha256"], sha(payload))
                    self.assertEqual(item["bytes"], len(payload))
                    if "rows" in item:
                        self.assertEqual(item["rows"], len(payload.splitlines()) - 1)
            slices = list((probe / "slices").glob("*.csv"))
            self.assertEqual(len(slices), 24)
            for path in slices:
                gap, time, step = map(int, path.stem.split("-"))
                bit = 1 << list(TABLES).index(step)
                with path.open() as stream:
                    rows = list(csv.DictReader(stream))
                self.assertEqual(len(rows), 2023)
                for row in rows:
                    self.assertEqual(gap, float(row["clearanceMm"]) * 100)
                    self.assertEqual(time, int(row["timeMs"]))
                    self.assertEqual(bool(int(row["stepMask"]) & bit), row["held"] == "true")
                    if row["controller"] in ("Snapshot", "Dwell", "Axial", "Sweep"):
                        self.assertIn(int(row["votes"]), range(4))
                    else:
                        self.assertEqual(row["votes"], "")
            build_probe_bundle(output)
            self.assertEqual(sha(archive.read_bytes()), digest)
            (data / "windows.bin").write_bytes(b"incomplete")
            with self.assertRaisesRegex(ValueError, "Hash mismatch for windows.bin"):
                build_probe_bundle(output)
