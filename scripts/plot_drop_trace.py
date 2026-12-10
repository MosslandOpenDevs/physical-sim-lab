import argparse
import csv
import math
from io import StringIO
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
from matplotlib import pyplot as plt


STYLES = (
    ("#1862a7", "-"),
    ("#067b68", "--"),
    ("#be5323", "-."),
)
INK = "#192d43"


def read_trace(path):
    with path.open(newline="", encoding="utf-8") as source:
        rows = list(csv.DictReader(source))
    return (
        [float(row["time_s"]) for row in rows],
        [float(row["center_z_m"]) for row in rows],
        [float(row["vertical_velocity_m_s"]) for row in rows],
        [
            1000 * float(row["min_contact_distance_m"])
            if row["min_contact_distance_m"] else math.nan
            for row in rows
        ],
    )


def plot(traces, output):
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "font.size": 10,
        "text.color": INK,
        "axes.labelcolor": INK,
        "xtick.color": INK,
        "ytick.color": INK,
        "svg.hashsalt": "physical-sim-drop-trace",
    })
    fig = plt.figure(figsize=(10.8, 6.75), facecolor="#f5f8fc")
    grid = fig.add_gridspec(2, 2, left=0.10, right=0.96, top=0.79, bottom=0.12,
                            hspace=0.58, wspace=0.35)
    height = fig.add_subplot(grid[0, :])
    velocity = fig.add_subplot(grid[1, 0])
    distance = fig.add_subplot(grid[1, 1], sharex=velocity)
    first_contacts = []
    handles = []
    for ((path, label), (color, style)) in zip(traces, STYLES):
        time, center_z, vertical_velocity, contact_distance = read_trace(Path(path))
        first_contacts.append(next(t for t, d in zip(time, contact_distance) if math.isfinite(d)))
        line, = height.plot(time, center_z, color=color, ls=style, lw=2, label=label)
        handles.append(line)
        velocity.plot(time, vertical_velocity, color=color, ls=style, lw=2)
        distance.plot(time, contact_distance, color=color, ls=style, lw=2)

    impact = min(first_contacts)
    height.axvspan(impact - 0.03, impact + 0.17, color="#dbe8f3", alpha=0.6)
    velocity.set_xlim(impact - 0.03, impact + 0.17)
    velocity.axhline(0, color="#64768a", lw=0.9)
    distance.axhline(0, color="#64768a", lw=0.9)
    for axis, title, unit in (
        (height, "Cube center height · full run", "Height (m)"),
        (velocity, "Vertical velocity · impact window", "Velocity (m/s)"),
        (distance, "Signed contact distance · impact window", "Distance (mm)"),
    ):
        axis.set_title(title, loc="left", fontweight="bold", color=INK, pad=10)
        axis.set(xlabel="Time (s)", ylabel=unit)
        axis.set_axisbelow(True)
        axis.grid(color="#e3ebf3", linewidth=0.8)
        axis.spines[["top", "right"]].set_visible(False)
        axis.spines[["left", "bottom"]].set_color("#a8bbcd")

    fig.text(0.10, 0.943, "Rigid-body drop and floor contact",
             fontsize=22, fontweight="bold")
    fig.legend(handles=handles, loc="upper left", bbox_to_anchor=(0.093, 0.917),
               ncols=len(handles), handlelength=3, frameon=False)
    fig.text(0.10, 0.035, "The shaded interval is enlarged below. "
             "Negative contact distance indicates geometric overlap.", color="#405a71")
    output.parent.mkdir(parents=True, exist_ok=True)
    metadata = {"Title": "Rigid-body drop and floor contact"}
    if output.suffix.lower() == ".svg":
        metadata["Date"] = None
        svg = StringIO()
        fig.savefig(svg, format="svg", metadata=metadata)
        output.write_text("".join(line.rstrip() + "\n" for line in svg.getvalue().splitlines()),
                          encoding="utf-8")
    else:
        fig.savefig(output, dpi=140, metadata=metadata)
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description="Plot the measured drop trajectories")
    parser.add_argument("--trace", action="append", nargs=2,
                        metavar=("CSV", "LABEL"), required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if len(args.trace) > len(STYLES):
        parser.error(f"Provide at most {len(STYLES)} traces")
    plot(args.trace, args.output)


if __name__ == "__main__":
    main()
