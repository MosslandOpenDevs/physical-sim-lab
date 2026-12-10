import argparse
from pathlib import Path

import matplotlib
import mujoco

matplotlib.use("Agg")
from matplotlib import pyplot as plt

from run_cable_comparison import CASES, build, measure


PANELS = (
    ("nominal", "Seated", "#00736d"),
    ("misaligned", "Blocked at the mouth", "#aa3729"),
    ("short-slack", "Cable taut before the stop", "#9b500b"),
)


def snapshot(name):
    align_mm, slack_mm, _ = CASES[name]
    xml, metadata = build(name, align_mm, slack_mm, auto_insert=True)
    model = mujoco.MjModel.from_xml_string(xml)
    camera = mujoco.MjvCamera()
    mujoco.mjv_defaultFreeCamera(model, camera)
    camera.lookat[:] = (-0.27, -0.07, 0.44)
    camera.azimuth = 121
    camera.elevation = -21
    camera.distance = 1.60
    with mujoco.Renderer(model, width=640, height=400) as renderer:
        def capture(data):
            mujoco.mj_forward(model, data)
            renderer.update_scene(data, camera=camera)

        result = measure(model, metadata, capture=capture)
        frame = renderer.render()
    return frame, result


def plot(output):
    plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": "#172b43"})
    fig, axes = plt.subplots(1, 3, figsize=(12, 3.95), facecolor="#f0f4fa")
    fig.subplots_adjust(left=0.034, right=0.966, top=0.77, bottom=0.19, wspace=0.045)
    fig.text(0.034, 0.90, "Rack cable insertion · measured end states",
             fontsize=21, fontweight="bold")
    for axis, (name, title, color) in zip(axes, PANELS):
        frame, result = snapshot(name)
        align_mm, _, _ = CASES[name]
        axis.imshow(frame, interpolation="antialiased")
        axis.set_axis_off()
        axis.text(0, 1.042, title, transform=axis.transAxes, fontsize=12, weight="bold", color=color)
        axis.text(
            0, -0.11,
            f"{align_mm} mm offset · {result['available_slack_mm']:+.1f} mm slack\n"
            f"{result['final_insertion_mm']:.2f} mm insertion",
            transform=axis.transAxes, fontsize=10, va="top",
        )
    fig.text(0.034, 0.022, "MuJoCo frames at 4.0 s, with the same camera in all three runs.",
             fontsize=9, color="#405872")
    output.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(output, dpi=156, metadata={"Title": "Rack cable insertion comparison"})
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description="Capture three measured rack cable cases")
    parser.add_argument("--output", type=Path, default=Path("docs/rack-cable-comparison.png"))
    plot(parser.parse_args().output)


if __name__ == "__main__":
    main()
