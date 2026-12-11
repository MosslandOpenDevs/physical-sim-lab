import argparse
import csv
from pathlib import Path

import mujoco
import numpy as np

from run_cable_comparison import DURATION, INSERT_GOAL_MM, build, measure


ALIGNMENT_OFFSETS_MM = range(-45, 46, 5)
SLACK_CHANGES_MM = range(-140, 81, 10)
OUTCOMES = {
    "seated": ("Seated", "#177773"),
    "blocked-at-mouth": ("Blocked at socket mouth", "#963b5a"),
    "taut-before-stop": ("Cable taut before backstop", "#dd9637"),
    "unclassified": ("Unclassified", "#8792a1"),
}


def sweep():
    xml, metadata = build("interactive")
    model = mujoco.MjModel.from_xml_string(xml)
    return [
        {
            "alignment_offset_mm": offset,
            "slack_change_mm": slack,
            **measure(model, metadata, controls=(offset, slack)),
        }
        for slack in SLACK_CHANGES_MM
        for offset in ALIGNMENT_OFFSETS_MM
    ]


def plot(rows, path):
    import matplotlib

    matplotlib.use("Agg")
    from matplotlib import pyplot as plt
    from matplotlib.colors import ListedColormap
    from matplotlib.patches import Patch

    codes = {name: index for index, name in enumerate(OUTCOMES)}
    shape = (len(SLACK_CHANGES_MM), len(ALIGNMENT_OFFSETS_MM))
    outcomes = np.asarray([codes[row["outcome"]] for row in rows]).reshape(shape)
    depths = np.asarray([row["final_insertion_mm"] for row in rows]).reshape(shape)
    colors = [color for _, color in OUTCOMES.values()]
    x, y = ALIGNMENT_OFFSETS_MM, SLACK_CHANGES_MM

    plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": "#172b43"})
    fig = plt.figure(figsize=(11.6, 5.3), facecolor="#f5f8fc", layout="constrained")
    grid = fig.add_gridspec(2, 2, height_ratios=(1, 0.085))
    outcome_axis = fig.add_subplot(grid[0, 0])
    depth_axis = fig.add_subplot(grid[0, 1], sharey=outcome_axis)
    outcome_axis.pcolormesh(x, y, outcomes, cmap=ListedColormap(colors),
                           shading="nearest", vmin=-0.5, vmax=len(colors) - 0.5)
    depth_plot = depth_axis.pcolormesh(x, y, depths, cmap="viridis", shading="nearest",
                                     vmin=0, vmax=140)
    for axis in (outcome_axis, depth_axis):
        axis.set(xlabel="Alignment offset command (mm)", xticks=range(-45, 46, 15),
                 yticks=range(-140, 81, 20))
    outcome_axis.set_ylabel("Cable slack change command (mm)")
    outcome_axis.set_title("Outcome", loc="left", weight="bold")
    depth_axis.set_title("Final insertion depth", loc="left", weight="bold")
    depth_axis.tick_params(labelleft=False)
    fig.colorbar(depth_plot, ax=depth_axis, label="Insertion depth (mm)")
    legend_axis = fig.add_subplot(grid[1, :])
    legend_axis.set_axis_off()
    legend_axis.legend(handles=[Patch(facecolor=color, label=label)
                                for label, color in OUTCOMES.values()],
                       loc="center", ncols=4, frameon=False)
    fig.suptitle(f"Rack cable insertion · {len(rows)} measured runs", weight="bold", fontsize=20)
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=144, metadata={"Title": "Rack cable insertion sweep"})
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description="Measure a grid of rack cable slider settings")
    parser.add_argument("--output", type=Path, default=Path("results/rack-cable-sweep.csv"))
    parser.add_argument("--plot", type=Path, help="Also render the sweep (requires matplotlib)")
    args = parser.parse_args()
    rows = sweep()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", newline="", encoding="utf-8") as output:
        writer = csv.DictWriter(output, fieldnames=rows[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    if args.plot:
        plot(rows, args.plot)
    print(f"MuJoCo {mujoco.__version__}: measured {len(rows)} runs at "
          f"{INSERT_GOAL_MM} mm commanded travel and {DURATION:g} s after insertion command")


if __name__ == "__main__":
    main()
