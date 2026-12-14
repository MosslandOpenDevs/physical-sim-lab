import gzip
import json
import shutil
import tempfile
import unittest
from pathlib import Path

from scripts.g1_bundle import build_g1_bundle
from scripts.lab_archive import ROOT
from scripts.verify_lab_downloads import verify


class G1BundleTest(unittest.TestCase):
    def test_walking_data_and_native_checks(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp)
            public = ROOT / "web/public"
            folder = output / "robots/balance"
            shutil.copytree(public / "robots/balance", folder)
            g1 = output / "robots/g1"
            g1.mkdir()
            for name in ("policy.f32", "g1.mjb.gz"):
                shutil.copyfile(public / "robots/g1" / name, g1 / name)
            build_g1_bundle(output)

            def read(path):
                return (output / path).read_bytes()

            verified = verify("balance", read)
            self.assertEqual(verified["rows"], 20484)
            self.assertEqual(verified["files"], 10)
            meta = json.loads((folder / "manifest.json").read_text())
            self.assertEqual(meta["fixtures"], 4096)
            self.assertEqual(meta["referenceRows"], 4)
            self.assertEqual(meta["stepMicroseconds"], [2000, 1000, 500, 250])
            self.assertEqual([x["rows"] for x in meta["files"] if "rows" in x], [4096]+[4097]*4)
            build_g1_bundle(output)
            self.assertEqual(verify("balance", read), verified)

            files = [("sweep.csv", "sweep hash"), ("native/dt-500us.csv", "native table"),
                     ("feedback.json", "feedback summary"), ("feedback/motion.bin.gz", "motion data")]
            for name, error in files:
                original = (folder / name).read_bytes()
                bad = gzip.compress(b"invalid") if name.endswith(".gz") else original.replace(b"0", b"1", 1)
                (folder / name).write_bytes(bad)
                with self.assertRaisesRegex(ValueError, error):
                    build_g1_bundle(output)
                (folder / name).write_bytes(original)
            (g1 / "policy.f32").write_bytes(b"wrong weights")
            with self.assertRaisesRegex(ValueError, "policy hash"):
                build_g1_bundle(output)
            with self.assertRaisesRegex(ValueError, "differs from checkout"):
                verify("balance", read)
