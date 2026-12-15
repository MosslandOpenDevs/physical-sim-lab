"""Regression checks for the public snapshot, ZIP and trilingual research index."""
from collections import Counter
import csv
import hashlib
import itertools
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from urllib.parse import urlsplit
from zipfile import ZipFile

from scripts.build_validation import BUNDLE, ROOT, SNAPSHOT, build_validation, publish_notes

PUBLICATION = ROOT / "research/publication/e63fb7c"


class ValidationTest(unittest.TestCase):
    def test_archive_and_offline_checks(self):
        with TemporaryDirectory() as tmp:
            output = Path(tmp)
            build_validation(output)
            archive = output / (BUNDLE + ".zip")
            sha = hashlib.sha256(archive.read_bytes()).hexdigest()
            publication = json.loads((PUBLICATION / "checks.json").read_text(encoding="utf-8"))
            published = {item["url"].split("/")[-1]: item["sha256"] for item in publication["releaseFiles"]}
            self.assertEqual(sha, published[archive.name])
            self.assertEqual((output / "SHA256SUMS").read_text(), f"{sha}  {archive.name}\n")
            self.assertEqual(json.loads((output / "archive.json").read_text()), {
                "file": archive.name, "bytes": archive.stat().st_size, "sha256": sha, "files": 28,
            })
            with ZipFile(archive) as bundle:
                entries = bundle.namelist()
                self.assertEqual(len(set(entries)), 28)
                for name in entries:
                    path = Path(name)
                    self.assertEqual(path.parts[0], BUNDLE)
                    self.assertNotIn("..", path.parts)
                    self.assertEqual(bundle.read(name), (SNAPSHOT / path.relative_to(BUNDLE)).read_bytes())
                bundle.extractall(output)
            build_validation(output / "second")
            self.assertEqual(archive.read_bytes(), (output / "second" / archive.name).read_bytes())
            package = output / BUNDLE

            def verify(*args):
                return subprocess.run([sys.executable, "-B", "verify.py", *args], cwd=package,
                                      capture_output=True, text=True, encoding="utf-8")

            result = verify("--source", str(ROOT))
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("27 SHA-256 checks passed", result.stdout)
            self.assertIn("Source records match", result.stdout)
            unexpected = package / "extra.csv"
            unexpected.write_bytes(b"surprise")
            self.assertIn("File list mismatch", verify().stderr)
            unexpected.unlink()
            readings = package / "evidence/readings.json"
            readings.write_bytes(readings.read_bytes().replace(b"4502", b"4500", 1))
            changed = verify()
            self.assertNotEqual(changed.returncode, 0)
            self.assertIn("Changed file evidence/readings.json", changed.stderr)

    def test_publication_tables(self):
        record = json.loads((PUBLICATION / "checks.json").read_text(encoding="utf-8"))
        self.assertEqual(set(record["browsers"]), {"chromium", "firefox", "webkit"})
        for key, field, count in (("localSite", "route", 4248), ("liveResearch", "experiment", 216)):
            table = record[key]
            path = PUBLICATION / table["file"]
            self.assertEqual(path.stat().st_size, table["bytes"])
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), table["sha256"])
            with path.open(encoding="utf-8", newline="") as fp:
                rows = list(csv.DictReader(fp))
            self.assertEqual(len(rows), count)
            self.assertEqual(table["rows"], count)
            cases = {r[field] for r in rows}
            target = set(itertools.product(record["browsers"], cases, record["widthsPx"],
                                           record["languages"], record["themes"]))
            observed = {(r["engine"], r[field], int(r["widthPx"]), r["language"], r["theme"]) for r in rows}
            self.assertEqual(observed, target)
            self.assertEqual(len(observed), count)
            for row in rows:
                self.assertEqual((row["violations"], row["overflowPx"]), ("0", "0"))
                if field == "experiment":
                    self.assertEqual(row["reading"], row["experiment"] + "-default")
                    self.assertEqual(len(table["readings"][row["reading"]]), 2)
                else:
                    self.assertGreater(int(row["rulesPassed"]), 0)

    def test_public_notes_and_roadmap(self):
        with TemporaryDirectory() as tmp:
            publish_notes(Path(tmp))
            library = json.loads((Path(tmp) / "library.json").read_text(encoding="utf-8"))
        entries = library["entries"]
        self.assertEqual(len(entries), 15)
        self.assertEqual(len({row["slug"] for row in entries}), 15)
        self.assertEqual(Counter(row["stage"] for row in entries), dict(design=3, follow=4, explore=8))
        self.assertEqual(Counter(row["robot"] for row in entries), dict(G1=8, FR3=7))
        for i, row in enumerate(entries, 1):
            self.assertTrue(row["slug"].startswith(f"{i:02d}-"))
            route = urlsplit(row["route"])
            self.assertFalse(route.scheme or route.netloc or route.path.startswith("/"))
            page = ROOT / "web/public" / route.path / "index.html"
            self.assertTrue(page.is_file(), row["route"])
            if route.fragment:
                self.assertIn(f'id="{route.fragment}"', page.read_text(encoding="utf-8"))
            self.assertEqual(set(row["copy"]), {"en", "ko", "ja"})
            for copy in row["copy"].values():
                self.assertEqual(set(copy), {"title", "method", "result", "limit"})
                self.assertTrue(all(v.strip() for v in copy.values()))
        self.assertEqual(set(library["roadmap"]), {"en", "ko", "ja"})
        for plan in library["roadmap"].values():
            self.assertEqual(len(plan["items"]), 4)
            self.assertTrue(all(item["criterion"] for item in plan["items"]))


if __name__ == "__main__":
    unittest.main()
