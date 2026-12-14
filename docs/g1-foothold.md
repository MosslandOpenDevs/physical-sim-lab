# G1 ankle support on uneven ground

[Open the paired drops](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/) · [Explore site estimates](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold&file=estimates.csv&metric=probability#viewer) · [Download the study](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/g1-foothold.zip)

Two spots on the same stone returned exactly the same 28 height samples. With the same 48 combinations of load, friction and horizontal force, one spot supported **3 of 48 drops** and the other supported **48 of 48**. At 40 mm spacing a learned predictor assigned 24.7% to both. With a separate model trained at 10 mm spacing its predictions were 6.0% and 95.4%. Changing the sensor changes the evidence available to the predictor. It leaves the physics and drop results untouched.

The opening pair was selected for its large measured difference after evaluating the full grid. We use the left ankle of the G1 and a simulated load. The rest of the robot, its gait and its balance policy are absent. The outcomes measure one particular test of local support.

**[Separate the physics step from the feedback interval](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/)** in the [timing study](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/g1-clocks.md). It reuses the two AnkleUpright grids here and adds five settings. The 21 samples from 560 to 600 ms show when the verdict depends on the observation time.

## The research question

[Sood et al., SOLE](https://arxiv.org/abs/2612.01397) motivated our use of an isolated foot, randomized drop tests and a predictor of local support from terrain heights. See [their method](https://arxiv.org/html/2612.01397v1#S3.SS1) and appendix B. We implemented a separate, small experiment with our own geometry, parameter distributions and tests. We did not train the paper's locomotion policy or reproduce its benchmark scores.

The initial comparison examines four mechanical configurations and predictors with or without launch information. After finding placements that yielded the same readings, we added a matched comparison of sensor spacing. All results come from simulation.

[![Browser replay of drops 489 and 505 at one tenth speed](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-fall-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/)

## Three ways to investigate

1. **Look between the samples.** Pause [the two placements](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?ms=510) at 510 ms. Drag either view to orbit both. Select **First contact** and **Peak force** to jump to the earliest contact and the larger of the two peaks. **Next split** moves to another shared draw on which the support results differ. The header always gives the 600 ms verdict. The four measurements follow the selected time.
2. **Change one input.** [Look at the 10 mm scan](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?pitch=10#scan), [move the sensor](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?pitch=10&dx=20&dy=20#alignment) or [change the assumed frequency of offsets](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?center=0&outer=0#mix). Each cell in the offset grid summarizes the entire evaluation set. Only the two selected placements run inference again when you choose a cell. The point cloud and network inputs can be saved together.
3. **Change the mechanics.** Try the [18° slope](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?mode=ankle&a=2584&d=2&metric=pitch&ms=600) or [halve the integration step](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?mode=step&a=2491&d=1&metric=support&ms=600). The placement map supports pointer input and arrow keys. From **Contact check**, replay all 384 drops for site A. Only that terrain's reference tables are downloaded for the check.

## Experiment design

The working model has the left ankle's pitch and roll links, either locked or actuated, and a free load. The source is the [lab's G1 model](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/main/web/public/robots/g1) derived from [Unitree RL Gym at 276801e](https://github.com/unitreerobotics/unitree_rl_gym/tree/276801e46c5d433564f24658bac64f254b7d2d4b). The [BSD 3-Clause notice](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/web/public/robots/foothold/data/models/UNITREE-LICENSE.txt) accompanies the derived models. The lab supplies its own terrain, sole collision box, load, feedback laws, scoring and predictors.

The sole collision box is 180 × 70 × 12 mm. Only this box interacts with the terrain. The sphere locates a virtual load with radius 95 mm and centre 180 mm above the pitch joint. The post is a visual guide. The ankle mesh shows the rigid links. The lower contact surface is a rectangle. The starting clearance is 15 mm from the upper reference plane, accounting for the most exposed corner on the slope. Each trial has zero initial roll and pitch, 0.15 m/s forward velocity, no lateral velocity and −0.30 m/s vertical velocity.

| Surface | Dimensions or angle | Centres per heading | Placements |
|---|---|---:|---:|
| Flat floor | Level | 1 | 4 |
| Step edge | 160 mm down | 33 | 132 |
| Gap | 230 mm wide | 41 | 164 |
| Narrow beam | 100 mm wide | 31 | 124 |
| Stepping stone | 180 × 150 mm | 17 × 15 | 1,020 |
| Offset slabs | 85 mm gap, opposing edges at ±40 mm | 19 × 15 | 1,140 |
| Slope | 18° | 1 | 4 |

Every centre is evaluated at yaw 0°, 30°, 60° and 90°. The same 48 continuous draws are reused at every placement, setting and integration step. They were generated with NumPy `default_rng(20261201)`. Mass is uniform on 17.5–52.5 kg, sliding friction on 0.30–1.00, horizontal force magnitude on 0–30% of the virtual load's weight and world azimuth on 0–2π. The force starts at first contact and persists until 600 ms. See `rigs.json` for the actual values. Terrain, yaw and load selections are a designed test distribution. The two most densely sampled surfaces alone supply 83.5% of placements.

| Setting | Joint torques | Load torque | Supports at 2 ms | Supports at 1 ms |
|---|---|---|---:|---:|
| Fixed | Locked | Off | 33,107 | 33,345 |
| FixedUpright | Locked | On | 41,304 | 41,843 |
| Ankle | PD | Off | 1,291 | 1,320 |
| AnkleUpright | PD | On | 52,709 | 53,582 |

Each result column has 124,224 trials per setting. The feedback joints use −40q − 2q̇ with a ±50 N·m clamp per joint. The optional world-frame torque acts on the load with proportional gain 400 N·m/rad, damping 32 N·m·s/rad and a 200 N·m vector limit. This is an external stabilizing torque, an idealized aid that changes the task. It cannot be interpreted as a full humanoid controller.

At 2 ms, allowing joint feedback with the upright torque enabled gained 16,258 supports and lost 4,853 relative to locking both joints. With the torque off, allowing joint feedback reduced the total from 33,107 to 1,291. The small number of supports in this setting matters when interpreting any benefit from joint motion.

### Support and failure flags

Each run starts with a fresh state in MuJoCo 4.1.0. The native runner and browser both evaluate contact, external force and feedback at the start of each step. They evaluate the final state without another integration step. Normal force is the sum of the normal components over all active contacts. The support area is the **largest horizontal triangle formed by three contact points**. It is a geometric proxy. It does not measure pressure distribution or the entire support polygon.

The following bits can overlap. A zero mask counts as support.

| Bit value | Condition |
|---:|---|
| 1 | Never contacts a surface, or sole centre below −250 mm at 600 ms |
| 2 | Absolute sole roll above 15° at 600 ms |
| 4 | Absolute sole pitch above 25° at 600 ms |
| 8 | Tilt of the virtual load above 10° at 600 ms |
| 16 | Either ankle joint reaches a mechanical limit at any sampled time |
| 32 | Final contact triangle smaller than 1 mm² |
| 64 | Maximum horizontal distance of the sole centre from its position at first contact exceeds 40 mm |

The single outcome code gives priority to a missed landing or fall (3), then instability (2), then travel beyond the threshold alone (1). Code 0 is supported. The instantaneous travel field can decrease. The failure test uses the running maximum.

## Predicting support

The learning set comprises 30 geometry variants × 4,096 drops, with six additional variants × 1,024 drops for validation. Six terrain families supply both splits. Each uses different dimensions or angles from the evaluation map. The training positions, yaw, three velocity components, roll, pitch and forces vary. The labels come from AnkleUpright at 2 ms. The model receives terrain samples and optionally the launch state. It has no access to the random load, friction or applied force. All 48 draws at a placement therefore share a prediction.

The first model family reads 28 raw heights and five standardized launch variables. Height masks the last five after standardization. State retains them. Linear is an L2-regularized logistic fit. Prior is the training support rate. Coverage counts the fraction of height readings at or above −30 mm. For the spacing experiment we train separate networks on 7 × 4, 13 × 7 or 25 × 13 samples. Bilinear interpolation produces a 25 × 13 grid on the same 240 × 120 mm window before adding the same five launch variables. Interpolation adds no new measurements.

All neural networks have three hidden layers with 128, 128 and 64 SiLU units and a binary output. We use training-set normalization, clipping at ±6 standard deviations, binary cross-entropy, AdamW, batch size 512, weight decay 0.001 and a cosine learning rate from 0.002 to 0.0001. We fit exactly 30 epochs with seeds 1731, 17 and 37. Validation tracks progress. The last update supplies the released weights. The evaluation map is public and was used to plan follow-up questions.

| Predictor | Brier score ↓ | Mean absolute error ↓ | AUC ↑ | Calibration error ↓ |
|---|---:|---:|---:|---:|
| Training average | 0.2490 | 0.4461 | 0.5000 | 0.0688 |
| Near-level samples | 0.1363 | 0.2493 | 0.8974 | 0.1047 |
| Logistic regression | 0.0928 | 0.1505 | 0.9384 | 0.0550 |
| Height | 0.0614–0.0620 | 0.0795–0.0804 | 0.9764–0.9769 | 0.0244–0.0268 |
| Height + state | 0.0605–0.0613 | 0.0657–0.0668 | 0.9766–0.9771 | 0.0127–0.0164 |
| 40 mm, 28 samples | 0.0613–0.0620 | 0.0660–0.0670 | 0.9759–0.9763 | 0.0167–0.0189 |
| 20 mm, 91 samples | 0.0493–0.0504 | 0.0417–0.0433 | 0.9825–0.9832 | 0.0165–0.0199 |
| 10 mm, 325 samples | 0.0471–0.0499 | 0.0377–0.0413 | 0.9832–0.9849 | 0.0204–0.0243 |

The table uses the centred scan and AnkleUpright at 2 ms. Ranges are the extrema of three runs. Brier score averages squared probability error against each binary outcome. AUC uses positive and negative draws with half credit for ties. Mean absolute error compares each prediction with the support fraction at that placement. Expected calibration error weights ten equal-width probability bins by their counts. Denser sampling improved the first two errors in this matched test, while the calibration error increased from the 40 mm to the 10 mm network.

With the same terrain and heading we found 4,765 pairs of placements with identical 40 mm height arrays. Of these, 776 pairs yielded different support counts. At 20 mm there were 233 such pairs among 3,308, and at 10 mm there were 196 among 3,207. A placement may occur in several pairs. These counts describe indistinguishable readings on this map.


## What changes when a scan is misaligned?

The follow-up tests horizontal registration errors without moving the foot. Each axis takes −20, −10, 0, 10 or 20 mm in the sole frame. Positive X points towards the toes and positive Y to the left. The same offset applies to every placement within a score cell. We rerun the nine trained spacing predictors across all 25 offsets, producing **582,300 estimates**. The centred cells repeat 23,292 of the original estimates. No extra drop trials are counted.

[![Click a scan shift and compare the recalculated probabilities](https://raw.githubusercontent.com/MosslandOpenDevs/physical-sim-lab/main/docs/display/g1-offset-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?pitch=10&dx=20&dy=20#alignment)

The outer group contains the 16 combinations with max(|X|, |Y|) = 20 mm. The next group has eight combinations at 10 mm. One has zero offset. With equal weight per placement, the mean Brier scores over three seeds were as follows.

| Spacing | Centred | All 25 equally likely | Outer group only | Outer group, equal weight per terrain |
|---|---:|---:|---:|---:|
| 40 mm | 0.06167 | 0.07889 | **0.08530** | 0.07164 |
| 20 mm | 0.04982 | **0.07598** | 0.08551 | **0.07043** |
| 10 mm | **0.04856** | 0.07734 | 0.08768 | 0.07124 |

**The ranking depends on what you weight.** The best spacing in each column was the same for every seed at 2 ms. In the last column, each surface gets one seventh of the weight, split evenly across its placements. This changes the influence of the stone and slabs from 83.5% to 28.6%. The winner for large offsets changes from 40 mm to 20 mm. The margin for seed 37 with equal terrain weights is just 0.0000078. On the 1 ms results, the corresponding winner changes again to 10 mm by about 0.0000012.

[Change the distribution](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?seed=37&center=0&outer=100&region=terrains#mix) by dragging inside the triangle or using the sliders. Each point in the lower plot omits one load from **all** methods, sites and offsets. With those settings at 2 ms, 20 mm retains its lead for 34 of 48 omissions. At 1 ms, 10 mm retains its lead for 22 of 48. Select a dot to view the corresponding load at A and B. The dot summarizes the selected distribution. The two animations illustrate that load at the displayed placements. CSV contains the original scores followed by all 48 omissions. These are deterministic sensitivity checks. They do not provide a confidence interval or establish real-world frequencies of sensor error.

## Numerical checks

For a fixed step, native C++ and WebAssembly agreed on **258,501 supports out of 993,792 trials** and on all seven failure flags for each drop. The [Chrome report](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/replay-chromium.json) and [WebKit report](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/replay-webkit.json) include the 56 combinations of surface, time step and mechanical setting, hashes and the location of each maximum difference.

| Replay | Drops checked | Traces computed | Failure mask differences | Largest final triangle difference |
|---|---:|---:|---:|---:|
| Node.js 25.4.0 | 993,792 | 20,704 | 0 | 1,154.407 mm² |
| Chrome 158.0.8127.108 | 993,792 | 993,792 | 0 | 1,154.407 mm² |
| Playwright WebKit 27.2 | 993,792 | 993,792 | 0 | 0.0013 mm² |

Each browser computed 448,200,192 sampled states including the initial and final states. The audit checks the complete trace length and its terminal values, then compares summary measurements with the stored native float32 rows. It does not compare every intermediate state to a native trace. Peak-force differences were below 0.008 N in the two browser runs. The largest discrepancies include rounding in the reference files.

[Site 1585, load 1](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?a=1585&b=1585&d=1&mode=step&view=contact&metric=support&ms=600#audit) illustrates why matching labels do not establish matching geometry. The native run had eight final contacts at 2 ms. Node.js and Chrome had five. Their largest horizontal triangle areas were 6,300.00 and 5,145.59 mm² respectively. WebKit stayed within 0.001 mm² of the stored value for this placement. The browser's **Check site A** button reruns all eight settings and 48 loads at this site. It checks SHA-256 when the Web Crypto API is available. Its JSON gives the observed and reference summary for each trial.

**Changing the step has a larger effect.** Of 496,896 matched 2 ms and 1 ms pairs, 11,945 changed binary support, 13,652 changed outcome code and 34,486 changed at least one failure bit. For AnkleUpright the finer step gained 2,251 supports and lost 1,378. In this comparison feedback updates at every integration step. Thus the control interval changes as well.

[The largest change in peak force](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?mode=step&k=2&a=1740&b=1740&d=17&ms=592&metric=normal) occurred on the offset slabs with ankle PD alone. Both drops failed. The measured peak was 193.99 kN at 592 ms with a 2 ms step and 40.19 kN at 587 ms with a 1 ms step. All 210 peaks over 100 kN at 2 ms and all 168 at 1 ms occurred in failed trials. The contact model includes an artificial lower surface. These peaks describe numerical impacts in the rig. They are unsuitable as hardware load ratings.

The JavaScript inference check compared all 46,584 centred estimates to the saved CPU results, including baselines, and 256 validation probes. The maximum difference on the evaluation grid was below 0.0000024. Over the 582,300 sensor-offset estimates it was below 0.0000041. The 23,328 per-load Brier scores used for the interactive weighting plot agreed with a separate NumPy calculation to within 1e−12.

## Files and units

The [archive](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/g1-foothold.zip) contains 78 files listed in [the manifest](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/manifest.json), this guide, the project license and the manifest. Check [SHA256SUMS](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/SHA256SUMS) before use. The two full browser reports above accompany the site separately. Use the published model and data licenses with derived work.

| Data | Layout |
|---|---|
| `rigs.json`, `layout.json`, `models/` | Terrain boxes, release settings, draws, mode and field order, starting offsets, MJCF and compiled MuJoCo 4.1.0 models |
| `initial.bin` | Little-endian float64 [2,588, 10]. World position, WXYZ quaternion and world linear velocity |
| `flags.bin` | uint8 [2, 4, 2,588, 48]. Step in order 2 ms then 1 ms, mode, site, draw |
| `records/{terrain}-{stepUs}.bin` | Little-endian float32 [4, local sites, 48, 14]. Outcome, flags, contact time, maximum and final travel, sole height, roll, pitch, tilt, ankle angles, contact area, peak force and time |
| `fitting.bin`, `fitting.json` | Little-endian float64 [129,024, 14]. Geometry group, split and offset supplied by JSON. Positions, yaw, five launch variables, four draw variables and two labels |
| `models.json`, `sampling.json`, `weights/` | One logistic fit and 15 neural fits, training normalization, final weights and validation records |
| `predictions.bin`, `report.json` | Little-endian float32 [18, 2,588] with method order, pairing counts, indistinguishable scans, calibration and score tables |
| `registration.bin`, `registration.json` | Little-endian float32 [3, 25, 3, 2,588]. Pitch, error combination, seed and site. JSON lists their exact order |
| `runtime.json`, `contacts.json`, `inference.json`, `registration-checks.json` | Native comparison, contact inspection, prediction checks and maximum discrepancies |
| [support.csv](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/support.csv) | 20,704 site summaries over 48 loads. The 95th percentile is the 46th value in ascending order. Example selects the first draw where changing the ankle setting changes support, or draw zero |
| [estimates.csv](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/estimates.csv) | 46,584 site and predictor pairs, each with both observed rates |
| [registration.csv](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/registration.csv) | 225 scores with the largest absolute error example in each cell |

Binary outputs use metres, seconds, radians, newtons, square metres and newton-metres unless explicitly labelled. Each site index is zero-based. Within a terrain, X varies fastest, then Y, then heading. In CSV, `stepUs` denotes microseconds, position fields ending in `Mm` use millimetres and `yawDeg` uses degrees. The library's 3D links for aggregate rows open a representative draw. Select any other load with the 48 buttons.


## Reproduce the experiment

The reference machine was an arm64 Mac on macOS 27.2.1 with Python 3.11.14, Apple Clang 21.0.0, MuJoCo 4.1.0, NumPy 2.4.6, CPU PyTorch 2.9.1 and Node.js 25.4.0. The native helper links to the Python wheel with C++17, `-O3` and floating-point contraction disabled. All generated model files, native results, training data and trained weights reproduced byte for byte on this host. Different math libraries, compilers or processor architectures can change floating-point values and contact sets.

From the repository root, install the web dependencies and run the fast checks. The published data are already in the checkout.

```sh
npm --prefix web ci
node --test web/foothold.test.js
node web/check-foothold-predictions.js --verify
node web/check-foothold-shifts.js --verify
node web/plot-g1-foothold.js --verify
python3 -m unittest discover -s tests -p 'test_foothold_bundle.py'
python3 scripts/build_cable_site.py _site
python3 scripts/verify_lab_downloads.py --site _site
python3 -m http.server 8995 --directory _site
```

Open [the local site](http://127.0.0.1:8995/robots/foothold/). In another shell, save JSON and CSV from the same paused state. A scan export has its own JSON format. The verifier reads known local assets and rejects unrecognized data.

```sh
node web/verify-foothold.js g1-foothold.json g1-foothold.csv
node web/verify-foothold.js g1-scans.json
```

For a trace whose contact points differ from Node.js, run the strict check in the same browser engine used to record it. A different point count or a value outside tolerance is reported as a mismatch. The optional browser checks use Playwright outside the repository.

```sh
pw=$(mktemp -d)
npm install --prefix "$pw" playwright@1.66.0
"$pw/node_modules/.bin/playwright" install chromium webkit
export NODE_PATH="$pw/node_modules"
site=http://127.0.0.1:8995/
for engine in chromium webkit
do
  LAB_BROWSER="$engine" node web/check-foothold.cjs "$site" "$pw/$engine"
  LAB_BROWSER="$engine" node web/check-foothold-full.cjs "$site" "$pw/$engine-1585" 1 1585
done
LAB_BROWSER=webkit node web/verify-foothold-browser.cjs "$site" \
  "$pw/webkit/g1-detail-en.json" "$pw/webkit/g1-detail-en.csv"
```

To run every drop, omit the site index. Four workers took about 20 minutes per engine on the reference machine while both were running. The script records the browser version, hashes, simulated state counts and maximum errors by configuration.

```sh
LAB_BROWSER=chromium node web/check-foothold-full.cjs "$site" "$pw/chrome-full" 4
LAB_BROWSER=webkit node web/check-foothold-full.cjs "$site" "$pw/webkit-full" 4
```

### Native regeneration and fitting

Use a fresh working directory for generated files. Keep the source data intact for comparison. The exact report check is sensitive to library versions. The direct NumPy check of the weighting plot requires only NumPy.

```sh
python3.11 -m venv .venv-g1
. .venv-g1/bin/activate
python -m pip install mujoco==4.1.0 numpy==2.4.6 torch==2.9.1
work=$(mktemp -d)
data=web/public/robots/foothold/data
python scripts/g1_sensor_mix.py --output "$work/weights.json"
node web/check-foothold-mix.js "$work/weights.json"
python scripts/run_g1_foothold.py --output "$work/native" --workers 4 --verify
python scripts/prepare_g1_foothold.py "$work/native"
for file in layout.json flags.bin initial.bin
do
  cmp "$data/$file" "$work/native/$file"
done
python scripts/train_g1_foothold.py "$work/native" --output "$work/native"
python scripts/train_g1_sampling.py "$work/native" --output "$work/native"
for file in models.json sampling.json
do
  cmp "$data/$file" "$work/native/$file"
done
diff -r "$data/weights" "$work/native/weights"
python scripts/report_g1_foothold.py "$data" --verify
python scripts/shift_g1_scan.py --verify
```

### Node.js replay and contact inspection

The full Node.js sweep advances every trial, collecting a complete time series for one rotating draw per group of 48 loads. The others retain terminal values, contact timing and running maxima for travel. The exact `runtime.json` comparison also checks the Node.js version.

```sh
data=web/public/robots/foothold/data
work=$(mktemp -d)
for part in 0 1 2 3
do
  node web/check-foothold-runtime.js check "$data" "$work" "$part" 4 &
done
wait
node web/check-foothold-runtime.js verify "$data" "$work" 4
node web/inspect-foothold-contact.js "$data" "$work/contact.json"
python scripts/inspect_g1_foot_contact.py "$work/contact.json" --verify
```

### Capture the loop

With the local server, Playwright setup and WebP tools available, the following command steps the player by 8 ms and saves 76 rendered states. Playback shows the motion at one tenth speed, then pauses on the final frame. For the Korean and Japanese captures, replace `en dark` with `ko light` or `ja dark`.

```sh
frames="$pw/frames"
node web/capture-foothold.cjs "$site" "$frames" en dark
img2webp -loop 0 -lossy -q 81 -m 4 -d 80 "$frames"/0[0-6]*.png "$frames"/07[0-4].png \
  -d 960 "$frames"/075.png -o g1-fall-en.webp
```
