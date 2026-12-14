# One prediction or sixteen?

[Run the insertion](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/) · [Compare all seeds](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#results) · [Inspect the data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=step&file=clean.csv&metric=errorMm#viewer) · [Download the archive](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/data/fr3-step.zip)

A simulated FR3 probes a square opening and gets one chance to correct its aim. One network reads 25 wrist samples and proposes a two-axis displacement. Does a longer calculation produce more successful insertions?

**Sixteen flow evaluations improved hold counts in all three training runs. A single direct regression had the most holds of any learned controller in each run.** These findings apply to this fixed grid of contacts. The policy predicts a single vector with a unique target, a setting in which regression is a strong baseline.

[![One call stops at the rim while 16 calls with the same weights let the plug enter.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/fr3-step-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/)

## Inspect an individual decision

1. In the [opening pair](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?a=Flow1&b=Flow16&x=2.64&y=0.24&c=0.4&t=14), the plug starts 2.64 mm to the right and 0.24 mm along Y. Keep the same checkpoint and change only the number of network evaluations. The final depths are 0.314 and 25.983 mm.
2. At [2.120 s](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?frame=1060&zoom=1#action), inspect the wrist signal and step through the predictions. The diamond is the ideal correction. Switch to **Actual tip** to see physical motion after withdrawal. The robot receives just the final displacement.
3. [Freeze five readings](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?x=-3.6&y=-1.2&c=0.7&t=14&a=Regressor&b=Regressor&rb=frozen&channel=0&frame=1055&zoom=1#signals). Drag across the sensor samples and use **Show in 3D**. The sensor still measures a changing force. Only the controller input is frozen.
4. Use **Next split** or the map's arrow keys to change the physical fixture. The colored labels give the archived outcome at the end of the run. The measurements below each view follow the playhead. Space pauses playback. Left and right step by 2 ms, or by 50 ms with Shift, when focus is outside the controls.

These examples were selected after evaluation. The primary grid, operating conditions, seeds, losses, baseline methods and measures were fixed before fitting. The runtime exchange and gap checks below are follow-up diagnostics.

## Matched results

Each cell gives the number of holds out of **1,024**. Three numbers follow seeds **1731 / 17 / 37** in that order. The scenarios reuse the same positions. They are paired tests and should not be pooled as independent samples.

| Controller | Network calls | Full signal, 0.25 ms | Last 50 ms frozen, 0.25 ms | Full signal, 2 ms |
| --- | ---: | ---: | ---: | ---: |
| No correction | 0 | 20 | 20¹ | 20 |
| Direct regression | 1 | **638 / 553 / 589** | 248 / 130 / 134 | 574 / 538 / 563 |
| Flow matching | 1 | 433 / 474 / 499 | 95 / 84 / 61 | 420 / 462 / 507 |
| Flow matching | 16 | 547 / 543 / 572 | 101 / 94 / 72 | 497 / 521 / 513 |
| MeanFlow | 1 | 514 / 440 / 439 | 82 / 100 / 48 | 432 / 466 / 466 |
| MeanFlow with direction loss | 1 | 355 / 361 / 460 | 96 / 63 / 111 | 406 / 437 / 456 |
| Exact offset supplied | 0 | 1,024 | 1,024¹ | 1,024 |

¹ Both references ignore wrist measurements. Their original runs are reused for the freeze view. Only learned policies were rerun in that condition. The known-offset reference sees privileged information and is excluded from comparisons between learned controllers.

[![Hold counts for every seed with and without a 50 ms outage. Direct regression loses 401 previously held cases but gains 11 at seed 1731.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/fr3-step-dark.svg)](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#results)

### When did the extra computation help?

The two flow budgets use **identical weights** within a seed. Model selection used 16 steps, which may favor that budget. With the full signal at 0.25 ms, 16 calls gained more holds than they lost, but individual decisions also flipped in the opposite direction.

| Seed | Neither held | Only one call held | Only 16 calls held | Both held |
| ---: | ---: | ---: | ---: | ---: |
| 1731 | 447 | 30 | 144 | 403 |
| 17 | 423 | 58 | 127 | 416 |
| 37 | 415 | 37 | 110 | 462 |

The direction term reduced holds at two seeds and increased them at one. At seed 1731, a 50 ms freeze changed direct regression from 638 to 248 holds. Of those trials, 401 lost their hold, 11 newly held, 237 held in both and 375 held in neither.

### Errors and loads

The following measurements use seed 1731 and the primary, full-signal 0.25 ms study. Error is the Euclidean distance between the clipped command and the exact offset correction. P95 is the observation at rank `ceil(0.95 n)` in ascending order.

| Controller | Mean error (mm) | Median (mm) | P95 (mm) | P95 peak wrist force (N) |
| --- | ---: | ---: | ---: | ---: |
| No correction | 2.934 | 3.129 | 4.464 | 157.83 |
| Direct regression | 0.926 | 0.407 | 3.477 | 158.18 |
| Flow, one | 1.254 | 0.673 | 4.370 | 158.24 |
| Flow, sixteen | 1.111 | 0.489 | 4.364 | 158.19 |
| MeanFlow | 1.193 | 0.565 | 4.398 | 158.30 |
| MeanFlow with direction loss | 1.335 | 0.871 | 4.310 | 158.27 |
| Exact offset supplied | 0 | 0 | 0 | 56.90 |

The learned controllers have similar upper-tail peak forces even when their hold counts differ. A higher hold count alone is insufficient evidence of lower load.

## Simulation and scoring

The [instrumented FR3 model](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/public/robots/assets/fr3-probe.mjb) runs in MuJoCo 4.1.0. The plug measures 10 × 10 × 40 mm. Four fixed walls surround a square bore 30 mm deep. A cutaway hides the front wall. The colored stripes, holder, screws, edge rounding and depth scale are display geometry. All four walls participate in the contact calculation.

- Each X and Y takes 16 values from −3.60 through +3.60 mm at a spacing of 0.48 mm. Add two per-side clearances (0.4 and 0.7 mm) and two contact time constants (14 and 24 ms). A positive offset means the nominal plug position is positive relative to the socket in its local frame. No test XY pair occurs in the fitting set.
- The 2 ms control period contains eight 0.25 ms integration steps for the primary and frozen conditions, or one 2 ms step for the coarse comparison. Changes in resolution can alter both the input signal and the reinsertion. The contact time constant is a solver setting.
- At 1.880 s, a commanded probe visits +X, +Y, −X, −Y and the center in five 48 ms legs at a lateral radius of 1.2 mm. Contact may deflect the tip. Six tared wrist readings are sampled every 10 ms through 2.120 s, including both endpoints. The force components are in N and torques in N·mm. The policy also receives the clearance per side. It cannot read the arm pose, true offsets, contact time constant or solver state.
- In the freeze condition, samples 20 through 24 (zero-based) receive the value of sample 19, at 2.070 s, before normalization. The simulated sensor and force history remain intact.
- The arm withdraws until 2.300 s, applies the chosen correction over 160 ms, reinserts over 900 ms and maintains the target until 4 s. The no-correction reference follows this entire sequence with a zero shift.
- **Seated** requires the tip center to reach a depth of at least 24 mm and the whole inserted portion to fit inside the square bore. Clip the oriented box against depths 0 and 30 mm, then measure the minimum gap to any of the four walls. A negative gap indicates overlap. A blank means no intersection with the depth interval. **Held** requires seating at every one of the 101 samples from 3.800 to 4.000 s inclusive. Motion between 2 ms samples remains untested by this label.
- The wrist force is the norm of three tared components. The red point in the cutaway indicates the strongest normal contact when summed normal load exceeds 0.05 N. These two force measures describe different quantities. Peak and impulse use 2,000 interval-start readings at 0 through 3.998 s. The impulse is a left sum of the magnitude, in N·s. The 4 s force is display-only.

## Learning and numerical checks

We independently adapted the mean-velocity identity from [Geng et al., Mean Flows for One-step Generative Modeling](https://arxiv.org/abs/2505.13447) and the direction loss and central difference in equations 12 and 14 of [Fang et al., OMP, ICML 2026](https://proceedings.mlr.press/v306/fang26h.html). This small supervised vector task omits the separate dispersive term and the paper's larger environments. It tests two design choices on our model. It makes no claim to reproduce the paper's benchmark scores.

Training uses the [joint and wrist study](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-transfer.md#fitting-and-test-sets) data. Select window 1, the mixed-resolution window, and the first six channels. Each of the 4,608 training positions contributes once, 1,536 at each of 2, 1 and 0.5 ms. The 576 validation positions use 2 ms. The fitting clearances are 0.25, 0.5 and 1 mm with contact time constants of 10, 20 and 30 ms. The held-out experiment changes several factors together.

Time-specific means and standard deviations come only from the fitting rows. Clip normalized inputs to ±6. Use a 155 → 128 → 96 → 64 → 2 SiLU MLP with 38,690 parameters. Inputs are 150 sensor values, one clearance, two state coordinates, `t` and `t − r`. Direct regression zeroes the last four. All models target the negative two-axis offset in units of 3 mm.

For target `x` and standard Gaussian noise `ε`, set `z = (1 − t)x + tε` and `v = ε − x`. Flow matching learns `v` at a uniform time `t` with `r = t`. The two mean-velocity models sample two uniform times and order them as `r ≤ t` for 25% of rows, with `r = t` otherwise. The stopped target is `v − (t − r) du/dt`. We estimate the derivative of `u(z,r,t)` in direction `(v,0,1)` using a centered difference with step 0.001. The implemented inputs `t` and `t − r` both change in that difference. The aligned variant adds `−0.02 log(max(10⁻⁶, (1 + cos(u,v))/2))` to the mean squared loss.

All fits use 160 epochs of AdamW with batch size 256, weight decay 0.001 and cosine decay from 0.002 to 0.0001. Checkpoints are scored every eight epochs by validation mean correction error. One step is used for regression and both MeanFlow methods, sixteen for flow matching. Each seed produces a separate model. At inference we start at zero for deterministic comparisons and use one or sixteen explicit Euler steps from time 1 to 0. Each component is clipped to ±5 mm. No model was selected using the new trial outcomes.

The 120 exported validation predictions agree with PyTorch to within 0.000002 mm per coordinate. For each of the six mean-velocity fits, 64 validation inputs also compare the finite difference with a forward-mode automatic derivative. The largest absolute discrepancy was below 0.000968, and the largest ratio of RMS error to reference RMS was below 0.000187. All 46,080 learned commands in the three study tables can be regenerated from the released wrist windows in JavaScript. On those same inputs, the largest coordinate discrepancy from a separate PyTorch calculation was below 0.0000034 mm.

## Reproducibility near the boundary

The independent Python path replans the arm, acquires its own observations and runs CPU PyTorch with float32 parameters. It shares the compiled robot, MuJoCo version, geometry and learned weights. It copies the state at 2.300 s within each fixture because all pre-correction commands are identical. Browser results use float32 inputs and parameters with JavaScript number arithmetic. All 50,176 primary native rollouts exclude browser trajectories, predictions and solver states.

| Signal and step | Matched trials | WASM holds | Native holds | Hold labels differ | Final fit differs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full, 0.25 ms | 17,408 | 8,461 | 8,464 | 3 | 41 |
| Frozen, 0.25 ms | 15,360 | 1,519 | 1,516 | 3 | 35 |
| Full, 2 ms | 17,408 | 8,302 | 8,301 | 1 | 16 |

[Inspect the seven disagreements](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#boundary). A follow-up replay passes both commands into each implementation. For all seven trials, using the same two-vector yielded the same hold verdict across implementations. Swapping the vector changed the verdict in both. This localizes the observed sensitivity to the command on these seven cases. It does not establish agreement at other settings or distinguish all sources of command variation.

[![Four exchanged-command histories at grid position 110. Two samples fail with the browser command.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/fr3-cross-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#boundary)

Across all runs, the largest absolute final depth difference reached 0.3841 mm after rounding up. The largest peak wrist force difference reached 1.316 N after rounding up. All paired records had matching gap availability. These are implementation comparisons **within one simulation engine**. There is no hardware validation, measured failure distribution or physical accuracy claim.

### How much does the wall-gap rule matter?

[Rescore the same trajectories](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?um=50#sensitivity) at ten thresholds from −50 to +100 µm while keeping the 24 mm depth requirement fixed. Positive values require extra clearance. Negative values allow numerical overlap. Only zero is used for the published primary outcomes. These counts use seed 1731 with the full signal and 0.25 ms integration, out of 1,024 placements each.

| Required gap | −50 µm | −1 µm | 0 µm | +1 µm | +50 µm | +100 µm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Direct regression | 756 | 665 | 638 | 633 | 600 | 554 |
| Flow, one call | 665 | 466 | 433 | 432 | 391 | 351 |
| Flow, sixteen calls | 710 | 566 | 547 | 547 | 516 | 483 |

Allowing just 1 µm of overlap added 33 holds for one call and 19 for sixteen calls. Requiring 1 µm of positive clearance lost one hold and zero holds respectively. This asymmetry matters when comparing insertion scores near a contact boundary. Use **Find a change** to replay a specific placement, keeping the standard score on the map.

[![The same two policies at ten gap thresholds. At +50 µm they hold in 391 and 516 cases.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/fr3-threshold-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?um=50#sensitivity)

## Inference time

[Run the benchmark in this browser](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#timing) or inspect the [recorded block times](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-step-timing.json). One Apple M4 Pro ran the benchmark while low-priority CPU simulations were active. The unit is milliseconds per correction. Each cell is the median and 95th percentile of **155 block averages**. These measurements cannot establish worst-case latency or a real robot control rate.

| Environment | Direct | Flow, one | Flow, sixteen | MeanFlow | With direction |
| --- | ---: | ---: | ---: | ---: | ---: |
| Node 25.4.0 | 0.039 / 0.050 | 0.038 / 0.054 | 0.599 / 0.673 | 0.038 / 0.052 | 0.037 / 0.044 |
| Chrome 158 worker | 0.042 / 0.046 | 0.042 / 0.046 | 0.661 / 0.684 | 0.042 / 0.045 | 0.042 / 0.045 |
| Playwright WebKit 27.2 worker | 0.031 / 0.031 | 0.031 / 0.031 | 0.477 / 0.500 | 0.031 / 0.031 | 0.031 / 0.039 |

The timing harness uses seed 1731, the full-signal evaluation bank and a stride of 367 modulo 1,024. A 16-call pilot produced zero-duration blocks in WebKit. We increased the block size for every environment. Five fresh Node processes or browser contexts each time 31 blocks of 128 corrections per method, rotating the order every block. After a separate first call, each method warms up for 128 corrections. Normalization, prediction and clipping are timed. Decoding and first-call measurements are separate. Fetching the model, acquiring the signal, inverse kinematics, physics and rendering are excluded. Timer quantization is visible even at 128 calls. Small ties do not demonstrate identical speeds.

With the same Playwright setup as the display checks, use `node web/profile-fr3-step.cjs http://127.0.0.1:8995/ timing.json` and keep both Chromium and WebKit installed. A slower device may take several seconds to finish a single run.

## Files and units

The [manifest](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/data/manifest.json) lists SHA-256 hashes for 27 research files. The downloadable ZIP also includes this guide, the manifest and the repository license. The [training archive](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/fr3-transfer.zip) contains the separate fitting windows.

| File | Meaning |
| --- | --- |
| `grid.csv` | 1,024 settings in clearance, contact time, Y, X order. The last coordinate changes fastest. |
| `evaluation.bin` and `evaluation.json` | Little-endian float32. Shape 2 × 1,024 × 25 × 6 for integration steps 250 and 2,000 µs. Ordered Fx, Fy, Fz, Tx, Ty, Tz. Apply the freeze to a copy of the first layer. |
| `models.json` and 12 parameter files | Seeds, learning curves, internal checks and parameter hashes. Each binary starts with 151 float32 means and 151 scales, then row-major weight matrices and biases per layer, all little-endian. |
| `clean.csv`, `frozen.csv`, `coarse.csv` | One row per fixture, method and seed. Each file contains 17,408, 15,360 or 17,408 rows respectively. The two references have blank seeds. |
| `native/*.csv` | Matched native runs in the same order. |
| `report.json` | Aggregate statistics, directional changes and 1,024 outcome codes per method, seed and scenario. H indicates held, L late seating, S shallow, I wall interference. |
| `native/checks.json` and `native/cross.json` | Native comparisons, 92 final-fit differences and the four command replays for each of the seven hold differences. |
| `hold.bin` and `hold.json` | Little-endian float64. For each scenario use its byte offset and shape from the JSON. Axes are implementation, row in the corresponding CSV, then minimum depth and minimum gap in mm. A missing gap is NaN. |

Offsets, commanded shifts, depths, tip coordinates, gaps and correction errors are in mm. Times are seconds except `timeMs`. Force and impulse are N and N·s. A downloaded comparison CSV contains 4,002 records. The JSON includes both 2,001-sample traces, local plug poses, seven joint angles, target errors in mrad and velocities in rad/s, both raw and received inputs, the estimated corrections, reference summaries and hashes. Empty CSV cells mark unavailable measurements. `load` in the JSON is the sum of contact normals in N.

## Reproduce

Local checks used macOS 27.2.1 on Apple silicon, Node 25.4.0, Python 3.11.14, MuJoCo 4.1.0, NumPy 2.4.6 and PyTorch 2.9.1 CPU. The JavaScript tests in CI use Node 24. Check the versions, especially the physics build, before comparing results on another platform.

```bash
npm --prefix web ci
node --test web/fr3-step.test.js
python3 scripts/build_cable_site.py _site
python3 scripts/verify_lab_downloads.py --site _site
python3 -m http.server 8995 --directory _site
```

Open [the local experiment](http://127.0.0.1:8995/lab/step/). Save JSON and CSV at the same settings. To validate the recording against a fresh simulation in the checked-out project, run the following in a second shell.

```bash
node web/verify-fr3-step.js fr3-step.json fr3-step.csv
node web/report-fr3-step.js --verify
node web/cross-fr3-step.js --verify
node web/benchmark-fr3-step.js 1731
```

The verifier derives file paths from the local study. It checks the settings, reference records, weights and every trajectory value, with a numerical tolerance of 0.00001 in each field's units. It requires the CSV to match the saved JSON exactly. Rendering details such as camera position do not affect the numerical comparison.

The complete run is CPU-intensive. These commands write new training and native artifacts outside the source tree. They assume the checked-in browser weights, observations and primary tables. Remove `--verify` from the collection and simulation commands only to regenerate the corresponding browser files in a working copy.

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install mujoco==4.1.0 torch==2.9.1 numpy==2.4.6
export VECLIB_MAXIMUM_THREADS=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
dest=$(mktemp -d)
.venv/bin/python scripts/train_fr3_step.py --output "$dest/training"
cmp "$dest/training/models.json" web/public/lab/step/data/models.json
node web/collect-fr3-step.js --verify
mkdir -p "$dest/hold"
for name in clean frozen coarse; do
  node web/run-fr3-step.js "$name" --verify
  .venv/bin/python scripts/run_fr3_step_native.py "$name" --output "$dest/native"
  node web/hold-fr3-step.js "$name" "$dest/hold"
  .venv/bin/python scripts/hold_fr3_step.py "$name" "$dest/hold"
done
.venv/bin/python scripts/report_fr3_step_native.py "$dest/native" --output "$dest/check"
.venv/bin/python scripts/hold_fr3_step.py report "$dest/hold" --output "$dest/check"
cmp "$dest/check/checks.json" web/public/lab/step/data/native/checks.json
cmp "$dest/check/hold.bin" web/public/lab/step/data/hold.bin
node web/plot-fr3-step.js
```

Byte comparisons document reproducibility on the recorded stack. Compiler, library and platform differences may change the last digits and occasionally a label. For a sensitivity study, retain those differences and inspect the trajectories. [Browser test instructions](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/display.md) include emulated touch layouts, the WebGL fallback and both display themes.
