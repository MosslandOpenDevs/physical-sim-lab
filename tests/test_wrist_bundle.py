import json
import shutil
import tempfile
import unittest
from pathlib import Path

from scripts.fr3_wrist_kit import kit_data
from scripts.lab_archive import ROOT, sha
from scripts.verify_lab_downloads import verify
from scripts.wrist_bundle import build_wrist_bundle


class WristBundleTest(unittest.TestCase):
    def test_packaged_protocol_and_exercise(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp)
            public = ROOT / "web/public"
            folder = output / "lab/wrist"
            data = folder / "data"
            shutil.copytree(public / "lab/wrist/data", data)
            for name in ["robots/assets/fr3-probe.mjb", "lab/transfer/data/fixtures.csv",
                         "lab/transfer/data/windows.bin", "lab/transfer/data/observations.json",
                         "lab/step/data/grid.csv", "lab/step/data/evaluation.json", "lab/step/data/evaluation.bin"]:
                (output/name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(public/name, output/name)
            build_wrist_bundle(output)

            def read(path):
                return (output/path).read_bytes()

            archive = verify("wrist", read)
            self.assertEqual(archive["runs"], 145408)
            self.assertEqual(archive["files"], 42)
            meta = json.loads((data/"manifest.json").read_text())
            self.assertEqual(meta["stepMicroseconds"], [250])
            self.assertEqual(meta["restoredIndices"], list(range(20, 25)))
            self.assertEqual(sum(item.get("rows", 0) for item in meta["files"]), meta["runs"])
            self.assertEqual(sum("rows" in f for f in meta["files"]), 20)
            self.assertEqual(sum(f["group"] == "Weights" for f in meta["files"]), 12)
            samples = kit_data(output/"lab")
            self.assertEqual(len(samples["train.f32"]), 4608*153*4)
            self.assertEqual(len(samples["inputs.f32"]), 1024*151*4)
            self.assertEqual(sha(samples["inputs.f32"]), json.loads((data/"ridge.json").read_text())["inputs"])
            info = meta["slices"]
            self.assertEqual(info["size"], 8)
            self.assertEqual(len(info["sha256"]), 128)
            for n, expected in enumerate(info["sha256"]):
                raw = (folder/f"slices/{n}.json").read_bytes()
                self.assertEqual(sha(raw), expected)
                cells = json.loads(raw)
                self.assertEqual(len(cells), 8)
                for cell in cells:
                    self.assertEqual(len(cell), 142)
                    self.assertIn("tail/Ridge", cell)
                    self.assertIn("end120/AttentionBurst-37", cell)
                    self.assertIn("restore/23/Attention-1731", cell)
                    self.assertNotIn("restore/22/Dense-17", cell)
                    self.assertNotIn("end10/Dense-37", cell)
                    self.assertTrue(all(len(row) == len(info["columns"]) for row in cell.values()))
            build_wrist_bundle(output)
            self.assertEqual(verify("wrist", read), archive)
            for name in ("pooling.bin", "duration/60ms.csv", "restore/23.csv", "ridge.json",
                         "tail.csv", "attentionburst-37.bin"):
                original = (data/name).read_bytes()
                (data/name).write_bytes(original[:-1])
                with self.assertRaisesRegex(ValueError, name):
                    build_wrist_bundle(output)
                (data/name).write_bytes(original)
