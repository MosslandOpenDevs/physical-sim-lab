# FR3 contact probe

[Run the comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/) · [Download the data](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/data/fr3-probe.zip) · [File hashes](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/data/manifest.json) · [Source](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/main/web/public/lab/probe)

How much does a robot learn from moving sideways during contact? This experiment compares a single sensor sample, a stationary lateral target and a small exploratory motion. It also tests the sensitivity of the learned policies to the simulator's integration step.

## A reversal worth inspecting

1. Open the [15 ms case](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?x=1&y=2&c=0.5&t=15). The socket is displaced along both axes. Dwell holds the plug. The lateral probe stops near the opening.
2. [Switch the contact time constant to 25 ms](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?x=1&y=2&c=0.5&t=25&view=gap). Both reach the required depth. Dwell overlaps a wall by about 9 µm. The lateral probe clears the tightest wall by about 69 µm.
3. [Reduce the integration step to 1 ms](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?x=1&y=2&c=0.5&t=25&us=1000&view=gap). Both miss the hold criterion. Use the table below the map to compare all four integration steps at the same offset.

This is the only swap between “only Dwell held” and “only the lateral probe held” among 867 matched offsets and clearances at the reference step. We selected it after reviewing the results. The tiny gaps describe modeled geometry. They do not establish micrometre accuracy.

