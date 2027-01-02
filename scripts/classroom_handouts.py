"""Generate a standalone Go2 notebook and a localized, printable instructor guide."""
import hashlib
import json
from html import escape
from pathlib import Path
from string import Template

LESSON = Path(__file__).resolve().parents[1] / "teaching/go2"
ORIGIN = "https://mosslandopendevs.github.io/physical-sim-lab/"
LANGS = ("en", "ko", "ja")
NAMES = ("reference", "damped", "example")


def copy_for(name, language):
    words = json.loads((LESSON / (name+".json")).read_bytes())
    if not all(len(values) == len(LANGS) and all(values) for values in words.values()):
        raise ValueError("Incomplete handout translation")
    return {k: v[LANGS.index(language)] for k, v in words.items()}


def notebook(language, tables):
    words = copy_for("notebook", language)
    cells = []

    def add(name, body, code=False, hidden=False):
        cell = {"cell_type": "code" if code else "markdown", "id": name, "metadata": {},
                "source": body.strip().splitlines(keepends=True)}
        if code:
            cell.update(execution_count=None, outputs=[])
        if hidden:
            cell["metadata"]["jupyter"] = {"source_hidden": True}
        cells.append(cell)

    def section(n, *keys):
        add("step-"+str(n), "## "+str(n)+" · "+words["q"+str(n)]+"\n\n"
            + "\n\n".join(words[key] for key in keys))

    add("start", "# "+words["title"]+"\n\n"+words["lead"]+"\n\n"+words["copy"]+"\n\n"
        +"["+words["open"]+"]("+ORIGIN+"classroom/?lang="+language+") · ["
        + words["source"]+"]("+ORIGIN+"robots/landing-grid/?lang="+language+")")
    section(1, "first")
    add("prediction", 'prediction = "?"  # A / B / =', True)
    add("data-note", words["data"])
    literals = ["csv_text = {}", "digests = {}"]
    for name, key in zip("ABC", NAMES):
        raw = tables[key]
        data = raw.decode("ascii")
        if not data.endswith("\n") or any(c in data for c in ('"', "\\", "\r")):
            raise ValueError("Only the three canonical CSV files belong in this cell")
        literals.extend(['digests["'+name+'"] = "'+hashlib.sha256(raw).hexdigest()+'"',
                         'csv_text["'+name+'"] = """'+data+'"""'])
    add("source-tables", "\n".join(literals), True, True)
    add("first-comparison", '''
import csv, hashlib, io, math

poses = [(cm, angle) for cm in range(36, 81, 4) for angle in range(-32, 33)]
trials = {}
for name, raw in csv_text.items():
    assert hashlib.sha256(raw.encode()).hexdigest() == digests[name]
    data = list(csv.DictReader(io.StringIO(raw)))
    assert [(int(r["baseCm"]), int(r["rollDeg"])) for r in data] == poses
    trials[name] = dict(zip(poses, data))

A, B, C = (trials[name] for name in "ABC")
for name in "AB":
    r = trials[name][40, 8]
    print(name, "firstFootMs", r["firstFootMs"], "stableMs", r["stableMs"])
''', True)
    section(2, "control", "reading")
    add("single-gain", '''
def onset(r):
    valid = "" if r["nonFootMs"] else r["finalStableMs"]
    assert r["stableMs"] == valid
    return int(valid) if valid else None

for angle in [8, 28, 31]:
    for name in "AC":
        r = trials[name][40, angle]
        print(name, angle, "°", onset(r), r["failure"], r["firstBody"], r["firstGapMm"])
''', True)
    section(3, "grid")
    add("exceptions", '''
def outcome(pose):
    x, y = onset(A[pose]), onset(C[pose])
    if x is None:
        return "×" if y is None else "C"
    if y is None:
        return "A"
    return "a" if x < y else "c" if x > y else "="

preview = [p for p in poses if p[0] in (40, 48, 64, 80) and abs(p[1]) in (8, 28, 31)]
for group in (preview, poses):
    print(len(group), {name: sum(onset(rows[p]) is not None for p in group)
                       for name, rows in trials.items()})

print({k: sum(outcome(p) == k for p in poses) for k in "ACac=×"})
print([(p, outcome(p)) for p in poses if outcome(p) in "AC"])
''', True)
    add("map-key", words["key"])
    add("draw-map", MAP, True)
    section(4, "rules")
    add("three-rules", '''
def successes(rows, group=poses):
    return sorted(t for p in group if (t := onset(rows[p])) is not None)

def p90(times):
    return times[math.ceil(0.90 * len(times))-1] if times else None

shared = [p for p in poses if all(onset(t[p]) is not None for t in (A, C))]
print("N =", len(poses), "   N(A ∩ C) =", len(shared))
for name in "AC":
    values = successes(trials[name])
    print(name, len(values), "P90", p90(values), "P90(A ∩ C)", p90(successes(trials[name], shared)))
''', True)
    add("deadline", words["timing"])
    add("difference", '''
from bisect import bisect_right
a, c = successes(A), successes(C)
deadlines = list(range(0, 2601, 2))
delta = [bisect_right(c, t) - bisect_right(a, t) for t in deadlines]
for t in (500, 700, 2600):
    print(t, "ms   A", bisect_right(a, t), "   C", bisect_right(c, t))
for n in (min(delta), max(delta)):
    print("C − A", n, "   ms", deadlines[delta.index(n)])
''', True)
    add("draw-difference", GAP, True)
    section(5, "finish", "limit")
    add("citation", '''
pose = (40, 31)
number = poses.index(pose)+1
for name in "AC":
    line = csv_text[name].splitlines()[number]
    print(name, "#"+str(number), line)
    print("SHA-256", hashlib.sha256(line.encode()).hexdigest())

print("'''+ORIGIN+'''classroom/?stage=3&criterion=byTime&gain=39&lang='''+language+'''"
      + "&baseCm="+str(pose[0])+"&rollDeg="+str(pose[1])+"&ms="+str(A[pose]["nonFootMs"] or 0))
''', True)
    add("response", "1. …\n2. …\n3. …")
    book = {"cells": cells, "nbformat": 4, "nbformat_minor": 5, "metadata": {
        "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
        "language_info": {"name": "python"}, "title": words["title"], "language": language,
    }}
    return (json.dumps(book, ensure_ascii=False, indent=1)+"\n").encode()


