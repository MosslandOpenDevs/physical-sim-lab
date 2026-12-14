"""Train six fixed-size observation ablations on the scheduled probe data."""

from collections import Counter
from pathlib import Path

import numpy as np

from train_fr3_probe import dataset, fit_models, normalize

DATA = Path(__file__).resolve().parents[1] / "web/public/lab/transfer/data"
MODES = ["Wrench", "WrenchMix", "Joints", "JointsMix", "Fusion", "FusionMix"]
WIDTHS = [504, 128, 96, 64, 2]


def inputs(mode, windows, fit, clearance):
    """Hold sample count, validation windows and architecture fixed across modes."""
    samples = windows[:, 0].copy()
    if mode.endswith("Mix"):
        samples[fit] = windows[fit, 1]
    if mode.startswith("Wrench"):
        samples[:, :, 6:] = 0
    if mode.startswith("Joints"):
        samples[:, :, :6] = 0
    return normalize(samples, fit, clearance)


def main():
    data = dataset(DATA, timed=True)
    rows, windows, train, _, _, observations = data
    assert observations["study"] == "timed-probe-v1"
    assert len(rows) == 5184 and train.sum() == 4608
    assignments = np.asarray([int(r["mixedUs"]) for r in rows])
    for mask, n in [(train, 1536), (~train, 192)]:
        assert Counter(assignments[mask]) == {2000: n, 1000: n, 500: n}
    same = assignments == 2000
    assert np.array_equal(windows[same, 0], windows[same, 1])
    assert np.all(np.isfinite(windows))
    fit_models(DATA, MODES, WIDTHS, inputs, data, study=observations["study"],
               validationRegime="2000us", channels=observations["channels"])


if __name__ == "__main__":
    main()