[![Wrist torque about Y in a 240 ms measurement window. The dots mark readings used by the correction policy.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/probe-window.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?t=25&zoom=1&ch=5&frame=981&speed=0.1)

[Full-arm view](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/probe-arm.webp) · [Example of the exported comparison figure](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/probe-figure-en.webp)

## Controlled setup

A simulated FR3 carries a square 10 × 10 × 40 mm plug toward a four-wall opening 30 mm deep. The initial joint positions, approach and target are identical across the hidden offsets. Before each trial we displace four [MuJoCo mocap bodies](https://mujoco.readthedocs.io/en/stable/modeling.html#mocap-bodies) as a group and adjust their spacing. They then stay fixed. The X and Y errors are the nominal plug position minus the socket center in local coordinates. Each axis runs from −4 to +4 mm in steps of 0.5 mm. The per-side clearance is 0.25, 0.50 or 1.00 mm, so the opening width is 10.50, 11.00 or 12.00 mm. Each setting uses a 15 or 25 ms contact time constant. All seven controllers see the same 1,734 settings.

The full-arm view uses the model's collision meshes. The bench and support provide visual context only. Cutaway hides the front wall in the drawing. A stripe marks the 24 mm depth requirement. The red contact dot is the strongest positive plug contact above a summed normal load of 0.05 N. The force chart uses a separate measurement.

### What a controller can observe

Two simulated [site sensors](https://mujoco.readthedocs.io/en/stable/XMLreference.html#sensor-force) measure forces and torques between the plug mount and its parent in the mount frame. We subtract their static values at the starting pose. The resulting wrench includes motion and contact effects. We record forces in N and torques in N·mm. No observation noise or communication latency is added.

At the first force norm above 5 N, the policy receives a window beginning with that reading, sampled every 10 ms through 240 ms. At both endpoints inclusive this gives 25 readings. Dwell and the lateral probe share the axial command. Both advance 0.35 of a waypoint over the first 60 ms, then hold that axial target. The probe also commands a smooth sequence of lateral offsets through +X, +Y, −X, −Y and back to center at 48 ms per leg. Each extreme is 1.2 mm from the center. The actual tip can be constrained by contact.

After measurement the arm withdraws for 180 ms, shifts for 160 ms, and advances over 900 ms. It attempts one correction, bounded to ±5 mm per axis. A run without a trigger continues the direct approach. The four-second limit includes sensing and recovery.

| Browser label | Data identifier | Information used for the correction |
| --- | --- | --- |
| Straight | Straight | No correction |
| Single sample | Snapshot | First six-axis sample, with the same dwell time as Dwell |
| Dwell | Dwell | 25 six-axis samples without lateral probing |
| Axial only | Axial | 25 axial force values during probing |
| Lateral probe | Sweep | 25 six-axis samples during probing |
| Ridge fit | Ridge | The same input as Sweep, fitted with ridge regression |
| Known offset | Oracle | Privileged true offset after the same probing motion |

The learned methods receive the known clearance. The offset, contact constant, step size, contact positions and joint states are hidden. Every correcting policy shares the force-norm trigger, so Axial uses the full force vector for triggering even though its network receives only Fz. Oracle provides a diagnostic reference and cannot be used as a blind policy.

### Geometric and load metrics

We express all eight box corners in the socket frame and clip the plug to the 0–30 mm depth interval. The largest absolute X or Y coordinate over the remaining corners and edge-plane intersections gives the required half-width. The **fit margin** is half the opening width minus this value. Above the opening the margin is undefined. The dashed tip projection is then only an alignment guide. Inside the opening the overhead plot shows the projected inserted segment, with wall overlap hatched in red. The two closest-wall views share a scale when both have an inserted segment.

A final fit requires a tip-center depth of at least 24 mm and a nonnegative margin. A hold requires both criteria at all 101 samples from 3.800 through 4.000 s. A late fit passes at the endpoint but fails part of this interval. Shallow takes priority when the depth is insufficient. Other failures are marked as wall overlap. Tests use unrounded values.

Peak force is the maximum sampled norm of the tared force. The reported integral sums that norm times 0.002 s over all 2,000 control samples. It is a scalar load exposure. P95 uses the nearest-rank convention over all trials, including failures.

## Training and evaluation

We sampled 5,184 distinct offset pairs using a base-2, base-3 Halton sequence in ±4.5 mm. Coordinates are rounded to micrometres. A pair is excluded if either coordinate lands on the evaluation grid. The nine combinations of training clearance and contact time constant (10, 20, 30 ms) each have 512 training and 64 validation fixtures. Every fixture was run twice, with and without lateral probing. The label for a triggered window is the negative of the hidden offset. These are privileged correction labels, independent of trial success.

4,511 of 4,608 training fixtures and 565 of 576 validation fixtures triggered. The other fixtures remain in the index with blank labels. The trainer reads the index, paired windows and their manifest. Test offsets and contact constants are disjoint from fitting. All partitions share the same simulated robot, plug, clearances and socket family.

The four neural variants use the same conditional flow matching objective. A standard Gaussian source is interpolated toward the two-axis target divided by 3 mm. A network predicts the path velocity given the masked, standardized window, clearance, interpolated action and time. Hidden widths are 128, 96 and 64 with SiLU activations. We fit each variant with seeds 1731, 17 and 37 using AdamW for 160 epochs. Every eight epochs we score mean Euclidean action error on the validation split and keep the lowest. Inference uses 16 Euler steps from zero, clips each component and averages the three actions. The three independent fits are also replayed separately. The ensemble is evaluated in its own simulation. It is not a majority vote.

The experimental question draws on [Zhang et al., FINEST](https://arxiv.org/abs/2612.04960). The objective draws on [Lipman et al., Flow Matching](https://arxiv.org/abs/2210.02747) and [Tong et al., conditional flow matching](https://arxiv.org/abs/2302.00482). Our square fixture, prescribed probe, single correction and models are independent implementations. We make no claim to reproduce published scores or establish hardware performance.

## Step sensitivity

![Counts out of 1,734 at each integration step. The lower four maps show the Dwell results for a 0.50 mm per-side clearance and a 15 ms contact time constant.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/fr3-probe-stability.svg)

| Controller | 2 ms | 1 ms | 0.5 ms | 0.25 ms | Held at all four | Changed hold |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Straight | 46 | 46 | 46 | 46 | 46 | 0 |
| Single sample | 987 | 322 | 131 | 121 | 46 | 1,061 |
| Dwell | 1,032 | 193 | 159 | 165 | 109 | 950 |
| Axial only | 203 | 181 | 165 | 168 | 79 | 248 |
| Lateral probe | 673 | 293 | 145 | 126 | 97 | 629 |
| Ridge fit | 192 | 77 | 132 | 120 | 31 | 271 |
| Known offset | 1,722 | 1,722 | 1,722 | 1,722 | 1,722 | 0 |

Each column covers the same 1,734 physical settings. **Changed hold** counts unique settings with both outcomes across the four integrations. The 2 ms models are frozen. At each refinement the target and bias compensation are held over the substeps. The force sensor is sampled once on the first substep of each control interval and the pose is sampled at its end. The trigger, feedback and corrections are recomputed independently. The force trace omits peaks between sensor readings. The first integration's results do not transfer reliably to the shorter steps.

At 2 ms Dwell alone held for 449 settings, the lateral probe alone for 90, both for 583 and neither for 612. At 1 ms the corresponding four counts are 79, 179, 114 and 1,362. The same number of settings triggered at every resolution (1,692). A trigger alone does not ensure the controller sees the same six-axis window.

At 0.5 and 0.25 ms, 42 individual Dwell outcomes and 41 lateral probe outcomes still differ. The smallest step is a sensitivity check. It is not a physical reference. The contact time constant and the integration step control different parts of the experiment.

### Individual training seeds

| Policy | 1731 | 17 | 37 | At least one disagreement |
| --- | ---: | ---: | ---: | ---: |
| Single sample | 979 | 825 | 984 | 446 |
| Dwell | 1,005 | 1,045 | 988 | 267 |
| Axial only | 203 | 201 | 184 | 142 |
| Lateral probe | 648 | 634 | 649 | 227 |

Each fit receives its own 1,734 closed-loop evaluations at 2 ms. The final column counts settings where at least one fit held and one did not. Treat repeated fits, policy comparisons and integration refinements as matched observations. They share fixtures.

## Files and units

The public archive contains 69,360 four-second evaluations and a separate fitting dataset. The evaluation count includes 48,552 primary runs (1,734 × 7 × 4) and 20,808 individual seed runs (1,734 × 4 × 3). Keep trials with the same physical key together when designing a downstream split.

| File | Contents |
| --- | --- |
| `fixtures.csv` | 5,184 fitting and validation pairs, split, target labels in mm, and zero-based index into the binary. Blank means no trigger. |
| `windows.bin` | 5,076 triggered pairs × 2 motions × 25 samples × 6 channels. Little-endian float32, C order. |
| `observations.json` | Dimensions, motion order, units and hashes of the fitting data and robot. |
| `models.json` and 13 parameter binaries | PyTorch versions, seeds, validation curves and checks, SHA-256 digests, per-input means and scales followed by row-major weights and biases. |
| `scores.csv` | 12,138 reference trials at 2 ms. |
| `dt-1000us.csv`, `dt-500us.csv`, `dt-250us.csv` | 12,138 trials per step with the same controllers and fixture order. |
| `seeds.csv` | 20,808 individual-seed runs at 2 ms. |
| `native.json` | Maximum component differences for 28 open-loop control replays in native MuJoCo. |
| `manifest.json`, `LICENSE`, `README.md` | File metadata, repository license and this data card. The robot binary is separate. |

The key within a score file is `clearanceMm,timeMs,dxMm,dyMm,controller`, plus `seed` where present. The common trigger time and peak time are in seconds. `shiftX,shiftY` are commanded displacements in mm. Blank means no correction. `tipX,tipY,depthMm` describe the actual tip in the socket frame at 4 s. `marginMm` is signed and blank if no part intersects the socket slab. `peakN` and `impulseNs` are the peak and integral of the sampled force norm. `seated` and `held` retain distinct endpoint and interval criteria.

The browser's **Trace CSV** exports 4,002 samples across A and B, including time zero. The force sensors and the sum of plug contact normals occupy separate columns. The contact point is in world metres. Joint positions are in radians. **Run JSON** includes the SHA-256 digests of the active model and weights, a share link, individual network predictions and the sensor windows. **Save figure** includes both views at the selected time, the selected sensor channel and the simulation settings.

After unzipping, load the paired windows and verify all data payloads with Python and NumPy.

```python
import hashlib, json
from pathlib import Path
import numpy as np

for item in json.loads(Path("manifest.json").read_text())["files"]:
    blob = Path(item["path"]).read_bytes()
    assert hashlib.sha256(blob).hexdigest() == item["sha256"]
meta = json.loads(Path("observations.json").read_text())
windows = np.fromfile("windows.bin", dtype="<f4").reshape(meta["shape"])
np.testing.assert_array_equal(windows[:, 0, 0], windows[:, 1, 0])
print(meta["channels"], windows.shape)
```

## Reproduction

Use the [organization repository](https://github.com/MosslandOpenDevs/physical-sim-lab) with Node 24 or later and Python 3.11. The recorded run used Node 25.4.0, MuJoCo 4.1.0, PyTorch 2.9.1 on CPU and NumPy 2.4.6. The instrumented [MJB](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/public/robots/assets/fr3-probe.mjb) has SHA-256 `42d2d53fe40c841d841fff1e162146667004c088beb8531342c4a333f33feccc`. See the [model license](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/public/robots/assets/fr3-LICENSE.txt). The optional command `python scripts/build_open_robots.py --probe-only` rebuilds it from the pinned model source.

For a read-only verification of the committed results and the browser build, run the following from the repository root.

```sh
npm --prefix web ci
node --test web/fr3-probe.test.js
python3 -m unittest discover -s tests -v
python3 scripts/build_cable_site.py _site
python3 -m http.server 8995 --bind 127.0.0.1 --directory _site
```

Open [the local study](http://127.0.0.1:8995/lab/probe/). With [Playwright installed separately](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/insertion.md#reproduce), run `NODE_PATH="$pw/node_modules" node web/check-probe.cjs http://127.0.0.1:8995/ "$pw/captures"` in another shell. For the slower full-trace check, run `node web/audit-fr3-probe.js 2000` and repeat with `1000`, `500`, `250` or `seeds`.

**[Complete replay audit](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-replay.json).** We reran the four step sizes (48,552 records) and the individual fits (20,808 records) with the browser simulator under Node 25.4.0 on macOS arm64. Each replay produced 2,001 samples. First threshold crossing, final seating and the hold over the last 200 ms agreed with all 69,360 records. The maximum absolute difference was zero for depth, both tip coordinates, closest wall margin, peak force and integrated impulse. The check compares recorded summaries to fresh traces. It does not test a second physics model.

To regenerate the research files, run these commands in order in a clean checkout. They overwrite the recorded files. Training and re-evaluation take longer than testing the committed results.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install mujoco==4.1.0 torch==2.9.1 numpy==2.4.6
node web/collect-fr3-probe.js
.venv/bin/python scripts/train_fr3_probe.py
node web/run-fr3-probe.js
node web/run-fr3-probe.js --seeds
for n in 2 4 8; do node web/run-fr3-probe.js --substeps="$n"; done
.venv/bin/python scripts/check_fr3_native.py --output web/public/lab/probe/data/native.json
node web/plot-fr3-probe.js
```

**Independent runtime check.** The native script replays the initial state, wall poses, actuator targets and applied joint torques from WASM in MuJoCo's native Python package. Across 28 trials of 2,000 steps each, the maximum component differences were below 2 × 10⁻¹¹ mm in tip position, 3 × 10⁻¹¹ N in force and 2 × 10⁻⁹ N·mm in torque. This is an open-loop test of one engine on two runtimes at the same 2 ms step. It cannot validate real contacts, numerical convergence or feedback robustness. The browser network decoder is checked separately against saved PyTorch predictions on six validation windows per fit. Training may vary across platforms.
