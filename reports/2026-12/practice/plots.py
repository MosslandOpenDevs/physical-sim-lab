"""Small, dependency-free SVG figures for the three companion notebooks."""
from html import escape

COLORS = ("#036681", "#b7411f")


def canvas(h, label):
    return [f'<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="{escape(label)}" '
            f'viewBox="0 0 720 {h}" style="display:block;width:100%;max-width:720px;height:auto" '
            'font-family="system-ui,sans-serif" font-size="16" fill="#183349">',
            f'<title>{escape(label)}</title><rect width="720" height="{h}" rx="14" fill="#f4f7f9"/>']


def text(x, y, label, align="start", color="#183349", size=16):
    return (f'<text x="{x}" y="{y}" text-anchor="{align}" fill="{color}" '
            f'font-size="{size}">{escape(str(label))}</text>')


def bars(records, names, title):
    svg = canvas(90 + len(records) * 56, title)
    svg.append(text(24, 31, title, size=19))
    for j in range(2):
        x = 24 + 335 * j
        svg += [f'<rect x="{x}" y="50" width="15" height="10" fill="{COLORS[j]}"/>',
                text(x + 22, 61, "AB"[j] + " · " + names[j], color=COLORS[j])]
    for i, (k, pair) in enumerate(records.items()):
        y = 85 + 56 * i
        svg.append(text(24, y + 22, k))
        for j, key in enumerate("AB"):
            w = 474 * pair[key] / pair["n"]
            svg += [f'<rect x="164" y="{y + 19*j}" width="474" height="12" rx="3" fill="#e0e8ed"/>',
                    f'<rect x="164" y="{y + 19*j}" width="{w:.2f}" height="12" rx="3" fill="{COLORS[j]}"/>',
                    text(690, y + 11 + 19*j, pair[key], "end", COLORS[j])]
    return "".join(svg) + "</svg>"


def traces(data, names, title):
    svg = canvas(320, title)
    svg.append(text(24, 31, title, size=19))
    for j in range(2):
        x = 24 + 335 * j
        svg += [f'<path d="M{x} 55h22" stroke="{COLORS[j]}" stroke-width="3" '
                f'stroke-dasharray="{"6 3" if j else "none"}"/>',
                text(x + 30, 61, names[j], color=COLORS[j])]
    m = max(abs(r[k]) for r in data.values() for k in ("per_pose_pp", "per_terrain_pp"))
    bound = max(.05, (int(m * 20) + 1) / 20)
    def x(t):
        return 83 + (t - 560) * 15
    def y(v):
        return 179 - 92 * v / bound
    for v in (-bound, 0, bound):
        yy = y(v)
        color = "#97acb6" if v == 0 else "#d9e3ea"
        svg += [text(72, yy+5, f"{v:+.2f}" if v else "0", "end"),
                f'<path d="M83 {yy}H683" stroke="{color}" stroke-width="1.5"/>']
    for t in range(560, 601, 10):
        svg.append(text(x(t), 299, t, "middle"))
    for j, k in enumerate(("per_pose_pp", "per_terrain_pp")):
        points = " ".join(f"{x(t)},{y(r[k]):.3f}" for t, r in sorted(data.items()))
        svg.append(f'<polyline points="{points}" stroke="{COLORS[j]}" fill="none" '
                   f'stroke-width="2.5" stroke-dasharray="{"6 3" if j else "none"}"/>')
        for t, r in sorted(data.items()):
            if j == 0:
                svg.append(f'<circle cx="{x(t)}" cy="{y(r[k]):.3f}" r="3.7" fill="{COLORS[j]}"/>')
            else:
                svg.append(f'<rect x="{x(t)-3}" y="{y(r[k])-3:.3f}" width="6" height="6" fill="{COLORS[j]}"/>')
    return "".join(svg) + "</svg>"
