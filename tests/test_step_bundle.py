import json
import shutil
import tempfile
import unittest
from pathlib import Path

from scripts.lab_archive import ROOT, sha
from scripts.step_bundle import build_step_bundle
from scripts.verify_lab_downloads import verify


class StepBundleTest(unittest.TestCase):
    def test_paired_study_and_replay_slices(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp)
            public = ROOT / "web/public"
            folder = output / "lab/step"
            data = folder / "data"
            shutil.copytree(public / "lab/step/data", data)
            for name in ["robots/assets/fr3-probe.mjb", "lab/transfer/data/fixtures.csv",
                         "lab/transfer/data/windows.bin"]:
                (output/name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(public/name, output/name)
            build_step_bundle(output)

            def read(path):
                return (output / path).read_bytes()

            archive = verify("step", read)
            self.assertEqual(archive["runs"], 50176)
            self.assertEqual(archive["files"], 27)
            meta = json.loads((data/"manifest.json").read_text())
            self.assertEqual(meta["nativeRuns"], meta["runs"])
            self.assertEqual(meta["stepMicroseconds"], [250, 2000])
            self.assertEqual(sum(i.get("rows", 0) for i in meta["files"]), 101376)
            info = meta["slices"]
            self.assertEqual(info["size"], 8)
            self.assertEqual(len(info["sha256"]), 128)
            for n, expected in enumerate(info["sha256"]):
                raw = (folder/f"slices/{n}.json").read_bytes()
                self.assertEqual(sha(raw), expected)
                cells = json.loads(raw)
                self.assertEqual(len(cells), 8)
                for cell in cells:
                    self.assertEqual(len(cell), 49)
                    self.assertNotIn("frozen/Repeat", cell)
                    self.assertNotIn("frozen/Oracle", cell)
                    for a, b in cell.values():
                        self.assertEqual(len(a), len(info["browser"]))
                        self.assertEqual(len(b), len(info["native"]))
            build_step_bundle(output)
            self.assertEqual(verify("step", read), archive)
            for name in ("evaluation.bin", "native/frozen.csv", "hold.bin", "mean-17.bin"):
                original = (data/name).read_bytes()
                (data/name).write_bytes(original[:-1])
                with self.assertRaisesRegex(ValueError, name):
                    build_step_bundle(output)
                (data/name).write_bytes(original)
