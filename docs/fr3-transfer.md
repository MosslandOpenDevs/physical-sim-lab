# FR3 joint and wrist sensing

[Run the experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/) · [Download the archive](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/fr3-transfer.zip) · [File hashes](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/manifest.json) · [Source](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/main/web/public/lab/transfer)

Can the arm infer a hidden socket displacement from its own joint errors? How well does a correction learned at one integration step work at a different step? This is a simulation study of **numerical transfer within MuJoCo**. It includes 1,024 matched test settings and 51,200 simulated trials. It has no real robot measurements.

## Why a second experiment?

The [force-triggered probe](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-probe.md) exposed a large change in outcomes when we halved the integration step. Every correction in that study used a wrist force threshold to start sensing. That would let a nominally joint-only policy benefit from force information. Here a timer starts the motion at 1.880 s in every trial, including free space. We moved to a disjoint evaluation grid and trained new models. The two experiments have different start rules, observations, offsets and clearances. Their scores cannot be ranked together.

The primary comparison was set before evaluation. At an integration step of 0.25 ms, compare joint-only and combined sensing for models trained with either a single integration step or a mix of three. Evaluate wrist-only sensing and repeat at the other three resolutions as diagnostics. Also test each training seed separately at 0.25 ms. The learned controllers never receive the integration step, contact time constant, true target displacement or any test labels.

## Results

The combined joint and wrist policy held for the last 200 ms in **512 of 1,024 settings** when trained on mixed integration steps, compared with **6** for single-step training. With just joint errors and velocities, the counts were **245** and **24**. The mixed wrist-only estimator achieved the largest primary count among the six learned variants, **592**.

The advantage reverses at the original 2 ms training step for all three input families. Mixing steps trades some performance on that grid for improved performance at shorter steps. Adding channels does not guarantee a better result.

![Matched counts for the three input families at four steps, followed by four maps of held outcomes at the primary step.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/fr3-transfer-dark.svg)

| Signal and training | 2 ms | 1 ms | 0.5 ms | 0.25 ms | Held at all four | Changed between 0.5 and 0.25 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Repeat in place | 26 | 26 | 26 | 26 | 26 | 0 |
| Wrist, fixed | 580 | 73 | 62 | 58 | 43 | 16 |
| Wrist, mixed | 503 | 611 | 600 | 592 | 416 | 114 |
| Joints, fixed | 531 | 48 | 29 | 24 | 3 | 25 |
| Joints, mixed | 456 | 433 | 436 | 245 | 164 | 341 |
| Combined, fixed | 566 | 27 | 9 | 6 | 3 | 7 |
| Combined, mixed | 530 | 563 | 533 | 512 | 373 | 133 |
| Known offset | 1,024 | 1,024 | 1,024 | 1,024 | 1,024 | 0 |

The smallest two steps still yield different outcomes. In the mixed wrist case the total drops by only eight, but **114 individual settings change verdict**. We cannot infer numerical convergence from a stable aggregate.

### Where the advantage comes from

Each row below partitions the same 1,024 settings at 0.25 ms. Compare the two training regimes within each input family.

| Inputs | Only fixed held | Only mixed held | Both held | Neither held |
| --- | ---: | ---: | ---: | ---: |
| Wrist | 1 | 535 | 57 | 431 |
| Joints | 13 | 234 | 11 | 766 |
| Combined | 1 | 507 | 5 | 511 |

The [opening example](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?x=3.75&y=-0.25&c=0.75&t=13) was selected after reviewing the results to make the motion easy to see. We filtered for settings where all three mixed variants held, all three fixed variants missed and the fixed combined controller stopped short of 2 mm. The example has the median mixed combined margin among the 95 matching settings. It starts at +3.75 mm in X and −0.25 mm in Y. The fixed combined policy ends at 0.27 mm depth. Its mixed counterpart reaches 25.98 mm with 0.410 mm to the closest wall. [Switch to 2 ms](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?us=2000) at the same location and both hold.