MAP = '''
class Figure:
    def __init__(self, height, marks, text):
        self.svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 970 '+str(height)
                    + '" width="100%" role="img"><title>'+text+'</title>'
                    + '<rect width="100%" height="100%" rx="15" fill="#0d1f29"/>'
                    + '<g font-family="monospace" font-size="12" fill="#e6f3f3" text-anchor="middle">'
                    + "".join(marks) + "</g></svg>")
        self.text = text

    def _repr_svg_(self):
        return self.svg

    def __repr__(self):
        return self.text

marks = []
for i, (h, r) in enumerate(poses):
    x, y = 52+14*(r+32), 20+15*((h-36)//4)
    k = outcome((h, r))
    color = dict(A="#7bffd9", C="#ffbf74", a="#267a6b", c="#b77439").get(k, "#465765")
    marks.append(f'<rect x="{x}" y="{y}" width="13" height="14" rx="1" fill="{color}"/>')
    symbol = {"a":"╱", "c":"╲", "=":"·"}.get(k, k)
    ink = "#09151c" if k in "AC" else "#ffffff"
    marks.append(f'<text x="{x+6.5}" y="{y+11}" fill="{ink}">{symbol}</text>')
    if r == -32:
        marks.append(f'<text x="26" y="{y+10}">{h}</text>')
    if h == 80 and r % 8 == 0:
        marks.append(f'<text x="{x+6}" y="221">{r}°</text>')
marks.append('<text x="26" y="221">cm</text>')
Figure(238, marks, "780 · A ╱   C ╲   = ·   ×")
'''

