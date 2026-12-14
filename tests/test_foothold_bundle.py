import json
from pathlib import Path
import shutil
import tempfile
import unittest
import zipfile

from scripts.foothold_bundle import build_foothold_bundle
from scripts.lab_archive import ROOT
from scripts.verify_lab_downloads import verify


class FootholdArchiveTest(unittest.TestCase):
    def test_deterministic_bundle_and_corruption(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            public = ROOT/"web/public"
            data = base/"robots/foothold/data"
            shutil.copytree(public/"robots/foothold/data", data)
            src = base/"robots/g1"
            src.mkdir(parents=True)
            for file in ["g1.mjb.gz", "UNITREE-LICENSE.txt"]:
                shutil.copyfile(public/"robots/g1"/file, src/file)

            def read(name):
                return (base/name).read_bytes()

            build_foothold_bundle(base)
            reference = verify("foothold", read)
            self.assertEqual(reference["files"], 78)
            self.assertEqual(reference["runs"], 993792)
            manifest = json.loads((data/"manifest.json").read_bytes())
            self.assertEqual(manifest["training"] + manifest["validation"], 129024)
            self.assertEqual(manifest["stepMicroseconds"], [2000, 1000])
            self.assertEqual(manifest["shiftedEstimates"], 582300)
            self.assertEqual(manifest["nativeRuns"], manifest["wasmRuns"])
            files = manifest["files"]
            self.assertEqual(sum(f.get("rows", 0) for f in files), 67513)
            self.assertEqual(sum(f["group"] == "Weights" for f in files), 16)
            self.assertEqual(sum(f["group"] == "Native" for f in files), 14)
            with zipfile.ZipFile(data/reference["name"]) as z:
                self.assertEqual(z.read("models/UNITREE-LICENSE.txt"), (src/"UNITREE-LICENSE.txt").read_bytes())
                self.assertEqual(z.read("flags.bin").count(0), 258501)
                self.assertEqual(len(z.read("initial.bin")), 2588*10*8)
                self.assertEqual(len(z.read("registration.bin")), 582300*4)
            build_foothold_bundle(base)
            self.assertEqual(verify("foothold", read), reference)
            for file in ("flags.bin", "models/UNITREE-LICENSE.txt", "models/flat-fixed.mjb",
                         "records/edge-1000.bin", "weights/pitch20-17.bin", "fitting.bin",
                         "predictions.bin", "registration.bin"):
                item = data/file
                original = item.read_bytes()
                item.write_bytes(original[:-1])
                with self.assertRaisesRegex(ValueError, file):
                    build_foothold_bundle(base)
                item.write_bytes(original)
            outside = base/"extra.bin"
            (data/"flags.bin").rename(outside)
            (data/"flags.bin").symlink_to(outside)
            with self.assertRaisesRegex(ValueError, "flags.bin"):
                build_foothold_bundle(base)
