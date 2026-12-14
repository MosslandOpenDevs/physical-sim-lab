import hashlib
import json
import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path

from scripts.build_cable_site import ROOT, build_research_bundle


class ResearchBundleTest(unittest.TestCase):
    def test_bundle_contents_and_determinism(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp)
            public = ROOT / "web/public"
            shutil.copytree(public / "lab", output / "lab")
            assets = output / "robots/assets"
            assets.mkdir(parents=True)
            shutil.copyfile(public / "robots/assets/fr3-socket.mjb", assets / "fr3-socket.mjb")
            build_research_bundle(output)
            data = output / "lab/data"
            archive = data / "fr3-research.zip"
            digest = hashlib.sha256(archive.read_bytes()).hexdigest()
            self.assertEqual(digest, (data / "SHA256SUMS").read_text().split()[0])
            with zipfile.ZipFile(archive) as package:
                self.assertIsNone(package.testzip())
                self.assertEqual(package.read("manifest.json"), (data / "manifest.json").read_bytes())
                manifest = json.loads(package.read("manifest.json"))
                self.assertEqual(manifest["rows"], 16605)
                self.assertEqual(len(manifest["files"]), 17)
                self.assertEqual(len(package.namelist()), 20)
                for record in manifest["files"]:
                    content = package.read(record["path"])
                    self.assertEqual(content, (public / "lab" / record["path"]).read_bytes())
                    self.assertEqual(len(content), record["bytes"])
                    self.assertEqual(hashlib.sha256(content).hexdigest(), record["sha256"])
                    if "rows" in record:
                        self.assertEqual(len(content.splitlines()), record["rows"] + 1)
            build_research_bundle(output)
            self.assertEqual(hashlib.sha256(archive.read_bytes()).hexdigest(), digest)
            (output / "lab/feedback/train.csv").write_text("invalid\n")
            with self.assertRaisesRegex(ValueError, "Training data hash mismatch"):
                build_research_bundle(output)