A [different example](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?x=-1.25&y=-2.75&c=0.75&t=23&us=2000&view=gap) illustrates the limits of a strict binary test. At 2 ms, the combined mixed policy misses by about 0.00003 mm in modeled geometry. The decision changes under a smaller step. Such a small computed overlap should not be interpreted as physical measurement precision.

### Magnitude of error and force

The command error is the mean Euclidean distance from the ideal correction. The peak is the nearest-rank 95th percentile of maximum tared force norm across all 1,024 runs per policy. The integral is the mean time integral of that norm. A large force can come from pressing against a blocked opening.

| Controller at 0.25 ms | Mean command error (mm) | P95 peak (N) | Mean force integral (N·s) |
| --- | ---: | ---: | ---: |
| Repeat in place | 3.056 | 157.8 | 178.04 |
| Wrist, fixed | 4.184 | 159.1 | 174.14 |
| Wrist, mixed | 1.045 | 158.2 | 60.92 |
| Joints, fixed | 3.276 | 158.2 | 180.44 |
| Joints, mixed | 1.573 | 158.7 | 110.96 |
| Combined, fixed | 3.773 | 158.5 | 182.92 |
| Combined, mixed | 1.151 | 158.2 | 70.07 |
| Known offset | 0.000 | 56.9 | 12.30 |

Regenerate the full counts, paired transitions, per-clearance and per-time-constant breakdowns and seed checks with `node web/report-fr3-transfer.js`. The paired tables describe this finite test grid. They are not estimates of independent hardware success probabilities.

### Individual fits at 0.25 ms

Each cell counts holds out of 1,024. Disagreement counts positions where at least one fit held and at least one missed. Each individual run uses a single network's correction throughout the trial. Ensemble results use the mean command, so averaging the three hold counts would give a different metric.

| Controller | Seed 1731 | Seed 17 | Seed 37 | Disagreement |
| --- | ---: | ---: | ---: | ---: |
| Wrist, fixed | 49 | 55 | 50 | 47 |
| Wrist, mixed | 563 | 565 | 578 | 175 |
| Joints, fixed | 22 | 27 | 25 | 59 |
| Joints, mixed | 190 | 233 | 274 | 234 |
| Combined, fixed | 17 | 1 | 9 | 23 |
| Combined, mixed | 449 | 470 | 513 | 223 |

For each of the three seeds, all three mixed variants held more often than the corresponding fixed variant at this step. The joint-only mixed controller varies by 84 holds between the lowest and highest counts. A second training run on the same host reproduced all 18 parameter files and the training manifest byte for byte.

## Read a trial

