# Go2 · 780 landings, one controller

[Compare at 1,742 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/) · [Map](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/#map) · [Leaderboard](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/#leaderboard) · [Submit parameters](../web/landing-grid-entries/) · [한국어](../README.ko.md) · [日本語](../README.ja.md)

At 40 cm and +8° roll, two controllers both stabilize in 330 ms. Changing only the roll to +31° leaves both robots standing at the end, yet only one passes. What did the final frame hide?

[![A synchronized Go2 landing with the right rear thigh selected and two vertical sections below the robots.](landing-grid/go2-grid-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/)

[Download the fixed study ZIP](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/study/go2-grid.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/study/SHA256SUMS) · [File inventory](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/study/manifest.json)

The archive contains the three frozen profiles and their 2,340 scored poses, 14,040 native trials across six margin settings, and three JSON files with the rules, native results and matched margin summaries. The live board can acquire new entries without changing the archived comparison. The 780 poses share 396 height and absolute-roll groups.

## A one-minute investigation

1. Both controllers first touch the ground with their feet at **124 ms**. At **1,742 ms** the reference controller has three feet down. Its right rear thigh enters the floor contact margin. The hip-gain example has four feet down.
2. Select **Close-up** and **Collision shapes**. The geometric gaps at this sample are **0.993661 mm** and **18.942905 mm**. Open **Foot contacts and final stability** and select **Match section scales**. The sections initially magnify each gap independently. The orange band is 1 mm wide in model space.
3. Advance by 2 ms twice. Just two samples registered the thigh. At **1,966 ms** A begins its final uninterrupted stable interval. B began its own at **1,786 ms**. The contact still invalidates A.
4. Choose **Only one passes** to inspect [the other sign of roll](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?height=40&roll=-31&ms=1740). Here, the reference controller records three disqualifying samples and its first one is 2 ms earlier.
5. Try another hip gain. **Preview 24** samples 40, 48, 64 and 80 cm at ±8°, ±28° and ±31°. The unranked Hip 39 example passes all 24, but fails 26 of 780. **Continue to 780** keeps completed poses. Stop and resume within the same tab. Changing the nine numbers clears that run.

The 3D shell illustrates the body transforms. Switch on collision shapes to inspect the geometry used by the engine. Each section passes through the lowest point and center of the selected shape. Both panes follow the same part. The section shows separation from the floor. Neither a small distance nor the presence of a contact measures impact force.

## What the score rewards

| Controller | Hip, thigh, calf kp | kd on each joint | Passes | Non-foot failures | P90 | P95 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Reference PD](../web/public/robots/landing-grid/data/reference.csv) | 34, 34, 34 | 2.4 | 752 | 28 | 680 ms | 788 ms |
| [Damped PD](../web/public/robots/landing-grid/data/damped.csv) | 42, 42, 42 | 3.0 | 746 | 34 | 668 ms | 846 ms |
| [Hip 39 · unranked example](../web/public/robots/landing-grid/data/example.csv) | 39, 34, 34 | 2.4 | 754 | 26 | 690 ms | 800 ms |

All three have zero target offsets. The board sorts by pass count descending and then P90 ascending. For `n` passes, P90 is element `ceil(0.90 × n)` in the sorted one-based list of successful times. Identical pairs share a rank, as in 1, 1, 3. A controller that never recovers has neither a percentile nor a rank.

[![The two signs of roll produce separate cells. The map also compares both controllers over their shared passes and at a chosen deadline.](landing-grid/go2-map-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/#map)

Out of the **752** poses where Reference PD and Hip 39 both pass, Reference PD is faster in 452, Hip 39 in 36, and 264 are ties. At a 500 ms deadline, the counts are **413 vs 405**. This answers a different question from eventual recovery. Common-pass percentiles use the same set of poses on both sides. The map’s time filter never affects the competition.

### Fixed protocol

- [go2-grid-v1](../web/public/robots/landing-grid/protocol.js) uses the [single-pose scoring loop](../web/public/robots/landing/challenge.js) and a fixed [Go2 model](../web/public/robots/assets/go2.mjb). [Model license](../web/public/robots/assets/go2-LICENSE.txt) · [Source and simplifications](go2-recovery.md).
- The grid consists of 12 base heights from 36 to 80 cm in 4 cm increments and 65 signed rolls from −32° to +32° in 1° increments. Translation, tilt and orientation are initialized before stepping. Joint angles start at the home pose. All velocities are zero. Heights are measured from the model’s base origin to the plane.
- Each run covers 0 to 3,000 ms inclusive at 2 ms intervals. A stable sample has four feet in contact, base height ≥ 0.16 m, tilt ≤ 12°, linear speed ≤ 0.14 m/s and angular speed ≤ 0.55 rad/s. The stable stretch must extend through the last 400 ms. The score is its **start** time after release. Failure times never enter successful percentiles.
- A non-foot floor contact at any sample disqualifies the entire trial. It takes precedence over an unstable finish. A positive separation can count because the model has a contact margin. The replay marks the first reported sample. When more than one part qualifies there, it tracks the smallest gap, breaking ties by geometry index.
- The controller computes proportional and derivative torques relative to the home target plus joint offset, then clips to actuator control limits. All four legs share the three gains and offsets. The parameters are fixed across the entire grid.
- All poses and outcomes are public. A tuned controller can exploit those specific poses. For secondary analyses, group the two roll signs by `(baseCm, abs(rollDeg))`, giving **396 groups**. These deterministic trials give no estimate of deployment reliability or of performance on hidden terrain.

## Change the contact rule or the model?

[![At a 0.95 mm cutoff the reference earns 754 recoveries by rescoring, but 753 by rerunning physics. The card shows the two measured gaps.](landing-grid/go2-cutoff-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?cutoff=0.95#margin)

In the first calculation, keep the original motion and four-foot stability flags. Disqualify only when a recorded non-foot floor gap reaches the selected cutoff. Distances outside the original band were never logged. The comparison therefore restricts cutoffs to [0, 1] mm.

In the second calculation, change the margin for 19 non-foot collision geometries **before** integrating. Keep the original margins for the floor and all four feet. Start each of the 14,040 native simulations from rest. The saved comparison covers three controllers at six margins. A custom browser run supports the first calculation. The grid’s paired controller view and leaderboard use the original model. The separate [margin experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/) loads a fresh model for every side and changes 19 collision margins only in the right-hand simulation.

| Margin or cutoff | Reference, rescored | Reference, reintegrated | Damped, both methods | Hip 39, both methods |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 mm | 752 | 752 | 746 | 754 |
| 0.995 mm | 752 | 752 | 746 | 754 |
| 0.990 mm | 753 | 752 | 746 | 754 |
| 0.950 mm | 754 | 753 | 746 | 754 |
| 0.500 mm | 754 | 754 | 746 | 754 |
| 0 mm | 754 | 754 | 746 | 754 |

**One pose explains the 0.950 mm discrepancy.** In the reference run at 40 cm and −31°, the smallest recorded non-foot gap was 0.988347 mm. With the reduced margin, the first disqualifying sample arrived at 1,750 ms and the smallest recorded gap became 0.949766 mm. Changing a margin can also change subsequent motion. The small numerical differences cannot establish a manufacturing tolerance.

[Native CSV](../web/public/robots/landing-grid/margins/native.csv) · [Runtime and changes](../web/public/robots/landing-grid/margins/native.json) · [Recalculated table](../web/public/robots/landing-grid/margins/recap.json)

### Where the paths separate

The reference controller has two disagreements between rescoring and reintegration across the six margin settings. Both start at 40 cm. Their signed rolls belong to one mirror group.

| Launch and margin | First flag at 1 mm | First gap difference | Flag in rerun | Recorded minimum, original → rerun |
| --- | ---: | ---: | ---: | ---: |
| [−31° · 0.950 mm](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/) | 1,740 ms | 1,742 ms | 1,750 ms | 0.988347 → 0.949766 mm |
| [+31° · 0.990 mm](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?roll=31&margin=0.99&ms=1744&view=detail&shapes=1) | 1,742 ms | 1,744 ms | 1,744 ms | 0.992675 → 0.984980 mm |

[![The right rear thigh in both models at 1,744 ms. The closest point is 0.005020 mm inside the new model’s contact margin.](landing-grid/go2-opposite.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?roll=31&margin=0.99&ms=1744&view=detail&shapes=1)

Each graph follows one collision shape at every sample. Its signed distance to the floor comes from the lowest point on the primitive, even when the solver emits no contact. The first gap difference uses an absolute threshold of 0.000001 mm. The score considers **all** non-foot contacts. The left marker and section describe the original model. The label “Flagged now” on that side applies the new cutoff to the original list. The two traces can separate after the solver sees a different set of constraints. The micrometer readout shows sensitivity to a numerical setting.

**Trace CSV.** Each of 1,501 rows covers a single time from 0 to 3,000 ms. The gaps in mm describe the labeled shape. The contact geometry IDs and minimum reported distances cover all non-foot contacts. A blank means that there is no such contact at this sample. Foot masks use bits 0–3 for FL, FR, RL and RR. Stability is the instantaneous four-foot, pose and velocity test. The final score also requires a continuous stable finish and no disqualifying contact.

[Chrome](landing-grid/margin-chromium.json) and [WebKit](landing-grid/margin-webkit.json) independently recalculated all 14,040 rows in the [Python table](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/native.csv). All verdicts, failure reasons, event times and final stable starts agreed. The largest absolute difference between reported minima was less than 0.000001 mm. Repeats on the same hardware check implementation consistency.

```sh
# With a locally built site running on port 9037 and Playwright in NODE_PATH
node --test web/go2-margin.test.js
for browser in chromium webkit; do
  LAB_BROWSER="$browser" node web/check-margins.cjs http://127.0.0.1:9037/
  LAB_BROWSER="$browser" node web/check-margin-numerics.cjs http://127.0.0.1:9037/ "margin-$browser.json" 4
done
```

## Data and checks

**One row per pose.** The three canonical tables each have 780 rows ordered by increasing height and signed roll. Empty numeric fields mean the event did not occur or a score is undefined. The [live manifest](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/data/board.json) contains the parameters, source, runtime, rule version, artifact hashes and ranking. [Checksums](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/data/SHA256SUMS) cover all tables and the board.

| Columns | Meaning |
| --- | --- |
| `baseCm`, `rollDeg` | Height in cm and signed roll in degrees. Together they identify a pose within each controller. |
| `stableMs`, `failure` | Successful start time in ms or the disqualification reason. |
| `firstFootMs`, `fourFeetMs`, `firstFLMs`, `firstFRMs`, `firstRLMs`, `firstRRMs` | First foot, first simultaneous four-foot contact and first contact for each leg. FL/FR are front left/right, RL/RR rear left/right. |
| `nonFootMs`, `firstBody`, `firstGeom` | First disqualifying sample, body name and collision index. |
| `firstGapMm`, `marginMm`, `minContactGapMm` | First indicated gap, inclusion margin and smallest distance among recorded non-foot contacts in mm. Negative values indicate geometric penetration. |
| `nonFootSamples`, `finalStableMs` | Count of flagged **samples**, and start of the final qualifying stable stretch even when disqualified. |
| `minBaseMm`, `peakTiltDeg` | Lowest base height in mm and highest tilt in degrees. |

**One row per sample.** The browser’s paired trace contains 1,501 samples per controller, the four foot flags, the present and accumulated failure indicators, the nearest indicated non-foot geometry and gap, and MuJoCo position and velocity coordinates. Floating-base positions use metres and a unit quaternion. Hinges use radians. Linear velocities use m/s and angular velocities rad/s.

**What you share.** A view link includes the nine numbers, version, model hash, time, signed pose, reference, preset camera, section scale, contact filter, deadline, language and theme. Freehand camera rotation stays in the PNG. A link reconstructs the pose without publishing your name, GitHub handle or local test scores. To reproduce a custom full grid, run it again. The browser run JSON identifies the local CSV by SHA-256 and includes a view URL. It references the official evaluator fingerprint separately. An entry contains only the display name and nine numbers.

### Run again

From the root with Node 24, Python 3.11 and a new scratch directory, use the following commands. Run the lightweight checks without Python MuJoCo first.

```sh
npm --prefix web ci --ignore-scripts
node --test web/landing-grid.test.js web/landing.test.js web/recovery.test.js
python3 scripts/verify_go2_margin.py

work=$(mktemp -d)
node web/collect-landing-grid.js "$work/rebuilt"
for id in reference damped example
do
  cmp "$work/rebuilt/$id.csv" "web/public/robots/landing-grid/data/$id.csv"
done
node web/run-landing-grid.js --output "$work/official" --cache "$work/cache"
(cd "$work/official" && shasum -a 256 -c SHA256SUMS)
```

The [runner](../web/run-landing-grid.js) recomputes all distinct input vectors on a cold build. The reuse key covers the nine numbers, model hash, scoring and runtime code, WebAssembly, Node version, platform and architecture. The submitted JSON hash is stored separately, so updating a name refreshes the record without changing dynamics. Use only a local cache you control. The public workflow saves cache records only on main-branch pushes. Pull requests display provisional results in a separate job. The site job checks the record hashes before deployment. Local reference-only site builds show the two baselines and the unranked tutorial separately.

To repeat the six-margin study with the independent [native evaluator](../scripts/study_go2_margin.py), continue in the same shell.

```sh
python3.11 -m venv "$work/python"
"$work/python/bin/python" -m pip install mujoco==4.1.0 numpy==2.4.6
"$work/python/bin/python" scripts/study_go2_margin.py "$work/native" --workers 4
python3 scripts/verify_go2_margin.py "$work/native" --write
```

The original model’s 2,340 native rows matched the recorded success times, failure reasons, first disqualifying sample and final stable start. A different build can change the last digits of a gap. Keep raw outputs and review a disagreement before extending any conclusion.

### Reproduce the browser checks

After [building and serving the site](display.md#verify-in-a-browser) with the Playwright setup described there, set `base` to its root URL.

```sh
LAB_BROWSER=chromium node web/check-landing-grid.cjs "$base" "$work/chrome"
LAB_BROWSER=webkit node web/check-landing-grid.cjs "$base" "$work/webkit"
GRID_FULL=example,reference,damped node web/check-landing-grid.cjs "$base" "$work/tables"
node web/check-challenge-links.cjs "$base" "$work/links"
node web/measure-grid.cjs _site "$work/browser.json" 10
node web/benchmark-landing-grid.js "$work/volumes"
```

The benchmark creates temporary synthetic controllers only in its scratch directory. Each complete browser comparison re-integrates all 2,340 poses. On the reference Mac, Chrome 159 and WebKit 27.2 exported byte-identical CSVs to Node 25.4.0 for all three controllers. The [desktop timing record](landing-grid/browser-timing.json) uses ten new contexts on an M4 Pro, with compressed responses limited to 10 Mbit/s and 40 ms added per request over loopback. It excludes DNS, TLS and CPU emulation. P75 was 204 ms to the first captured frame, 2,789 ms to interactive replay, 1,117 ms from starting the preview to its 24 results and 18,985 ms from starting that preview to all 780 results. P95 from pressing stop to the next ready animation frame was 18 ms. These figures describe this device and benchmark configuration only.

## Scoring cost

On [the Ubuntu 24.04 GitHub runner](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49450706927), Node 24.22.3 performed ten incremental builds with three baseline tables available. Each build computed exactly one uncached submission. **P95 was 83.959 s**. Each of the first three builds started with the same input and produced the same CSV digest. This measures scoring and record assembly. Queue time, checkout, package installation, cache transfer and site deployment are separate. [Ten measurements and record hashes](landing-grid/github-timing.json) · [Repeat the calibration](../.github/workflows/go2-grid-calibration.yml)

The table below shows a local cost check on the M4 Pro with Node 25.4.0. Each volume starts with an empty cache and includes three reference or tutorial records. Each changed run modifies one hip gain. Restoring the original gain reuses the earlier record. Other work ran on the machine, so use the timings as examples.

| Simulated submissions | Cold build | Unchanged | One change | Restore |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 130.456 s | 0.027 s | 32.879 s | 0.026 s |
| 10 | 440.626 s | 0.078 s | 36.812 s | 0.067 s |
| 50 | 2013.393 s | 0.292 s | 33.395 s | 0.267 s |

[All build measurements](landing-grid/costs.csv) include two more cold repeats at one submission. Their SHA256SUMS were identical.

## Reproducing a new submission

[Open the example](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?preset=example#controller) and run all 780 poses. The two counters compare B against the stored table for the **same nine control values**. A name change does not change the motion. The first counter checks failure reason and stabilization time. The second checks all 20 CSV fields at their published precision. A custom controller without a saved table has no comparison.

When values differ, select a pose to inspect saved and local values. An asterisk marks a score field change. Replay starts at the local non-foot contact if present, then falls back to saved contact, local or saved stabilization, or release. The two 3D views still show A and B simulated in the browser. The table supplies the saved observations. Expand the details to identify the stored input, runtime and CSV. Local results never overwrite the published board.

### Offline benchmark

From a checkout with the web dependencies installed, run each size in a new directory outside the checkout.

```sh
cd web
study=$(mktemp -d)
for n in 1 10 50
do
  node benchmark-grid-add.js "$study/$n" "$n" || exit 1
done
```

Each size counts synthetic entries only. The initial run also computes two references and one tutorial. We add one distinct controller, require exactly one new evaluation, then independently rebuild the final roster without a cache. Both the ranked board and the SHA-256 manifest of every pose table must agree. We truncate the new local cache record, require a single recomputation, then add a differently named duplicate and require the same rank and table without recomputing. The program writes report.json only after all assertions pass. It leaves the inputs and outputs in the study directory. These tests never enter the public submission queue.

### Scaling up the roster

[Download the measurements and recount the scores](landing-grid/additions/). Pass a third argument to run the initial and clean physics evaluations in separate worker pools, each with a new empty output directory. For example, `node benchmark-grid-add.js "$study/parallel-10" 10 10` starts ten workers for a roster of ten. Each worker integrates all 780 poses of a controller. The standard compiler validates the resulting records and assembles the board. Incremental evaluation and repair still use the serial compiler. The report separates worker evaluations from assembly events.

### Keep B and compare with the leader

1. [Load the example](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/#map) or import your controller as B. Run the preview or the full grid for unsaved gains.
2. **Load #1 as A** loads the first listed leader, including reference controllers. **Use as A** on the board lets you pick a particular tied controller. Choosing the controller name instead replaces B. The selector groups entries with the same physics record.
3. The four cards show counts over the evaluated poses. Only A or only B includes exactly one success. A faster and B faster include two successes and a strict time difference. Equal times and double failures remain on the map. The lower line previews the next pose in each group. For paired passes the largest absolute difference comes first, then ascending height and roll. Repeated selection advances from the current pose and wraps. Replay starts at the earlier stabilization time for two successes, or at the contact inspection event for a split outcome.
4. [Inspect a 60 ms gap](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?height=44&roll=-31&ms=1506#compare). Hip 39 stabilizes at 1,506 ms, Reference PD at 1,566 ms. A shared URL identifies a submitted A by its saved record key and B by its nine gains. If the record is removed or the runtime key changes, a warning identifies the fallback to Reference PD. A local B sweep stays on the current device. Re-run unsaved gains to refill the map after reopening a link.

For an optional browser test, install Playwright externally and point the following command at a local reference build and the ten-entry scratch directory. It loads test records only in intercepted requests on the local page.

```sh
node web/check-grid-opponents.cjs http://127.0.0.1:46483/ "$study/parallel-10/initial"
```
