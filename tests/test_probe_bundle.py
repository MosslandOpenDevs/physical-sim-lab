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
        self.check_bundle("probe", 69360, 1734, 23, 24, 2023,
                          ("Snapshot", "Dwell", "Axial", "Sweep"))

    def test_scheduled_probe_archive_and_slices(self):
        self.check_bundle("transfer", 51200, 1024, 29, 16, 2048,
                          ("Wrench", "WrenchMix", "Joints", "JointsMix", "Fusion", "FusionMix"))

    def check_bundle(self, experiment, runs, fixtures, n_files, n_slices, n_rows, models):
        timed = experiment == "transfer"
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp)
            public = ROOT / "web/public"
            probe = output / "lab" / experiment
            data = probe / "data"
            shutil.copytree(public / "lab" / experiment / "data", data)
            assets = output / "robots/assets"
            assets.mkdir(parents=True)
            shutil.copyfile(public / "robots/assets/fr3-probe.mjb", assets / "fr3-probe.mjb")
            build_probe_bundle(output, timed=timed)
            archive = data / f"fr3-{experiment}.zip"
            digest = sha(archive.read_bytes())
            self.assertEqual(digest, (data / "SHA256SUMS").read_text().split()[0])
            with zipfile.ZipFile(archive) as package:
                self.assertIsNone(package.testzip())
                manifest = json.loads(package.read("manifest.json"))
                self.assertEqual(manifest["runs"], runs)
                self.assertEqual(manifest["fixtures"], fixtures)
                self.assertEqual(len(manifest["files"]), n_files)
                if timed:
                    self.assertEqual(manifest["singleSeedStepUs"], 250)
                    self.assertEqual(manifest["primaryStepUs"], 250)
                    summary = json.loads(package.read("overview.json"))
                    for us, name in TABLES.items():
                        sheet = list(csv.DictReader(package.read(name).decode().splitlines()))
                        self.assertEqual(summary[str(us)]["n"], fixtures)
                        for variant, pair in summary[str(us)]["pairs"].items():
                            for regime, suffix in [("fixed", ""), ("mixed", "Mix")]:
                                count = sum(r["held"] == "true" for r in sheet if r["controller"] == variant + suffix)
                                self.assertEqual(pair[regime], count)
                            self.assertEqual(pair["fixed"], pair["onlyFixed"] + pair["both"])
                            self.assertEqual(pair["mixed"], pair["onlyMixed"] + pair["both"])
                            self.assertEqual(pair["fixed"] + pair["onlyMixed"] + pair["neither"], fixtures)
                for item in manifest["files"]:
                    payload = package.read(item["path"])
                    self.assertEqual(item["sha256"], sha(payload))
                    self.assertEqual(item["bytes"], len(payload))
                    if "rows" in item:
                        self.assertEqual(item["rows"], len(payload.splitlines()) - 1)
            slices = list((probe / "slices").glob("*.csv"))
            self.assertEqual(len(slices), n_slices)
            for path in slices:
                gap, time, step = map(int, path.stem.split("-"))
                bit = 1 << list(TABLES).index(step)
                with path.open() as stream:
                    rows = list(csv.DictReader(stream))
                self.assertEqual(len(rows), n_rows)
                for row in rows:
                    self.assertEqual(gap, float(row["clearanceMm"]) * (1000 if timed else 100))
                    self.assertEqual(time, int(row["timeMs"]))
                    self.assertEqual(bool(int(row["stepMask"]) & bit), row["held"] == "true")
                    if row["controller"] in models:
                        self.assertIn(int(row["votes"]), range(4))
                    else:
                        self.assertEqual(row["votes"], "")
            build_probe_bundle(output, timed=timed)
            self.assertEqual(sha(archive.read_bytes()), digest)
            (data / "windows.bin").write_bytes(b"incomplete")
            with self.assertRaisesRegex(ValueError, "Hash mismatch for windows.bin"):
                build_probe_bundle(output, timed=timed)
