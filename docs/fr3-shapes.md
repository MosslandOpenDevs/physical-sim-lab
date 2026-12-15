# FR3 · When does touch help?

[Run the paired experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja) · [Download ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/data/fr3-shapes.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/data/SHA256SUMS) · [Design fixed before fitting](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/5357ccc/docs/fr3-shapes-design.md)

**A net improvement of one hold hides fifteen changes of outcome.** In the main evaluation, adding wrist measurements to joint observations after probing demonstrations turned eight failures into holds and seven holds into failures. The same change after straight demonstrations gained 21 and lost six. A finer physics clock also revealed a load peak nearly 97 N above the peak visible at control ticks.

## A one-minute investigation

1. [Start at first contact, 1.864 s](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?ms=1864). Both controllers share the same physical trajectory through withdrawal. The ring identifies the contact with the largest current normal force. Drag either view to rotate both.
2. With **−1.6 mm** lateral error, A commands (+2.41, +1.70) mm and catches the lip. B commands (+2.22, +0.06) mm and holds for 700 ms. Both fit the same skew socket from models trained only on the square and diamond families.
3. [Reverse the error to +1.6 mm](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?x=1.6&ms=3146). Now A holds and B misses. The normal clearance remains 0.7 mm, the training seed is 17 and both models learned from exploratory demonstrations. The two examples were selected after scoring.
4. [Inspect the aggregate](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/#findings). Open the gains or losses to replay any of the paired changes. Switch to a specific shape or training seed, then vary the evaluation motion and integration step.
5. Use **Pair JSON** for the two reference rows, browser metrics, hashes and exact inputs. The trace buttons export the current simulations. No files leave the browser.

[![A stalls at the lip and B reaches the required depth. Both have seen the same contact trajectory.](fr3-shapes/pair-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/)

| [First contact](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?ms=1864) | [Result after reversing the offset](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?x=1.6&ms=3146) |
| --- | --- |
| ![Contact marker and clipped footprint at 1.864 s](fr3-shapes/first.webp) | ![A holds, B misses with positive error](fr3-shapes/loss-en.webp) |

## What is measured

The study adapts two experimental factors from [FINEST](https://arxiv.org/abs/2612.04960) to a smaller, independent test. A supervised network predicts a single two-axis correction. A fixed controller approaches, withdraws, shifts and retries. No complete motion policy, physical robot or hardware load limit was evaluated.

Four real collision boxes form each simulated bore. A 10 × 10 × 40 mm plug approaches a square, a 45° diamond or a parallelogram with 60° between face normals. The two clearances, 0.4 and 0.7 mm, are measured **normal to the inside faces**. Angular changes affect opening area and make some lateral errors easier to accommodate. The plug, walls and arm poses come from MuJoCo. The cutaway hides the near surfaces for inspection. The inset clips the plug to the 0–30 mm slab and projects the remaining volume onto the entrance plane.

Each validation fold excludes an entire shape family from both fitting and standardization. Every training run uses 2,048 demonstrations and the same architecture, initial parameters and minibatch order for that seed. The two demonstration paths have the same axial motion. Only the probe moves laterally, through +x, +y, −x and −y. Both paths produce 25 readings from 1.880 to 2.120 s. The four models differ in training demonstrations and whether all six wrist channels are masked. They never receive the true offset, the clearance, a shape name, contact labels, the step size or a freeze indicator. See the [complete design](fr3-shapes-design.md) and [input boundary](../scripts/shape_policy.py).

A hold requires the plug tip center to reach at least 24 mm with no negative gap for **every one of 101 poses** at 2 ms intervals from 3.800 through 4.000 s. A *late* trial meets both criteria on the last pose but fails the full interval. A *shallow* trial ends short of 24 mm. *Interference* means the tip reaches depth but some clipped plug vertex lies outside a wall. If the in-bore cross-section is empty, its gap is missing.

## Primary comparison

The main block integrates every 250 µs, uses the probe at evaluation and leaves wrist readings unchanged. Each column of 162 trials repeats the same 54 physical fixtures under three training seeds. Counts are descriptive. The same fixture or a masked duplicate does not become an independent observation.

| Demonstrations | Inputs | Held | Shallow | Interference | Late | Wall peak P95 | Wrist peak P95 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Straight | Joints | 21 | 118 | 22 | 1 | 163.68 N | 159.48 N |
| Straight | Joints + wrist | 36 | 106 | 20 | 0 | 167.60 N | 157.36 N |
| Probe | Joints | 40 | 94 | 28 | 0 | 170.51 N | 158.35 N |
| Probe | Joints + wrist | 41 | 70 | 51 | 0 | 166.61 N | 159.84 N |

P95 uses nearest rank over all trials, including failures. Wall load sums normal forces over active plug-wall contacts. Wrist force measures the magnitude of the tared force vector. Neither is the force along a single insertion axis.

| Held-out shape | Straight gains / losses | Probe gains / losses | Difference in net gains |
| --- | ---: | ---: | ---: |
| Square | 10 / 3 | 0 / 0 | −7 |
| Diamond | 3 / 3 | 5 / 3 | +2 |
| Skew | 8 / 0 | 3 / 4 | −9 |
| All | 21 / 6 | 8 / 7 | **−14 / 162** |

The prespecified interaction is (41 − 40) − (36 − 21) = **−14 holds**, or **−8.64 percentage points**. Its sign was negative for each training seed (−6, −5, −3 in seed order 1731, 17, 37). Changing from straight to probe training improved the joint-only count by 19 and the joint-plus-wrist count by five in this block. The smaller incremental gain from wrist sensing after probing does not imply that probing was worse overall. Both diagnostics use the same 54 fixtures without seed or fault duplication. Zero correction held 8 times. Correcting by the exact known offset held 54 times.

[![Interactive results by demonstration path, observation and integration interval](fr3-shapes/tables-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/#findings)

## Changing the test changes the result

| Motion at evaluation | Integration | Straight net | Probe net | Contrast | Contrast with 50 ms wrist freeze |
| --- | ---: | ---: | ---: | ---: | ---: |
| Probe | 250 µs | +15 | +1 | −14 | −3 |
| Probe | 500 µs | +18 | −2 | −20 | −11 |
| Probe | 2 ms | +3 | +6 | +3 | −1 |
| Straight | 250 µs | −10 | +6 | +16 | +14 |

At the coarsest step, the live-wrist interaction changes sign. A straight evaluation also reverses it. In the primary block, freezing the last five wrist samples at the 2.070 s value changed the probe-and-wrist count from 41 to 49 through nine gains and one loss. A stale input can incidentally correct one error while introducing another. These outcomes do not establish that outages help.

[![The 25 wrist readings and what each model receives after a freeze](fr3-shapes/window-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?freeze=50#inputs)

## A peak between control ticks

[Open the highlighted peak at 3.99825 s](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250#sampling). The largest control-rate reading for B was **167.450 N at 3.240 s**. The largest physics-step reading was **264.448 N at 3.99825 s**, one 250 µs step after the last control sample. Both commands fail on this fixture. The 16 ms chart shows the selected neighborhood. The two peak labels summarize the whole run.

[![The 250 microsecond line rises between 2 ms dots at the right edge of the trial](fr3-shapes/sampling-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250#sampling)

This **post-hoc** check re-integrated the 5,616 saved corrections without changing their commands. It checked every physics step in the final 200 ms, including 801 poses per 250 µs run. No hold classification changed. The following counts describe measurements of **the same trials**.

| Block | Learned rows | Wall peak increase over 1 N | Over 10 N | P95 of increase | Largest increase |
| --- | ---: | ---: | ---: | ---: | ---: |
| Probe · 250 µs | 1,296 | 52 | 10 | 0.606 N | 96.998 N |
| Probe · 500 µs | 1,296 | 54 | 14 | 0.619 N | 68.835 N |
| Probe · 2 ms | 1,296 | 0 | 0 | 0 N | 0 N |
| Straight · 250 µs | 1,296 | 118 | 34 | 4.338 N | 99.930 N |

With live wrist readings alone, 27 of the 648 main-block rows gained more than 1 N and five more than 10 N. The finer readout is still a discrete sample of a particular contact model. The 4 s recording horizon can truncate an event. Do not treat these values as hardware design limits.

## Files, versions and audit trail

- `protocol.json` and `fits/fits.json` identify the geometry, exact timing, 36 models, training partitions, initialization and shuffle checksums. Each `fits/*.bin` contains 83,850 little-endian float32 values. The first 500 means and 500 scales precede the four weight matrices and biases in output-major order. Input scales have a 0.00001 floor. An all-zero masked column uses scale 1.
- `teachers/demonstrations.csv` links 6,144 scripted corrections to `teachers/sensors.f32` by zero-based index. All scripted corrections held. The standardized model input has 25 × 20 values in time-major order. Stored sensors are **raw**. The six wrist channels are N and N·mm, followed by seven tracking errors in mrad and seven angular velocities in rad/s. The same layout applies to `data/packets.f32`, which has 216 unmodified shared prefixes.
- `data/runs.csv` has 5,184 learned rows. The key combines block, shape, clearance, signed x, freeze, seed, training path and sensing mode. Distances in the key are in µm. `packet` indexes a physical prefix, `policy` names a weight file and `path` names the evaluation motion. `data/references.csv` has 432 diagnostic rows. The joint-only freeze controls include 1,296 redundant pairs verified by re-integration. There are no test-set model choices.
- `data/evaluation.json` records file hashes. `data/summary.json` contains the paired comparisons. `data/wasm.json` lists numerical exceptions. `data/sampling.csv` joins to either trial table by `id`. `sampling.json` and `substeps.json` record its provenance and aggregates. The extra rows are derived observations. Use each run only once when counting outcomes.
- Browser and native trace CSVs contain a pose at 4 s but no new force sample there. The impulse integrates left-endpoint loads in N·s. Browser trace exports also include the position and wall ID of the strongest sampled contact. The high-rate CSV includes every wall and wrist reading at the integration rate, plus a control-tick indicator. The static ZIP omits full trajectories to keep downloads small.
- The archive includes the lab guide and repository license. The separately distributed [FR3 model](../web/public/robots/assets/fr3-probe.mjb), [model license](../web/public/robots/assets/fr3-LICENSE.txt) and [model builder](../scripts/build_open_robots.py) identify the robot source and lab modifications. All examples and readings here are simulated.

The [48-run pilot](fr3-shapes/pilot.json) used distinct offsets before fitting and completed in 2.53 s with three processes. The native study ran on Apple silicon with Python 3.11.14, MuJoCo 4.1.0, NumPy 2.4.6 and PyTorch 2.9.1 on CPU. A new environment reproduced the teacher records, exported weights, native evaluation tables and primary summary byte for byte on the same machine.

[Chrome 159](fr3-shapes/chromium.json) and [WebKit 27.2](fr3-shapes/webkit.json) independently evaluated all 5,616 rows. All outcome labels, hold times and peak control ticks matched the native run. The largest depth difference was 0.000951 mm or less. Both browsers agreed with native on all physics-step peak times. The largest dense wall-peak difference was below 0.000007 N. Of 108,000 float32 prefix values, 47 differed. Eight integrated wall loads differed by more than 0.001 N·s, by up to 0.228592 N·s. [Inspect a flagged pair](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=skew&x=-0.8&c=0.4&seed=17&ms=2716). The browser shows the actual difference on the current device. Reference tables always use the native results.

## Recalculate from the checkout

From the repository root, Python 3.11 or newer can check both summaries with the standard library. Leave assertions enabled.

```sh
python3 scripts/report_fr3_shapes.py --check web/public/lab/shapes/data/summary.json
python3 scripts/report_fr3_sampling.py --check web/public/lab/shapes/data/substeps.json
```

To regenerate all trials, use a new directory and a matching Python build. These commands create a private environment, then collect, fit, evaluate and instrument the frozen study. The last step uses the checked-in shifts. Compare the regenerated scores first.

```sh
work=$(mktemp -d)
python3.11 -m venv "$work/env"
py="$work/env/bin/python"
"$py" -m pip install mujoco==4.1.0 numpy==2.4.6 torch==2.9.1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
"$py" scripts/test_fr3_shapes.py
"$py" scripts/collect_fr3_shapes.py pilot "$work/pilot" --workers 3
"$py" scripts/collect_fr3_shapes.py train "$work/teachers" --workers 5
"$py" scripts/train_fr3_shapes.py "$work/teachers" "$work/fits" --workers 3
"$py" scripts/evaluate_fr3_shapes.py "$work/fits" "$work/scores" --workers 5
"$py" scripts/report_fr3_shapes.py "$work/scores" --check web/public/lab/shapes/data/summary.json
"$py" scripts/study_fr3_sampling.py "$work/dense" --workers 5
cmp "$work/dense/sampling.csv" web/public/lab/shapes/data/sampling.csv
"$py" scripts/trace_fr3_shapes.py "$work/traces" \
  primary-skew-700--1600-0-17-probe-joints primary-skew-700--1600-0-17-probe-both
```

For the browser module use Node 24 or newer. The published Node run used 25.4.0. The optional user-interface and browser numerical checks require Playwright as described in [display verification](display.md).

```sh
npm --prefix web ci
node --test web/fr3-shapes.test.js
node web/audit-fr3-shapes.js "$work/wasm.json" 4
python3 scripts/build_cable_site.py "$work/site"
python3 scripts/verify_lab_downloads.py --site "$work/site" --study shapes
python3 -m http.server 9037 --directory "$work/site" --bind 127.0.0.1
```

From a second terminal with the browser testing packages available, run `node web/check-shapes.cjs http://127.0.0.1:9037/` and `node web/check-shape-numerics.cjs http://127.0.0.1:9037/`. Repeat with `LAB_BROWSER=webkit`. Numerical tolerances in the browser flag any discrete event change, continuous load differences over 0.02 N, or differences over 0.001 in the remaining recorded units. A different operating system or math library may change a floating-point value or its hash. Retain the exact inputs and compare the physical outputs before interpreting any discrepancy.
