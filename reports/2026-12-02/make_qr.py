"""Optional artwork regeneration. Uses qrcode 8.2 only for the two printed QR codes."""
import json
from pathlib import Path

import qrcode

folder = Path(__file__).resolve().parent
base = json.loads((folder / "edition.json").read_text(encoding="utf-8"))["site"]
patterns = {}
for path in ("reports/2026-12-02/", "classroom/"):
    for lang in ("en", "ko", "ja"):
        url = base + path + "?lang=" + lang
        code = qrcode.QRCode(border=4, error_correction=qrcode.constants.ERROR_CORRECT_M)
        code.add_data(url)
        code.make(fit=True)
        patterns[url] = ["".join("1" if bit else "0" for bit in row) for row in code.get_matrix()]
(folder / "qr.json").write_text(json.dumps(patterns, indent=2) + "\n", encoding="utf-8")
