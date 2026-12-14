# When the wrist signal freezes

[Open the FR3 comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/) · [Restore one sample](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&restore=23&pair=1) · [Browse the records](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist&file=tail.csv&metric=errorMm#viewer) · [Study ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist.zip) · [Practice kit](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist-kit.zip)

A simulated arm has 240 ms to feel the shape of a socket and choose one correction. What if the wrist sensor repeats its last reading? **Both neural networks held more often when they had seen short outages during training.** With this training, the MLP held more often than the transformer at a 50 ms outage. At 80 ms their order reversed. Both results held for all three training seeds.

[![Two insertions at the same socket, with the 25 received measurements and the weights assigned to each time step.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/fr3-wrist-figure-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/)

## Try three comparisons

1. [Change training](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206). A and B use the same transformer architecture. The last five readings repeat the value from 2.070 s. Only B trained with outages. The plug reaches 0.32 mm on A and 25.98 mm on B. Use **Predict** to see the arm at the end of sensing, then **Replay** to follow both attempts.
2. [Change one measurement](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&at=23&restore=23&pair=1). Hold training fixed. B alone receives the original six-axis reading at 2.110 s. The other four stale samples are unchanged. Select a loss in [Before and after](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#repair) to see a case where restoring a reading hurts.
3. [Change the outage length](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?scanMs=80#duration). The lines trace one training seed and the shaded bands span the three seeds. The ribbon shows the same location across all durations. Select a time and **Compare in 3D**. **Next split** finds a location where only one model held.

The opening examples were selected after seeing the results. The regular **Restore one reading** button changes the inputs to both neural networks. The separate before-and-after comparison uses one model, restores a reading on B only, and maps the two results. The main leaderboard always scores the unmodified test protocol.

## Local exercise

1. [Download the NumPy kit](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist-kit.zip) and extract it into a new folder. Install NumPy in a Python environment and run `python fr3_wrist_example.py` there. You can also choose **Use example** in the browser.
2. Open the [practice panel](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#practice). Select `commands.json`. Try one placement or **Score 64**, then compare all 1,024 for the selected signal. Keep the tab open. The browser runs MuJoCo locally. The form reads numerical data and neither uploads it nor executes a submission.
3. Edit `fit` and `propose` to try your predictor. Use only the calibrated wrist history and side clearance. For a fair comparison, exclude grid coordinates, contact time, fault labels, trial index and previous trials. Preserve row order, file structure and units.
4. Compare your score with each reference on the same subset. Save your score CSV and command file. A new file clears previous scores. A cancelled batch adds no partial score. For privacy, the page disables sharing when local commands are selected. A downloaded trajectory still contains the two commands it used.

[![The local exercise compares each reference on the same 64 placements.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/fr3-wrist-practice-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#practice)

The practice board ranks by held count, with ties sharing a rank. The 64-case preview selects one location per 4 × 4 tile in each of four physical grids. A full score is a separate result. The supplied linear predictor holds on **2 of 64** and **29 of 1,024** with the final 50 ms frozen. This public grid has recoverable labels. A file hash identifies the input set but cannot establish how a prediction was made. Results stay local and have no effect on the public challenge boards.

### Input contract

- `train.f32` has 4,608 rows of 153 little-endian float32 values. The first 150 values are 25 time-ordered readings, each ordered Fx, Fy, Fz (N), Tx, Ty, Tz (N·mm). Then come per-side clearance (mm) and the target X and Y correction (mm).
- `inputs.f32` has 1,024 rows of 151 floats in the same order without targets. The example applies the four signal conditions before calling `propose`. It fits ridge regression with a penalty of 0.01 on the mean-loss scale, clips each output to ±5 mm and rounds to six decimal places.
- The UTF-8 JSON is at most 1 MiB. It contains exactly `format` (`fr3-wrist-commands-v1`), `inputs` (the SHA-256 of `inputs.f32`) and `commands`. Each of `full`, `tail`, `middle` and `long` in `commands` holds 1,024 ordered pairs of finite numbers, each between −5 and +5 mm. [See a valid example](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/ridge.json).
- To score without a browser, install the checked-in Node dependencies with `npm --prefix web ci` and run `node web/score-fr3-wrist.js /path/to/commands.json scores.csv tail --preview` from the repository root. Remove `--preview` to run all 1,024 or omit the scenario to evaluate all four. Use a new output path. Add `--verify` to check against an existing CSV.

## Matched results

Each number counts placements that met the hold test out of 1,024. Cells list training seeds **1731 / 17 / 37**. The linear fit is deterministic. The first two columns were the main comparison. The last two outages exceed the training duration.

| Model | Full signal | Last 50 ms | Middle 70 ms | Last 80 ms |
| --- | ---: | ---: | ---: | ---: |
| Ridge | 114 | 29 | 28 | 28 |
| MLP | 638 / 553 / 589 | 248 / 130 / 134 | 47 / 44 / 45 | 166 / 166 / 114 |
| MLP trained with outages | **697 / 759 / 715** | **595 / 606 / 649** | 452 / 470 / 464 | 223 / 256 / 250 |
| Transformer | 471 / 424 / 457 | 178 / 209 / 314 | 111 / 243 / 216 | 237 / 185 / 314 |
| Transformer trained with outages | 619 / 577 / 593 | 524 / 496 / 560 | 518 / 468 / 518 | **516 / 436 / 476** |

For the two transformers at seed 1731, training with outages gained 367 holds and lost 21 at 50 ms. Both held on 157 placements and neither held on 479. The MLP comparison gained 370 and lost 23. The middle outage also changes the location of the interruption. Its result does not isolate duration.

| Last 50 ms, seed 1731 | Mean command error (mm) | Median (mm) | P95 (mm) | P95 peak wrist force (N) |
| --- | ---: | ---: | ---: | ---: |
| Ridge | 2.934 | 2.902 | 5.035 | 157.82 |
| MLP | 1.868 | 1.523 | 4.436 | 158.06 |
| MLP trained with outages | 1.006 | 0.462 | 4.313 | 158.11 |
| Transformer | 1.786 | 1.387 | 4.350 | 162.10 |
| Transformer trained with outages | 1.035 | 0.556 | 3.813 | 158.29 |

P95 uses the ascending observation at rank `ceil(0.95 n)`. Error is the distance from the clipped command to the exact XY correction. A lower average error did not ensure a lower upper-tail load. Force is the norm of the three tared wrist components sampled every 2 ms from 0 to 3.998 s. The red contact mark uses a separate normal-force calculation.

## What the models see

We adapted the observation history, temporal self-attention and learned pooling in [Vogt-Lowell et al., When Sensors Fail, section 4](https://arxiv.org/html/2603.04648v1#S4), an [ICLR 2026 CAO Workshop paper](https://arxiv.org/abs/2603.04648). We used supervised prediction of a single XY displacement. We did not reproduce the authors’ PPO training, drift model or locomotion tasks. The outage distribution, network settings and decisions below are specific to this study.

- **Mechanics.** The [FR3 and socket](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-step.md#simulation-and-scoring) run in MuJoCo 4.1.0 WASM for 4 s. Each 2 ms control interval contains eight 0.25 ms steps. The arm probes in five 48 ms legs with lateral targets of +X, +Y, −X, −Y and center. It measures the wrist every 10 ms from 1.880 to 2.120 s inclusive. It withdraws, shifts once and reinserts.
- **Scoring.** At each of 101 times from 3.800 through 4.000 s, the tip center must reach at least 24 mm depth and the inserted portion must clear all four walls. A gap of zero qualifies. The continuous path between samples is untested. We distinguish shallow insertions, wall overlap, a final fit that did not last 200 ms and a hold.
- **Split.** We reused the [mixed-step fitting histories](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-transfer.md#fitting-and-test-sets) with 4,608 training positions and 576 validation positions. Training uses 1,536 histories at each of 2, 1 and 0.5 ms. Evaluation uses a 16 × 16 array of XY offsets at 0.48 mm spacing from −3.60 to +3.60 mm, two clearances per side (0.4 and 0.7 mm) and contact time constants of 14 or 24 ms. The 1,024 positions were already used in the [inference study](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/fr3-step.md). The MLP baselines for full and tail inputs reproduce its 6,144 trials.
- **Stale values.** Use zero-based indices. Cases `tail`, `middle` and `long` replace indices 20–24, 8–14 and 17–24 respectively with the preceding raw six-vector. The simulator continues measuring. Only the controller input changes. During augmented training each history independently has a 50% chance of one outage. Its length is uniform over 1–5 readings and its first index is uniform from 1 through 25 minus the length. Matching seeds share batch order and outage draws.
- **Training.** Standardize by time and channel using intact training histories. Clip standardized inputs to ±6. The two-axis target is the exact correction in units of 3 mm. Use mean squared error, AdamW, 256 examples per batch, weight decay 0.001 and a cosine learning rate from 0.002 to 0.0001 over 160 epochs. Check intact validation data every eight epochs. Select the smallest mean XY error after clipping each component to ±5 mm.
- **MLP.** Concatenate the 150 readings and clearance, plus four fixed zeros to preserve the earlier baseline. Use widths 155 → 128 → 96 → 64 → 2, SiLU activations and 38,690 parameters.
- **Transformer.** Embed each six-vector plus the clearance at width 48. Add learned positions. Use two pre-normalized residual blocks, four attention heads and feed-forward width 96 with SiLU. Normalize, pool the encoded tokens with learned scalar scores and softmax, then predict two numbers. The model has 39,746 parameters. It reads the complete past window before acting. Both architectures exclude the offset, seed, case identity, failure mask and simulator state.

## Follow-up measurements

[![The three training seeds show a change in ranking between 50 and 80 ms.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/fr3-wrist-dark.svg)](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#duration)

The reversal between 50 and 80 ms prompted two follow-up tests. We kept the trained models fixed. All trials use the same public evaluation grid. Adjacent durations share positions and observations. The shaded ranges cover three training seeds and have no confidence-level interpretation.

### How long can the signal stay frozen?

Both models trained with outages of up to 50 ms. Hold counts out of 1,024 are in seed order 1731 / 17 / 37. The duration sweep reuses the 0, 50 and 80 ms rows above and adds 61,440 trials. The training runs and placements are paired.

| Final outage (ms) | MLP trained with outages | Transformer trained with outages |
| ---: | ---: | ---: |
| 0 | 697 / 759 / 715 | 619 / 577 / 593 |
| 10 | 705 / 747 / 686 | 620 / 568 / 581 |
| 20 | 687 / 696 / 645 | 590 / 525 / 577 |
| 30 | 644 / 672 / 624 | 552 / 489 / 553 |
| 40 | 579 / 606 / 643 | 539 / 498 / 552 |
| 50 | 595 / 606 / 649 | 524 / 496 / 560 |
| 60 | 486 / 511 / 540 | 504 / 470 / 532 |
| 70 | 299 / 303 / 339 | 508 / 426 / 521 |
| 80 | 223 / 256 / 250 | 516 / 436 / 476 |
| 90 | 197 / 233 / 177 | 509 / 445 / 457 |
| 100 | 217 / 193 / 193 | 499 / 444 / 425 |
| 110 | 170 / 183 / 134 | 468 / 413 / 464 |
| 120 | 110 / 151 / 157 | 360 / 295 / 279 |

At 60 ms the answer depends on the seed. From 70 through 120 ms the transformer holds more often for all three seeds. Counts can rise as an outage gets longer. The repeated value changes with the outage start, and each location can respond differently. Interpolating to a single critical time would overstate the evidence.

### Does a large pooling weight tell us which reading to restore?

A transformer first combines information across time. Its final pooling weights describe the contribution of **encoded tokens** to the pooled vector. A weight at a particular time can reflect measurements from other times. To test whether the weights can guide a choice, we restored one raw six-vector from an intact recording and reran the simulator. The other four stale vectors kept their original values. This experiment assumes access to the missing reading after the fact.

For each of two training methods and three seeds, we evaluated five replacements at each of 1,024 locations. The **largest** rule picks the largest stored float32 weight among the five stale tokens before the replacement. Ties go to the earliest time. **Random** is the expected count for a uniform choice, computed exactly by averaging all five outcomes. The **ceiling** counts locations where at least one of the five replacements held. Computing it requires knowing the outcomes in advance.

| Training | Seed | Frozen | First | Last | Largest | Random | Ceiling |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intact | 1731 | 178 | 174 | 285 | 232 | 249.2 | 375 |
| Intact | 17 | 209 | 206 | 219 | 217 | 219.8 | 286 |
| Intact | 37 | 314 | 311 | 347 | 311 | 336.4 | 461 |
| With outages | 1731 | 524 | 538 | 546 | 541 | 548.6 | 607 |
| With outages | 17 | 496 | 487 | 529 | 489 | 504.4 | 580 |
| With outages | 37 | 560 | 551 | 595 | 556 | 572.4 | 647 |

The largest-weight rule scored below the uniform expectation in all six comparisons. Simply replacing the final reading did better than following the largest weight in all six. The best fixed time varied across models and seeds. These results apply to this protocol and ordering of the five probe legs. Neither the rule nor the replacement experiment establishes the importance of raw measurements in other tasks.

[![One sample restored in each of five trials with paired gains and losses.](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/fr3-wrist-restore-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#repair)

## Files and reuse

[The archive](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist.zip) contains 42 study files plus its manifest, guide and license. The [table browser](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist&file=restore%2F23.csv#viewer) can filter placements, link a row to a simulation or export a subset.

- The four main CSVs contain 49,152 learned trials. `ridge.csv` adds 4,096. The ten `duration/` tables add 61,440 and the five `restore/` tables 30,720. These are 145,408 evaluations on one shared grid. They include the 6,144 earlier MLP results. Never treat them as 145,408 independent test positions.
- `pooling.bin` holds 24,576 vectors of 25 little-endian float32 weights. See `pooling.json` for the ordering. The two transformer families account for half of the main learned trials. Each model has a binary weight file. `models.json` gives the tensor layout and training history.
- `report.json`, `duration.json` and `restore.json` hold aggregates and per-position codes. `H` denotes a hold, `L` a late fit, `S` a shallow tip and `I` an overlap. `torch.json`, `duration-checks.json` and `restore-checks.json` compare all 141,312 learned XY commands with a separate CPU implementation. Maximum absolute difference was below 0.000013 mm per axis. For the stored pooling weights it was below 0.000001.
- Use the [transfer archive](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/fr3-transfer.zip) for fitting windows and the [inference archive](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/data/fr3-step.zip) for the evaluation grid and full test observations. Training code checks their hashes. The [practice kit](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist-kit.zip) provides a compact version for the exercise.
- The browser's paired JSON includes actual and received observations, pooling weights, initial settings, an entry for each controller and all 4,002 recorded time points. The CSV carries physical traces and sparse sample columns. Empty sample cells are unobserved times. Checksums refer to the models and data used by the page.

## Reproduce the comparison

From the [project root](https://github.com/MosslandOpenDevs/physical-sim-lab) with the published data, install dependencies and build the site.

```bash
npm --prefix web ci
node --test web/fr3-wrist.test.js
node web/plot-fr3-wrist.js --verify
python3 scripts/build_cable_site.py _site
python3 scripts/verify_lab_downloads.py --site _site
python3 -m http.server 8995 --directory _site
```

Open [the local study](http://127.0.0.1:8995/lab/wrist/), save JSON and CSV at the same instant and run `node web/verify-fr3-wrist.js fr3-wrist.json fr3-wrist.csv` with the paths to those files. The verifier recomputes both trajectories, compares all numeric fields within 0.00001 in each field's units and checks the CSV against the JSON. A local prediction verifies only the result of the supplied command.

To repeat the full evaluation, allow several CPU hours. The reference run used Node 25.4.0 and MuJoCo 4.1.0 WASM. Python and PyTorch check inference separately on CPU. Every published trial was collected with its trajectory enabled. The verification passes use compact storage. For the follow-ups, the simulation pass replays the recorded actions and the report pass independently recomputes those actions. The commands below also check the linear prediction file against the offline kit.

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install torch==2.9.1 numpy==2.4.6
export VECLIB_MAXIMUM_THREADS=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
dest=$(mktemp -d)
data=web/public/lab/wrist/data
.venv/bin/python -m zipfile -e _site/lab/wrist/data/fr3-wrist-kit.zip "$dest/kit"
.venv/bin/python "$dest/kit/fr3_wrist_example.py" --out "$dest/example.json"
cmp "$dest/example.json" "$data/ridge.json"
.venv/bin/python scripts/train_fr3_wrist.py --output "$dest/training"
cmp "$dest/training/models.json" "$data/models.json"
for weights in "$dest/training/"*.bin; do cmp "$weights" "$data/$(basename "$weights")"; done
node web/collect-fr3-wrist.js --verify
for s in full tail middle long; do node web/run-fr3-wrist.js "$s" --verify; done
node web/score-fr3-wrist.js "$data/ridge.json" "$data/ridge.csv" --ridge --verify
node web/report-fr3-wrist.js --verify
.venv/bin/python scripts/check_fr3_wrist.py --verify
for ms in 10 20 30 40 60 70 90 100 110 120; do node web/run-fr3-delay.js "$ms" --verify; done
node web/report-fr3-delay.js --verify
.venv/bin/python scripts/check_fr3_wrist.py --duration --verify
for i in 20 21 22 23 24; do node web/run-fr3-delay.js "$i" --restore --verify; done
node web/report-fr3-restore.js --verify
.venv/bin/python scripts/check_fr3_wrist.py --restore --verify
```

The training comparisons test byte equality on the recorded stack. A different platform or library build can change floating-point values and occasionally a decision near contact. No physical arm was used. These results do not characterize a hardware tolerance, a sensor vendor or an independently held-out challenge set.
