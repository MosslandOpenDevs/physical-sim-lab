"""Render the saved notebook results for the offline companion."""

import json
import re
from html import escape
from pathlib import Path

PRACTICE = Path(__file__).resolve().parent / "practice"


def fmt(s):
    t = escape(s)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    return re.sub(r"`([^`]+)`", r"<code>\1</code>", t)


def card(idx, lang, fn):
    book = json.loads((PRACTICE / fn).read_text(encoding="utf-8"))
    labels = [
        (
            "Show Python",
            "Light",
            "Dark",
            "Saved results. Edit the notebook to run a new comparison.",
        ),
        (
            "파이썬 코드 보기",
            "라이트",
            "다크",
            "저장된 결과입니다. 조건을 바꾸려면 노트북을 열어 실행하세요.",
        ),
        (
            "Pythonコードを見る",
            "ライト",
            "ダーク",
            "保存済みの結果です。条件を変えて試すにはノートブックを開いて実行してください。",
        ),
    ][idx]
    source, light, dark, hint = labels
    blocks = [
        f'<article lang="{lang}" data-light="{light}" data-dark="{dark}" '
        + ("hidden" if idx else "")
        + ">"
    ]
    cells = book["cells"]
    for c in cells:
        src = "".join(c["source"])
        if c["cell_type"] == "markdown":
            for s in src.split("\n\n"):
                if s.startswith("#"):
                    lvl = s.index(" ")
                    if lvl == 2:
                        blocks.append("<hr>")
                    blocks.append(f"<h{lvl}>{escape(s[lvl + 1 :])}</h{lvl}>")
                    if lvl == 1:
                        blocks.append(f'<aside>{hint} <a href="{fn}">{fn}</a></aside>')
                elif s.startswith("["):
                    text, link = s[1:-1].split("](")
                    blocks.append(f'<a class="play" href="{escape(link)}">{text} ↗</a>')
                else:
                    blocks.append(f"<p>{fmt(s)}</p>")
        else:
            blocks.append(f"<details><summary>{source}</summary><pre>{escape(src)}</pre></details>")
            for o in c["outputs"]:
                if o["output_type"] == "stream":
                    blocks.append(f'<pre class="data">{escape("".join(o["text"]).strip())}</pre>')
                else:
                    svg = "".join(o["data"]["image/svg+xml"])
                    blocks.append(f'<div class="chart">{svg}</div>')
    return "\n".join(blocks + ["</article>"])


def workbook():
    out = """<!doctype html><html lang=en data-mode=dark><head><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>Physical Simulation Lab · cded23c</title>
<style>
:root{color-scheme:dark;--bg:#0b1723;--fg:#ecf3f6;--hi:#84e4d1;--panel:#152939;--edge:#455864;--sub:#bdd0dc;--note:#ffbf8d}
[data-mode=light]{color-scheme:light;--bg:#f6f8fa;--fg:#112f41;--hi:#00695f;--panel:#e4edf2;--edge:#a8bcc5;--sub:#314f5f;--note:#98431a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.7 system-ui,-apple-system,sans-serif;overflow-wrap:anywhere}
main,header,footer{width:min(790px,91%);margin:auto}header,nav{display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between}
header{padding:20px 0;border-bottom:1px solid var(--edge)}b{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--hi)}nav{gap:6px}
button{cursor:pointer;background:var(--panel);font:inherit;font-size:14px;min-height:44px;padding:6px 11px;color:var(--fg);border:1px solid var(--edge);border-radius:9px}
[aria-pressed=true]{background:var(--hi);color:var(--bg);border-color:var(--hi)}:focus-visible{outline:3px solid var(--note);outline-offset:3px}
h1,h2,h3{letter-spacing:-.03em;line-height:1.3;text-wrap:balance}h1{font-size:clamp(30px,5vw,52px);margin:38px 0 19px}h2{font-size:clamp(23px,4vw,32px)}aside{color:var(--sub);font-size:15px}strong{color:var(--note)}
article:lang(ko){word-break:keep-all}pre,code{font:14px/1.65 ui-monospace,Menlo,monospace;overflow-wrap:anywhere;white-space:pre-wrap;tab-size:4}code{color:var(--hi)}
details{margin:14px 0}summary{cursor:pointer;font-size:15px;padding:10px 0;color:var(--hi)}pre{padding:16px;background:var(--panel);border-radius:8px;margin:10px 0}
.data{border-inline-start:4px solid var(--hi)}.chart{background:#f4f7f9;border-radius:14px;display:flex;justify-content:center}
hr{border:none;border-top:1px solid var(--edge);margin:46px 0 32px}a{color:var(--hi);text-underline-offset:.22em}.play{display:inline-block;padding:10px 0;font-weight:650}footer{margin:46px auto;color:var(--sub);font-size:14px}
@media(max-width:430px){button{padding:5px 9px}body{font-size:16px}pre{font-size:13px;padding:10px}hr{margin:30px 0 22px}}
@media print{nav,details,aside{display:none}body{background:white;color:#112f41;font-size:12pt}pre,.chart{break-inside:avoid}a,strong,code,b,footer{color:#00605b}}
</style></head><body>
<header><b>Physical Simulation Lab &nbsp; / &nbsp; cded23c</b><nav>
<button lang="en" data-lang="en">English</button><button lang="ko" data-lang="ko">한국어</button><button lang="ja" data-lang="ja">日本語</button><button id="mode">Light</button>
</nav></header><main>"""
    out += "".join(
        card(i, l, f)
        for i, (l, f) in enumerate(
            [("en", "Lab.ipynb"), ("ko", "Lab.ko.ipynb"), ("ja", "Lab.ja.ipynb")]
        )
    )
    out += """</main><footer>Physical Simulation Lab &nbsp; · &nbsp; <a href="sources.json">sources.json</a> &nbsp; · &nbsp; <a id="report" href="report.html">Research report</a></footer>
<script>
const root=document.documentElement,mode=document.getElementById('mode'),set=new URLSearchParams(location.search);
function show(l){
root.lang=['en','ko','ja'].includes(l)?l:'en';
document.querySelectorAll('article').forEach(a=>a.hidden=a.lang!==root.lang);
document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.lang===root.lang)));
const a=document.querySelector('article:not([hidden])');
mode.textContent=a.dataset[root.dataset.mode==='dark'?'light':'dark'];
const report=document.getElementById("report");
report.href='report.html?lang='+root.lang+'&theme='+root.dataset.mode;
report.textContent={en:'Research report',ko:'연구 보고서',ja:'研究レポート'}[root.lang];
document.title=a.querySelector('h1').textContent+' · Physical Simulation Lab';
}
root.dataset.mode=set.get('theme')==='light'?'light':'dark';
show(set.get('lang'));
mode.onclick=()=>{root.dataset.mode=root.dataset.mode==='dark'?'light':'dark';show(root.lang)};
document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>show(b.lang));
</script></body></html>"""
    return out
