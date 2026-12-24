"""Checks for the class material generator. No Jupyter package or web access."""
import hashlib
import io
import json
import re
import subprocess
import sys
import unittest
import zipfile
from http.server import BaseHTTPRequestHandler
from unittest.mock import Mock, patch

from scripts.build_classroom import archive, manifest, offline_index
from scripts.classroom_handouts import LANGS, NAMES, guide, notebook
from scripts.lab_archive import ROOT
from teaching.go2.serve import WorkshopServer

PUBLIC = ROOT / "web/public"
TABLES = {name: (PUBLIC/"robots/landing-grid/data"/(name+".csv")).read_bytes() for name in NAMES}


class ClassroomTest(unittest.TestCase):
    def test_workshop_binds_without_hostname_lookup(self):
        # The real HTTPServer would wait for the resolver on some offline hosts.
        offline = patch("socket.getfqdn", side_effect=AssertionError("unexpected name lookup"))
        with offline, WorkshopServer(("127.0.0.1", 0), BaseHTTPRequestHandler) as server:
            self.assertEqual(server.server_name, "127.0.0.1")
            self.assertGreater(server.server_port, 0)
            self.assertEqual(server.socket.getsockname(), (server.server_name, server.server_port))

    def test_only_disconnected_clients_are_ignored(self):
        handler = Mock(side_effect=[BrokenPipeError, ConnectionResetError, ConnectionAbortedError,
                                    None, ValueError("unexpected")])
        with WorkshopServer(("127.0.0.1", 0), handler) as server:
            for _ in range(4):
                server.finish_request(None, ("127.0.0.1", 12345))
            with self.assertRaisesRegex(ValueError, "unexpected"):
                server.finish_request(None, ("127.0.0.1", 12345))
        self.assertEqual(handler.call_count, 5)

    def test_generated_notebooks(self):
        expected = None
        for language in LANGS:
            book = json.loads(notebook(language, TABLES))
            self.assertEqual(book["metadata"]["language"], language)
            cells = book["cells"]
            self.assertEqual(len(cells), len({c["id"] for c in cells}))
            code = []
            for cell in cells:
                if cell["cell_type"] != "code":
                    continue
                self.assertIsNone(cell["execution_count"])
                self.assertEqual(cell["outputs"], [])
                code.append("".join(cell["source"]))
            # Only run the lesson this checkout just generated from its pinned tables.
            script = "\n\n".join(code)
            for data in TABLES.values():
                self.assertIn(hashlib.sha256(data).hexdigest(), script)
            run = subprocess.run([sys.executable, "-I", "-X", "utf8", "-"], input=script,
                                 capture_output=True, encoding="utf-8", check=True, timeout=20)
            numeric = run.stdout.split("https://")[0]
            self.assertIn("A firstFootMs 138 stableMs 330", numeric)
            self.assertIn("B firstFootMs 138 stableMs 310", numeric)
            self.assertIn("A 752 P90 680", numeric)
            self.assertIn("C 754 P90 690", numeric)
            self.assertIn("C − A -16    ms 686", numeric)
            self.assertIn("C − A 4    ms 672", numeric)
            self.assertIn("A #129 40,31,", numeric)
            self.assertIn("lang="+language, run.stdout)
            if expected is not None:
                self.assertEqual(numeric, expected)
            expected = numeric

    def test_guides_have_matching_rows_and_portable_navigation(self):
        for language in LANGS:
            public = guide(language, TABLES).decode()
            local = guide(language, TABLES, offline=True).decode()
            self.assertIn('href="go2-workshop.zip"', public)
            self.assertNotIn(".zip", local)
            self.assertEqual(re.findall("<tbody>(.+?)</tbody>", public), re.findall("<tbody>(.+?)</tbody>", local))
            self.assertIn("criterion=byTime#scores", local)
            self.assertIn("rollDeg=31&amp;ms=1742", local)
            self.assertIn("<td>413</td><td>405</td>", local)
            self.assertIn("<td>696</td><td>696</td>", local)
            self.assertIn("<td>680 ms</td><td>690 ms</td>", local)
            self.assertIn("pair-"+language+".webp", local)
            self.assertIn('id="answers" hidden', local)

    def test_packaging_only_modifies_navigation(self):
        source = (PUBLIC/"classroom/index.html").read_bytes()
        portable = offline_index(source).decode()
        self.assertIn('data-package="1"', portable)
        self.assertNotIn('href="go2-workshop.zip"', portable)
        self.assertNotRegex(portable, r'href="\.\./(?:robots|lab)/')
        # The kit holds only the mark from the catalog folder, not its page.
        self.assertNotRegex(portable, r'href="\.\./explore/(?!mark\.svg")')
        self.assertIn('href="https://mosslandopendevs.github.io/physical-sim-lab/explore/#catalog"', portable)
        self.assertIn('src="main.js"', portable)
        self.assertIn('href="../vendor/mujoco.wasm"', portable)
        body = {"classroom/index.html": portable.encode(), "payload.csv": b"a,b\n1,2\n"}
        first = archive(body)
        reversed_order = dict(reversed(list(body.items())))
        self.assertEqual(first, archive(reversed_order))
        self.assertEqual(manifest(body), manifest(reversed_order))
        with zipfile.ZipFile(io.BytesIO(first)) as bundle:
            self.assertEqual(bundle.namelist(), sorted("go2-workshop/"+k for k in body))
            self.assertEqual(bundle.read("go2-workshop/payload.csv"), body["payload.csv"])
