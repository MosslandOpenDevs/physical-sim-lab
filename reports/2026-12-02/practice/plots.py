"""Small SVG plots for the notebooks. Standard library only."""
from html import escape
from math import log10

A, B, ALERT = "#006d68", "#a24e03", "#ac3941"
INK, TEXT, LINE = "#0a293d", "#435f73", "#c0d4dd"


class Chart:
    def __init__(self, title, height):
        self.parts = [
            (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 {height}" '
            f'role="img" aria-label="{escape(title)}" width="750" height="{height}" '
            'style="display:block;max-width:100%;height:auto" '
             'font-family="system-ui,sans-serif" font-size="14">'),
            f'<title>{escape(title)}</title>',
            f'<rect width="750" height="{height}" rx="14" fill="#f4f8fb"/>',
        ]
        self.text(24, 32, title, "start", INK, 18, 700)

    def text(self, x, y, s, anchor="middle", color=TEXT, size=14, weight=500):
        self.parts.append(
            f'<text x="{x:.2f}" y="{y:.2f}" text-anchor="{anchor}" font-size="{size}" '
            f'fill="{color}" font-weight="{weight}">{escape(str(s))}</text>'
        )

    def line(self, x1, y1, x2, y2, color=LINE, weight=1):
        self.parts.append(
            f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" '
            f'stroke="{color}" stroke-width="{weight}"/>'
        )

    def trace(self, points, color=A, weight=2.4):
        series = " ".join(f"{x:.2f},{y:.2f}" for x, y in points)
        self.parts.append(
            f'<polyline fill="none" points="{series}" stroke="{color}" stroke-width="{weight}" '
            'stroke-linejoin="round" stroke-linecap="round"/>'
        )

    def dot(self, x, y, color, radius=3.4):
        self.parts.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{radius}" fill="{color}"/>')

    def svg(self):
        return "".join(self.parts) + "</svg>"


def deadlines(lab, title):
    """Go2 cumulative difference with all failures retained in the denominator."""
    fig = Chart(title, 260)
    for v in (-16, -12, -8, -4, 0, 4):
        y = 91 - 7 * v
        fig.line(60, y, 700, y, TEXT if v == 0 else LINE)
        fig.text(47, y + 5, f"{v:+d}", "end")
    for t in range(600, 761, 2):
        n = lab.by_time(t, "C") - lab.by_time(t, "A")
        x = 60 + 4 * (t - 600)
        fig.line(x, 91, x, 91 - 7 * n, A if n < 0 else B, 5.5)
        if t % 20 == 0:
            fig.text(x, 229, t)
    fig.text(728, 229, "ms", "end")
    return fig.svg()


def course(samples, exit_ms, title):
    """Show all base heights in the 400 ms window around one exit checkpoint."""
    fig = Chart(title, 254)
    for v in (500, 600, 700, 800):
        y = 189 - (v - 500) * 0.4
        fig.line(68, y, 694, y, ALERT if v == 500 else LINE)
        fig.text(56, y + 5, v, "end")
    fig.text(22, 58, "mm", "start")
    fig.text(727, 229, "ms", "end")
    fig.line(68 + 1.56 * 120, 52, 68 + 1.56 * 120, 206, B, 1.8)
    for i in (0, 60, 120, 180, 240, 300, 360, 400):
        fig.text(68 + 1.56 * i, 229, exit_ms - 120 + i)
    trace = [(68 + 1.56 * (ms - exit_ms + 120), 189 - (z * 1000 - 500) * 0.4)
             for ms, _, z in samples if exit_ms - 120 <= ms <= exit_ms + 280]
    fig.trace(trace)
    fig.dot(*trace[60], B, 5)
    if trace[-1][1] > 189:
        fig.dot(*trace[-1], ALERT, 5)
    return fig.svg()


def paired(lab, title, demo="probe", block="primary", freeze=0):
    """One symbol per paired outcome. The order matches the report grid."""
    fig = Chart(title, 372)
    records = list(lab.pairs(block=block, demo=demo, freeze=freeze))
    if len(records) != 162:
        raise ValueError("Expected 162 pairs")
    for k in (0, 1):
        fig.text(277 + k * 300, 65, ("0.4", "0.7")[k] + " mm", color=INK, weight=650)
    for i, ((_, a), (_, b)) in enumerate(records):
        col, row = i % 18, i // 18
        x, y = 148 + 32 * col + 12 * (col // 9), 91 + row * 29
        if col == 0:
            fig.text(20, y + 5, a["family"], "start")
            fig.text(124, y + 5, a["seed"], "end")
        if row == 8 and col % 9 in {0, 2, 4, 6, 8}:
            fig.text(x, 354, f"{float(a['xMm']):+.1f}", size=12)
        code = 2 * int(a["outcome"] == "held") + int(b["outcome"] == "held")
        color = (LINE, A, ALERT, "#475f73")[code]
        fig.parts.append(f'<rect x="{x - 14}" y="{y - 12}" width="28" height="24" rx="3" fill="{color}"/>')
        if code:
            fig.text(x, y + 5, ("", "+", "−", "=")[code], color="white", weight=700)
    fig.text(20, 354, "x (mm)", "start")
    return fig.svg()


def contact(samples, title, phase=250, step=2000, trim=False):
    """Last 16 ms of the saved integration trace. Dots show a recording clock."""
    if step not in (2000, 1000, 500, 250) or phase not in range(0, step, 250):
        raise ValueError("Offset must be a multiple of 250 us smaller than the interval")
    fig = Chart(title, 266)
    fig.text(21, 60, "N")
    for n in range(150, 271, 30):
        y = 200 - (n - 150) * 1.12
        fig.line(63, y, 689, y)
        fig.text(52, y + 4, n, "end")
    points = [(63 + i * 9.7, 200 - (float(v["wallN"]) - 150) * 1.12)
              for i, v in enumerate(samples[-64:])]
    fig.trace(points, TEXT, 2)
    for i in range(0, 65, 8):
        fig.text(63 + 9.7 * i, 239, 3984 + i // 4)
    fig.text(730, 239, "ms", "end")
    for i in range(phase // 250, 56 if trim else 64, step // 250):
        fig.dot(*points[i], A, 4)
    if trim:
        fig.line(points[56][0], 44, points[56][0], 207, ALERT, 2)
    return fig.svg()


def distribution(widths, title):
    """The order statistic is shown on a log10(1 + force in N) axis."""
    if len(widths) != 648:
        raise ValueError("Expected 648 motions")
    fig = Chart(title, 268)
    fig.text(19, 58, "N")
    for n in [0, 1, 3, 10, 30, 100]:
        y = 210 - 77 * log10(1 + n)
        fig.line(60, y, 708, y, B if n == 1 else ALERT if n == 10 else LINE)
        fig.text(50, y + 5, n, "end")
    for i, n in enumerate(sorted(widths, reverse=True), 1):
        fig.dot(60 + i, 210 - 77 * log10(1 + n), ALERT if n > 10 else B if n > 1 else A, 1.6)
    for k in (1, 100, 200, 300, 400, 500, 600, 648):
        fig.text(60 + k, 239, k)
    return fig.svg()