GAP = '''
x_at = lambda t: 49 + 893*t/2600
y_at = lambda n: 76 - n*8
marks = []
for n in (-16, -12, -8, -4, 0, 4):
    y = y_at(n)
    marks.append(f'<path d="M49 {y} h893" stroke="#46606a"/><text x="25" y="{y+4}">{n}</text>')
for i, (t, n) in enumerate(zip(deadlines, delta)):
    if n != 0:
        color = "#ffb466" if n > 0 else "#6debd5"
        marks.append(f'<path d="M{x_at(t):.2f} 76 V{y_at(n)}" stroke="{color}"/>')
    if i % 325 == 0:
        marks.append(f'<text x="{x_at(t)}" y="227">{t}</text>')
marks.append('<text x="25" y="227">ms</text><text x="485" y="22">C − A</text>')
Figure(242, marks, "C − A · 0–2600 ms")
'''


def sharing(language, words):
    """Describe the hosted guide and link its three languages. The kit leaves this out."""
    folder = ORIGIN + "classroom/"
    pages = {code: folder + "guide" + ("" if code == "en" else "." + code) + ".html" for code in LANGS}
    lines = [f'<meta name="description" content="{words["lead"]}">',
             f'<link rel="canonical" href="{pages[language]}">']
    lines += [f'<link rel="alternate" hreflang="{code}" href="{url}">' for code, url in pages.items()]
    lines += [f'<meta property="og:{key}" content="{value}">' for key, value in (
        ("type", "article"), ("site_name", "Physical Simulation Lab"), ("title", words["title"] + " · Mossland Lab"),
        ("description", words["lead"]), ("url", pages[language]), ("image", folder + f"pair-{language}.webp"))]
    lines.append('<meta name="twitter:card" content="summary_large_image">')
    return "".join("\n  " + line for line in lines)


def guide(language, tables, offline=False):
    """The numbers and event links in both tables come from the archived runs."""
    import csv
    import math

    words = {k: escape(v) for k, v in copy_for("guide", language).items()}
    source = Template((LESSON / "guide.html").read_text(encoding="utf-8"))
    data = [list(csv.DictReader(tables[key].decode().splitlines())) for key in NAMES]
    pose_rows = []
    for angle in (8, 28, 31):
        index = 65+32+angle
        selected = [rows[index] for rows in data]
        samples = [r["stableMs"] for r in selected]
        at = selected[0]["nonFootMs"] or max(int(samples[0]), int(samples[2]))
        url = f"./?stage=1&amp;rollDeg={angle}&amp;ms={at}"
        link = f'<a data-reports href="{url}">+{angle}°</a>'
        values = [f"{int(t):,} ms" if t else words["failed"] for t in samples]
        pose_rows.append('<tr><th scope="row">'+link+'</th>'+''.join("<td>"+v+"</td>" for v in values)+"</tr>")
    shared = [(int(x["stableMs"]), int(y["stableMs"])) for x, y in zip(data[0], data[2])
              if x["stableMs"] and y["stableMs"]]
    score_rows = []
    for rule, limit in (("full", 2600), ("time500", 500), ("time700", 700), ("shared", None)):
        if limit is None:
            a, c = (sorted(times)[math.ceil(.9*len(shared))-1] for times in zip(*shared))
            match = a-c
            unit = " ms"
        else:
            a, c = (sum(bool(r["stableMs"]) and int(r["stableMs"]) <= limit for r in rows)
                    for rows in (data[0], data[2]))
            match = c-a
            unit = ""
        best = "C" if match > 0 else "A" if match < 0 else words["tie"]
        score_rows.append(f'<tr><th scope="row">{words[rule]}</th><td>{a}{unit}</td><td>{c}{unit}</td>'
                          f'<td class="winner-{("C" if match > 0 else "A" if match < 0 else "tie")}">{best}</td></tr>')
    link = ("<span>"+words["offlineInfo"]+"</span>" if offline else
            '<a class="primary" href="go2-workshop.zip" download>'+words["kit"]+"</a>")
    return source.substitute(words, package=link, lang=language, suffix="" if language == "en" else "."+language,
                             sharing="" if offline else sharing(language, words),
                             poseRows="".join(pose_rows), scoreRows="".join(score_rows)).encode()