1. Choose [joint inputs](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?a=Joints&b=JointsMix) or [all signals](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?a=Fusion&b=FusionMix). Pick an offset in the map. Both controllers see exactly the same initial trajectory and measurements.
2. Choose **Start sensing** or a [signal in the measurement window](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?ch=8&zoom=1&frame=1030#observations). Each row is scaled to its own maximum absolute reading. Purple shows negative values and green shows positive values. The numerical readout retains the sign and unit. A dot beside a row marks a channel that reaches the chosen controller. Use the arrow keys to move and Enter to select.
3. The correction plot shows predicted residual offsets, calculated as the starting error plus the commanded shift. The origin is ideal. The dashed square shows the geometric tolerance of a perfectly aligned plug. The 3D scene evaluates the actual plug motion, including tilt. Click **Closest wall** to inspect geometric overlap.
4. The [aggregate bars](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/#generalization) use all 1,024 settings. The map and the table below it use only the 256 offsets at the current clearance and time constant. Choose a pair of bars to switch both training regimes while keeping the fixture.
5. **Copy view link** preserves time, speed, sensor channel, camera, controller choices, fixture, integration step, language and theme. **Trace CSV**, **Run JSON** and **Save figure** export the verified pair.

## Protocol

### Motion and observations

The [instrumented model](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/public/robots/assets/fr3-probe.mjb) contains a seven-joint FR3, a 10 × 10 × 40 mm square plug and four independently placed socket walls. The socket center moves between trials. All trials start from the same arm pose. The opening depth is 30 mm, and its width equals 10 mm plus twice the specified per-side clearance. Reported X and Y errors are the nominal plug position minus the socket position in local coordinates.

The arm follows one position trajectory and makes a 1.2 mm lateral probe through +X, +Y, −X, −Y and the center in five 48 ms legs. Contact can prevent the tip from reaching a commanded point. The policy receives 25 samples, from 1.880 to 2.120 s inclusive at 10 ms intervals. The arm then withdraws for 180 ms, shifts for 160 ms and advances for 900 ms. There is one correction. The time horizon is 4 s.

The control period is always 2 ms, with joint targets and applied bias torques held for 1, 2, 4 or 8 physics substeps. Joint readings use the pre-step state. The mount reading comes from the first substep, before integration. The scheduled traces align the two at the **start** of each control interval. The last reading at 4 s is for endpoint inspection only. Peak and integral metrics use the 2,000 intervals starting at 0 through 3.998 s.

| Input family | Observations per time sample | Meaning |
| --- | ---: | --- |
| Force + torque (`Wrench`) | 6 | Three tared forces in N and three torques in N·mm at the simulated plug mount. Includes motion effects. |
| Joints (`Joints`) | 14 | Seven joint target errors in mrad, computed as target minus measured angle, and seven angular velocities in rad/s. |
| All signals (`Fusion`) | 20 | Both families above, in the same order. |

A `Mix` suffix denotes the mixed training regime. The six learned policies receive the known per-side clearance in mm. The policy input is normalized using training rows only. Excluded channels are masked to zero before normalization. No force condition starts or stops the probe. Two diagnostic references perform the identical motion. `Repeat` retries with zero lateral shift. `Oracle` receives the true negative displacement. Only that reference has privileged access to the target.

### Fitting and test sets

| Split | Positions and sampling | Clearance per side | Contact time constant | Physics step |
| --- | --- | --- | --- | --- |
| Training | 4,608 distinct positions | 0.25, 0.50, 1.00 mm | 10, 20, 30 ms | Fixed 2 ms or mixed 2, 1, 0.5 ms |
| Validation | 576 distinct positions | Same as training | Same as training | Common 2 ms for model selection |
| Evaluation | 16 × 16 offsets × 4 socket settings | 0.375, 0.750 mm | 13, 23 ms | Primary 0.25 ms, additional 2, 1, 0.5 ms |

Training and validation positions use a base-2, base-3 Halton sequence in ±4.5 mm, rounded to micrometres. Both coordinates must fall off the 0.25 mm lattice. No position occurs twice. Test offsets run from −3.75 through +3.75 mm on each axis in steps of 0.50 mm. Test clearances and time constants interpolate between training values. The primary step extrapolates below the training range.

Each training regime uses **one** observation window per position. The fixed version always uses 2 ms. The mixed version uses 1,536 windows at each of 2, 1 and 0.5 ms. A Fisher–Yates shuffle with Mulberry32 seed 260415 balances the assignment within each clearance and contact-time group to within one sample. Both windows are archived for every position. They are identical when both use 2 ms. The mixed validation windows are available for reanalysis. All checkpoints are selected on the same 2 ms validation windows, which favors the distribution seen by the fixed models.

### Estimation and scoring

The learning target is the negative two-axis displacement. The model uses conditional flow matching with linear interpolation between standard Gaussian noise and the target divided by 3 mm. A velocity field receives 500 masked signal values, one clearance, two current action coordinates and one time coordinate. Its widths are 504 → 128 → 96 → 64 → 2 with SiLU hidden activations. Standardized inputs are clipped to ±6. Training uses CPU PyTorch, AdamW with initial learning rate 0.002 and weight decay 0.001, cosine decay to 0.0001, batches of 256 and 160 epochs. Every eight epochs the trainer measures mean Euclidean error on the validation rows and retains the minimum. Each variant uses seeds 1731, 17 and 37.

Inference starts at zero and takes 16 Euler steps. We scale back to mm, clip the two components to ±5 mm and average the three predictions before commanding a single shift. This is a supervised displacement estimator with a scripted probing and retry trajectory. It does not learn the probing action.

A **hold** requires a tip-center depth of at least 24 mm and a nonnegative fit margin at all 101 control samples from 3.800 through 4.000 s. The measurement clips the tilted plug box to the socket depth interval and checks all corners and edge intersections against the four interior wall planes. A blank margin indicates no inserted segment. An endpoint fit can occur without a hold. The verdict uses unrounded measurements. The scalar force integral is the sum of tared force norms times 0.002 s. The fit and contact tests are described in the [geometry notes](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-probe.md#geometric-and-load-metrics).

## Files

| File | Contents |
| --- | --- |
| `fixtures.csv` | Fitting and validation positions, deterministic index, split, time constant, clearance, mixed step in µs, signed target and window index. |
| `windows.bin` | 5,184 × 2 × 25 × 20 little-endian float32 values in C order. Index 0 of the second axis is fixed, index 1 follows `mixedUs`. |
| `observations.json` | Channel names, sample timing, assignments and SHA-256 digests of the inputs. |
| `models.json` and 18 parameter files | Architecture, normalization, seeds, validation curves, checks and SHA-256 digests. Each binary stores means, scales, then row-major weights and biases per layer. |
| `scores.csv` | 8,192 evaluations at 2 ms. |
| `dt-1000us.csv`, `dt-500us.csv`, `dt-250us.csv` | 8,192 evaluations per integration step. **The last file is the primary evaluation.** |
| `seeds.csv` | 18,432 additional runs, testing each single model at 0.25 ms. |
| `overview.json` | Full-grid matched counts at the four integration steps. |
| `native.json` | 128 cross-runtime control replays on native MuJoCo. |
| `manifest.json`, `README.md` and `LICENSE` | Data file hashes and counts, this data card, and the repository license. |

The score key is `clearanceMm,timeMs,dxMm,dyMm,controller` plus `seed` for the individual models. `triggerTime` is the fixed start in seconds. Shifts, depths, tip coordinates and fit margins are in mm. `peakN` is the peak force norm in N, `peakTime` is in seconds and `impulseNs` is the force integral in N·s. `seated` describes the endpoint. `held` describes the final 200 ms. Repeated evaluations on the same fixtures are paired. Do not treat all 51,200 rows as independent samples.

A browser CSV contains 4,002 rows across A and B, including both endpoints. In the JSON, `windowChannels` gives all 20 names in order, `joints` contains target errors then velocities and `modelHashes` identifies the three fits used. The exported force norm and the sum of contact normals are different quantities.

### Explore before downloading

[Filter to the 512 combined mixed holds](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=transfer&file=dt-250us.csv&metric=marginMm&controller=FusionMix&result=Held#viewer) to see their fit-margin distribution. A bar selects a half-open interval. The last bin includes the maximum. The histogram keeps its original bins as you narrow the results. A blank field is separate from zero. Median and range exclude blanks. Under HTTPS the browser checks each loaded table against the manifest with SHA-256.

The subset CSV keeps the original column order and unrounded values, in source order. A 3D link places that row in slot A and a reference controller in B. The fitting data and the single-seed rows have no 3D links, because the interactive controller uses the ensemble. The archive browser can check a local file against published hashes without uploading it.

### Verify the archive

Run from the unzipped directory with Python and NumPy.

```python
import csv, hashlib, json
from pathlib import Path
import numpy as np

manifest = json.loads(Path("manifest.json").read_text())
for item in manifest["files"]:
    assert hashlib.sha256(Path(item["path"]).read_bytes()).hexdigest() == item["sha256"]
meta = json.loads(Path("observations.json").read_text())
windows = np.fromfile("windows.bin", dtype="<f4").reshape(meta["shape"])
with open("fixtures.csv") as stream:
    same = np.array([r["mixedUs"] == "2000" for r in csv.DictReader(stream)])
np.testing.assert_array_equal(windows[same, 0], windows[same, 1])
with open("dt-250us.csv") as stream:
    rows = list(csv.DictReader(stream))
for name in sorted({row["controller"] for row in rows}):
    subset = [row for row in rows if row["controller"] == name]
    print(name, sum(row["held"] == "true" for row in subset), len(subset))
```

## Reproduce

From the [organization repository](https://github.com/MosslandOpenDevs/physical-sim-lab), use Node 24 or newer and Python 3.11. The recorded versions were Node 25.4.0, Python 3.11.14, MuJoCo 4.1.0, PyTorch 2.9.1 and NumPy 2.4.6.

```sh
npm --prefix web ci
node --test web/fr3-transfer.test.js
python3 -m unittest discover -s tests -p 'test_probe_bundle.py' -v
python3 scripts/build_cable_site.py _site
python3 -m http.server 8995 --bind 127.0.0.1 --directory _site
```

Open [the local trial](http://127.0.0.1:8995/lab/transfer/). With [Playwright installed separately](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/insertion.md#reproduce), run `NODE_PATH="$pw/node_modules" node web/check-transfer.cjs http://127.0.0.1:8995/` in a second terminal.

For a full read-only audit, replay every matched outcome with pose, contact and sensor tracing enabled. This takes much longer than the unit tests.

```sh
for file in 2000 1000 500 250 seeds; do
  node web/audit-fr3-probe.js "$file" --transfer
done
```

To regenerate the fitting data, weights, results and figures in a clean checkout, use the following sequence. These commands overwrite the corresponding research files.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install mujoco==4.1.0 torch==2.9.1 numpy==2.4.6
node web/collect-fr3-transfer.js
.venv/bin/python scripts/train_fr3_transfer.py
for n in 1 2 4 8; do node web/run-fr3-probe.js --transfer --substeps="$n"; done
node web/run-fr3-probe.js --transfer --seeds
.venv/bin/python scripts/check_fr3_native.py --transfer --output web/public/lab/transfer/data/native.json
node web/plot-fr3-transfer.js
python3 scripts/build_cable_site.py _site
```

## Checks and limits

The [replay audit](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-replay.json) reran 32,768 controller comparisons and 18,432 individual-fit trials under Node 25.4.0 on macOS arm64. All 51,200 summaries agreed with the 2,001-sample replays. The maximum absolute difference was zero for depth, both tip coordinates, closest wall margin, peak force and integrated impulse. For every trial, the input window exactly matched the 25 scheduled samples of the full trace. This checks the recording and replay paths of the same simulator.

For 108 validation predictions, the largest absolute difference between the browser implementation and PyTorch was below 0.000005 mm per component. The check also replaces the excluded channels with non-finite sentinels to ensure that the masks actually remove them.

A separate Python process replays the WASM actuator targets and applied torques using the same MuJoCo version in a native build. It covers 4 fixtures × 8 controllers × 4 integration steps. Across the 128 open-loop replays, the largest tip coordinate difference was below 1.84 × 10⁻¹¹ mm. Maximum differences in joint error and angular velocity were below 2.45 × 10⁻¹² mrad and 1.86 × 10⁻¹⁴ rad/s. This checks implementation consistency. Both runtimes use the same engine and commanded trajectory.

We have one square plug, one prescribed motion, clean sensors, fixed arm dynamics and no communication delays. Learning a system-specific contact signature is possible. Smaller integration steps can still disagree. The simulator supplies exact ground truth for supervision and the diagnostic oracle. This study does not establish robot accuracy, safe force limits or deployment readiness.

## Research context

[Bronars et al.](https://arxiv.org/abs/2610.23849) motivate the question of whether joint history alone can support contact-rich assembly. [Yi et al.](https://arxiv.org/abs/2611.39633) consider joint and haptic information for peg pose estimation. [Zhang et al.](https://arxiv.org/abs/2612.04960) study exploratory demonstrations and force feedback. The randomized training comparison draws on [Peng et al.](https://arxiv.org/abs/1710.06537), and the learning objective draws on [Lipman et al.](https://arxiv.org/abs/2210.02747) and [Tong et al.](https://arxiv.org/abs/2302.00482). Our independent experiment varies numerical resolution and trains a supervised correction. The results are specific to this implementation.
