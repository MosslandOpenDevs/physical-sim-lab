"""Cut the small catalog pictures from the full catalog art. Requires cwebp and webpinfo."""
import argparse
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
EXPLORE = ROOT / "web/public/explore"
WIDTH, HEIGHT = 216, 144
# Art with two views or small details: left, top and width as fractions of the
# source. The other pictures use the middle of the frame.
CROPS = {
    "fr3-shapes": (.06, .1, .42),
    "go2-margins": (0, .16, .5),
    "fr3-wrist": (0, .02, .5),
    "fr3-step": (0, 0, .52),
    "g1-clocks": (0, 0, .5),
    "transfer": (.25, .1, .5),
    "atlas": (.32, 0, .5),
    "policy": (.02, 0, .6),
    "probe": (.2, .05, .72),
    "oscillator": (.02, .02, .5),
    "go2-grid": (0, .1, .6),
    "g1-balance": (.12, .04, .86),
}
# The buttons under the featured comparison show one of its two views.
TABS = {"insert": 0, "balance": 0, "ankle": 0, "wrist": .5, "sun": 0}


def size(path):
    lines = subprocess.run(["webpinfo", str(path)], check=True, capture_output=True, text=True).stdout.splitlines()
    value = {key.strip(): number for key, _, number in (line.partition(":") for line in lines)}
    return int(value["Width"]), int(value["Height"])


def cut(source, dest, crop=None, width=WIDTH, height=HEIGHT, quality=72):
    w, h = size(source)
    ratio = width / height
    if crop:
        left, top, part = crop
        cw = min(round(w * part), round(h * ratio))
        ch = round(cw / ratio)
        x, y = min(round(w * left), w - cw), min(round(h * top), h - ch)
    else:
        cw, ch = (round(h * ratio), h) if w / h > ratio else (w, round(w / ratio))
        x, y = (w - cw) // 2, (h - ch) // 2
    subprocess.run(["cwebp", "-quiet", "-q", str(quality), "-m", "6", "-crop", *map(str, (x, y, cw, ch)),
                    "-resize", str(width), str(height), str(source), "-o", str(dest)], check=True)
    return dest.stat().st_size


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, nargs="?", default=EXPLORE / "thumbs")
    folder = parser.parse_args().folder
    folder.mkdir(parents=True, exist_ok=True)
    total = 0
    for path in sorted((EXPLORE / "art").glob("*.webp")):
        if path.stem != "boundary":  # This one is not in the catalog.
            total += cut(path, folder / path.name, CROPS.get(path.stem))
    for name, left in TABS.items():
        total += cut(EXPLORE / "reels" / (name + ".webp"), folder / ("tab-" + name + ".webp"), (left, 0, .5), 140, 92)
    print(len(list(folder.glob("*.webp"))), "pictures", f"{total:,} bytes")
