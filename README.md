# Mossland Physical Simulation Lab

<!-- opendevs-badges:start -->
[![Lifecycle: Lab](https://img.shields.io/badge/Lifecycle-Lab-eab308?style=flat)](https://links.moss.land/ecosystem-registry.json)
[![Website: physical-sim-lab](https://img.shields.io/badge/Website-physical--sim--lab-2563eb?style=flat)](https://mosslandopendevs.github.io/physical-sim-lab/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-64748b?style=flat)](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/LICENSE)
<!-- opendevs-badges:end -->

[Replay the comparison](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=en) · The parcel arrives at 21 seconds. Who can confirm the handoff? Compare the simulated route with the receipt chain. In the late case, the missing receipt arrives at 24 seconds.

[Method and limits](web/public/robots/relay/NOTES.md)

**Why open source?** &nbsp; [It went in 24.80 mm. Why did it fail?](https://mosslandopendevs.github.io/physical-sim-lab/why.html?lang=en) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/why-ko.html) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/why-ja.html)

**English** · [한국어 빠른 시작](README.ko.md) · [日本語クイックガイド](README.ja.md)

> **Lifecycle: Lab** — experimental, best-effort, and subject to change or retirement. The `physical-sim-lab` entry in the [Mossland ecosystem registry](https://links.moss.land/ecosystem-registry.json) follows [MIP-1](https://agora.moss.land/proposals/6a85129f8be190cf5d2ebcc1), ratified on 2026-09-02.

Run robot control experiments, inspect contact failures and download simulation traces in your browser. The collection also includes OpenUSD scenes, industrial tasks and building models.

**[SO-101](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html?lang=en)** · [Motion Transfer](https://mosslandopendevs.github.io/physical-sim-lab/motion/?clip=contact&lang=en) · [JavaScript](web/public/motion/) · [Tests](web/motion.test.js)

Choose **Scan video** to locate the red block again from the fixed and wrist views. Use **Compare blind spot** to see what changes when the wrist camera is excluded. The 3D pose follows the recorded joints. [Video and joint log format](docs/so101-recordings.md)

In [Motion Transfer](https://mosslandopendevs.github.io/physical-sim-lab/motion/?clip=contact&lang=en), choose **Inspect arm** to follow one elbow in the video, 3D view and angle plot. **Next arm gap** moves to a missing observation. The chart leaves a gap even if another arm is visible. When processing a file, a detected scene cut starts new track numbers.

**[Explore 49 experiments](https://mosslandopendevs.github.io/physical-sim-lab/explore/)** · [FR3 contact comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [Research & reproducibility](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en) · [45-minute lab](https://mosslandopendevs.github.io/physical-sim-lab/classroom/) · [All demos](#run-the-3d-demos) · [Research reports](https://mosslandopendevs.github.io/physical-sim-lab/reports/?lang=en) · [Report 02](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en#p9) · [Open challenges](https://mosslandopendevs.github.io/physical-sim-lab/explore/?domain=Challenges#catalog) · [Research data](#research-data) · [Reproduce locally](#reproduce) · [03 · What changes the verdict?](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=en)

Choose **Largest gap** to pause where the displayed values differ most, then open the 3D experiment at that instant. For the FR3 insertion replay at 4.000 s the two tip depths differ by 24.26 mm. Both attempts fail the seating criteria. The comparison uses the rounded preview samples and selects the earliest tie. A larger difference alone does not establish success.

![FR3 insertion depths for two offsets with the largest sampled gap selected](docs/sample-gap.png)

Switch to **Compact list** to browse by experiment family. Search for a task, save a row and open **Saved** to compare your shortlist. Switching back to cards keeps the filter and selection.

<img src="docs/catalog-mobile.png" width="292" alt="Compact experiment catalog with robot tasks and a bookmark on each row">

[![OpenUSD physics experiments](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/workflows/drop-test.yml/badge.svg)](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/workflows/drop-test.yml)
[![Publish browser demos](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/workflows/cable-sweep-pages.yml/badge.svg)](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/workflows/cable-sweep-pages.yml)

## How much energy did the robot receive?

Open the [delivery robot charging meter](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=en). Compare a full session, a short session, a disputed bill and a missing end record. Export a trace to check the simulated bill separately. The model uses constant power, a fixed efficiency and a synthetic battery. It connects to no charging equipment. See the [meter assumptions and trace format](web/public/robots/charge/NOTES.md).

### Which robot delivered the parcel?

[Replay the three handoffs](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=en) of parcel PX-17. Compare a late receipt with an unrelated parcel, a missing acknowledgement and a retry. A delivery in the illustration is not evidence of receipt. The right-hand panel follows the log. [Fixed inputs and checks](web/public/robots/relay/NOTES.md).

| [Charging meter and bill](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=en) | [Parcel handoffs](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=en) |
| --- | --- |
| [![Charging meter and bill](web/public/explore/art/robot-energy.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=en) | [![Parcel handoffs](web/public/explore/art/parcel-relay.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=en) |

## Research Workspace · G1 — Walking without a terrain map

[**Compare 9 and 12 cm steps**](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=en&a=stairs3&b=stairs4&ms=2398) · [Low grip](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=en&a=flat&b=slick4&ms=3308&metric=loadedSpeed) · [After the exit](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=en&a=ramp4&b=dip4&ms=4424) · [04 · Still upright. Did it get through?](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=en)

Use **First difference** to pause both G1 replays at 2,040 ms on the 9 cm and 12 cm steps. Right-foot loads are 257.5 N and 0.0 N. The shaded bands mark different support patterns that persist for at least ten 2 ms samples before either robot falls. A foot counts as loaded above 20 N. Use **Previous** and **Next** to compare all three intervals. The timing alone cannot establish the cause of a fall. A dash (—) means the foot loads are unavailable. A count of 0 means the replay finished with no qualifying intervals.

[![G1 · Compare 9 and 12 cm steps](web/public/reports/04/en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=en&ms=2422)

The same policy tackled 17 simulated courses. On 9 cm steps the right shin link touched the edge 124 ms before the fall. On 12 cm steps the robot avoided the fall threshold but never cleared the course. Select a contact to locate it in 3D or drag the graph to compare both walks.

## Research Workspace · G1 — One stride, 50 ms apart

[**Inspect the last 100 ms before a fall**](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&ms=762) · [Try a later push that causes a fall](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&angle=112.5&j=28&a=0&width=100&ms=932) · [Paired CSV · 3,840](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/pairs.csv) · [Method](docs/workspace.md)

**Can a 50 ms delay reverse the result?** Try [247.5° · 0 → 50 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&width=100&angle=247.5&j=24&a=0&ms=864) and [247.5° · 50 → 100 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&width=100&angle=247.5&j=24&a=50&ms=848). The simulated push stays at 240 N for 100 ms (24 N·s). In the first pair, 864 ms after each push starts, A carries 346.8 N on its left foot and B has no foot above 20 N. Only B falls (+892 ms). In the second pair only A falls. At 225° the direction of the reversal also depends on when you start. Compare [50 → 100 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&width=100&angle=225&j=24&a=50&ms=1012) with [100 → 150 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&width=100&angle=225&j=24&a=100&ms=1024).

**G1 · [Review a simulated fee](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&review=job) · [Restore a record](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&review=archive)**

![The G1 poses at four times and a conflicting submitted foot load](docs/g1-review.png)

As reviewer, rerun two G1 pushes in MuJoCo WASM 4.1.0 (247.5°, 24 N·s over 100 ms, offsets 0/50 ms). Select +864 ms to inspect A’s 346.8 N left-foot load and B’s unloaded feet. B falls at +892 ms. Adding 80 N to the submission holds all 100 demo points without changing the replay. Checks cover the sweep summary, settings, units, exact fall timing, both feet (±0.01 N and matching support above 20 N) and pelvis height (±0.00001 m) at +0/100/864/892 ms.

The four time buttons show A on the left and B on the right, rendered from the two local 3D runs. A flagged submission never changes these poses. Select a time to inspect its original scene, then return to the review to try another claim.

Remove or modify one of four JSON records (settings, usage terms, A, B). Restore only from a copy matching its pinned SHA-256. Save and recheck the receipt in the same mode against a matching local run. A reproducible hold remains a hold. These in-memory exercises do not restore model binaries, authenticate authors, prove inference, certify hardware or transfer funds.

The Δ labels show the largest absolute difference in foot load across both runs and both feet at each sample (µN), including rounding of saved values to six decimal places. **Save bundle** exports the current originals and backups as one UTF-8 JSON file (g1-bundle-v1, ≤64 KiB). Remove original.B, then use **Inspect local file**, restore and save again. Preserve JSON key order and number formatting. Each record is hashed after compact serialization. The app checks both copies against built-in digests, repairs only originals with a matching backup and keeps the bundle on hold if any copy fails. Local inspection checks content only. The 3D view always shows the reference simulation. Reset returns to the separate receipt exercise.

**Play, then pause** stops near the midpoint of the last interval after the pulse and before the first fall where the two support patterns differ and remain fixed for at least 20 ms. A dot marks a foot above 20 N. Bars saturate at 600 N. With reduced motion the control jumps directly there. The dashed band marks the interval, ◆ the comparison time and ▼ the first fall. This is a timing comparison, not evidence of what caused a real robot to fall.

[![Two synchronized G1 walks with projected centers of mass, contact loads and pelvis height](docs/workspace-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=en&ms=762)

Push a walking G1 sideways with 240 N for 100 ms. At +762 ms, A has no load on either foot while B carries 333 N on the left. Scrub the graph, overlay the unperturbed walk or export both traces. Across 3,840 overlapping simulation pairs, delaying the push by 50 ms prevented 75 falls and introduced 83.

## G1 · Same sensor readings, different landings

[**Explore prediction errors**](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=en&a=505&b=489&seed=1731&d=29&ms=510#unseen) · [Compare the two sites in 3D](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=en&a=505&b=489&seed=1731&d=29&ms=510#stage) · [Methods and data](docs/g1-unseen.md)

The network trained without stepping stones predicts **12.0%** support at both sites. The simulated ankle held at site 505 in **48 of 48** loads and at site 489 in **3 of 48**.

[![Explore prediction errors](docs/g1-unseen-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=en&a=505&b=489&seed=1731&d=29&ms=510#unseen)

Choose a terrain and select a cell to inspect its 48 trials. Across 2,584 sites the neural network has the lower Brier score. Weight six terrain types equally and logistic regression wins for all three seeds. The slope has just four sites.

## Go2 · 780 landings

**[Why did one robot fail when both ended on their feet?](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/)** Stop at **1,742 ms**. A’s right rear thigh is 0.994 mm above the floor, inside MuJoCo’s 1 mm contact margin. That event disqualifies A. Both robots later stand on all four feet. Open the foot tracks to see when support returns.

[![Go2 comparison at 1,742 ms with foot counts, measured thigh gaps and editable gains](docs/landing-grid/go2-grid-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/)

[**Compare your controller with the leader**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=en#map) · Keep your controller in **B** and choose **Load #1 as A**, or choose **Use as A** beside any entry. The cards replay poses where one controller recovered or one stabilized sooner.

[![Landing map with four shortcuts to the next matching pose](docs/landing-grid/compare-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=en#map)

In the default pair, B recovers twice when A fails. A stabilizes first on 452 of the 752 shared passes. [**Watch B recover 60 ms sooner**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=en&height=44&roll=-31&ms=1506#compare) · [Recheck the 1, 10 and 50 entry experiments](docs/landing-grid/additions/)

[**Recheck all 780 landings**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=en&preset=example#controller) · Keep the example settings and choose **Run all 780**. Compare B’s outcome and stabilization time with the saved run, then check all 20 fields. Select any differing pose to replay it in 3D.

[![Recheck all 780 landings](docs/landing-grid/audit-en.png)](docs/go2-grid.md#reproducing-a-new-submission)

**Try it in one minute.** Change B’s hip gain. Run **Preview 24**, then **Continue to 780**. Choose **Only one passes** to find a split decision. Use **Copy view link** or **PNG** to share the pose. [Enter the challenge](#enter-the-780-pose-challenge) · [Leaderboard](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/#leaderboard) · [Raw trials and protocol](docs/go2-grid.md)

## Go2 · A 45-minute control lab

[**Predict the first landing**](https://mosslandopendevs.github.io/physical-sim-lab/classroom/) before looking at the results. Change just one hip gain. Can a controller pass more poses but recover less often by 500 ms? [Test the deadline](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=byTime&rollDeg=31&ms=1742#scores) and [replay the evidence](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=2&rollDeg=31&ms=1742).

[![The Go2 workshop before the first drop. Two robots share a clock and a camera, with a prediction exercise on the right.](docs/classroom/predict-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/classroom/)

[Student notebook](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2.ipynb) · [Instructor guide](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.html) · [Check worksheets](https://mosslandopendevs.github.io/physical-sim-lab/classroom/#compare) · [Offline kit](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip) · [Results and verification](docs/classroom.md)

Students can export a private worksheet with a replay link, two source rows, their rule and one limitation. Instructors can compare up to 12 files locally and rerun all 780 poses for a custom gain.

## FR3 · What changes when a wrist reading freezes for 50 ms?

[**Hold to failure**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=en&case=11) · [Failure to hold](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=en&case=0) · [Peak order reversal](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=en&case=10&mode=live&phase=1750) · [Methods and data](docs/fr3-clearance/)

[![FR3 · What changes when a wrist reading freezes for 50 ms?](docs/fr3-clearance/en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=en&case=11)

With live input the plug cleared the skew socket wall by **0.223 mm**. Holding the last wrist reading still allowed 24 mm of insertion, but the plug overlapped the wall by **0.056 mm**. Two other fixtures changed from failure to a hold. This pilot uses 12 fixtures and one training seed.

## FR3 · Can the recording clock reverse the peak order?

[**Compare the two peaks in 3D**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [Start at 0 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=0&magnify=2#replay) · [First contact](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=first&phase=500&magnify=2#replay) · [Retry contact · 1,500 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=retry&phase=1500&magnify=2#replay)

Keep the same two motions and record every 2 ms. Start at **0 µs** and A (joints only) has the higher recorded wall load peak by **1.71 N**. Select **500 µs** and B (joints and wrist) leads by **45.05 N**. Both plugs still stop short of the target depth.

[![FR3 cutaways at the two recorded maxima. A reaches 158.418 N at 3.69450 s and B reaches 203.466 N at 2.93850 s. The eight buttons change the recording start.](docs/fr3-recording/peaks/pair-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay)

Choose **Separate times** to inspect each peak. Select [**Both at B**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&sync=b&magnify=2#replay) to see A’s instantaneous **117.295 N** at B’s peak. Use **− / +** for 250 µs steps or **Slow replay** for the surrounding motion.

<details>
<summary>Which samples caught the spike? View the 16 ms trace and check all 324 pairs.</summary>

[![B’s 250 µs trace. The 0 µs clock misses the spike at 2.93850 s. The 500 µs clock captures it.](docs/fr3-recording/peaks/trace-en.svg)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay)

Only one of the 324 matched pairs changed peak order across eight starting times. This example was selected after inspection. [Methods and limits](docs/fr3-recording/peaks/) · [Eight starts](docs/fr3-recording/peaks/example.csv) · [All pairs](docs/fr3-recording/peaks/pairs.csv)

</details>

## FR3 · When does touch help?

[**Try −1.6 mm**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/) and [**reverse it to +1.6 mm**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?x=1.6&ms=3146). With the same skew socket and the same two controllers, adding wrist measurements changes a jam into a hold in the first case. It reverses the result in the second.

[![FR3 at 3.726 s. The joint-only controller stalls near the rim. The wrist-assisted controller reaches 25.94 mm.](docs/fr3-shapes/pair-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/)

**Open the individual trials.** In the [main comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/#findings), wrist input changed **8 failures to holds and 7 holds to failures** after probing demonstrations. After straight demonstrations it gained 21 and lost 6. Each comparison covers the same 54 fixtures and three training seeds. A coarser integration step reversed the contrast between the two gains.

[First contact](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?ms=1864) · [27-cell map](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/#map) · [Protocol and measurements](docs/fr3-shapes.md) · [Data ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/data/fr3-shapes.zip)

**[Advance one physics step in 3D](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998000&phase=0&frame=3998000&magnify=2#replay).** At 3.99800 s the wall load on B is 147.527 N. Press **+** to move forward 250 µs. The same plug now registers **264.448 N**. Zoom in on the contact and download both poses and forces as JSON.

| [Inspect the exact contact](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay) | [Shift the first reading](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) |
| --- | --- |
| [![The exact FR3 contact at 3.99825 s](docs/fr3-recording/contact-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay) | [![Eight ways of recording one run at 2 ms intervals](docs/fr3-recording/clocks-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) |

Start recording every 2 ms at [0 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3240&us=3240000&phase=0&frame=3240000&magnify=2#sampling) or [250 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling). The measured peaks differ by **96.998 N**. Omit the last 2 ms and the spread across all eight starts falls to **0.378 N**. [Check all 648 runs](docs/fr3-recording/).

## Research reports

**[04 · Still upright. Did it get through?](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=en)**　12 passes, 4 falls and 1 incomplete crossing. Select a bar to compare a terrain against the level control.

[![04 · Still upright. Did it get through?](docs/report04-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=en)

[Research Workspace](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=en) · [JSON · 17](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.json) · [MuJoCo · 2 ms](reports/04/README.md)

**[03 · What changes the verdict?](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=en)**　Select any bar to open the matching 3D scene. Go2 recovered twice more with Hip39, yet Reference PD was faster in 452 of 752 shared successes. G1 sites 505 and 489 had the same predicted support but held 48 and 3 loads respectively. In FR3 case 11 the sampled peak rose from 84.47 to 154.25 N when the wrist reading froze for 50 ms.

[![Go2 stabilization times below the three simulation previews](docs/report03-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=en)

[Go2 · 780](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=en#go2) · [G1 · 2,584](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=en#g1) · [FR3 · 12](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=en#fr3) · [CSV · 3,376](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/index.csv) · [Source tables and checksums (ZIP)](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/data.zip)

**[02 · Between samples](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en)**　At 3.99800 s the FR3 plug exerts 147.527 N on the socket walls. One simulation step later the load is 264.448 N. [Step through the contact in 3D](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling), then [move the first reading by 250 µs](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&every=2000&phase=250#p9). How often does the recording clock change the peak by more than 1 N?

[![Report 02 in dark mode. Select one of three moments on the FR3 load trace, revisit a Go2 landing or rewind the G1 fall.](docs/display/between-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=2&lang=en&theme=dark)

[Compare 648 trajectories](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&metric=spread&rank=1#p10) · [Move the Go2 deadline](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&deadline=686#p3) · [Replay G1’s last 182 ms](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&slip=4#p5) · [Find 15 reversals on the FR3 map](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&cell=138#p7) · [Check overlapping data](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&key=2&pair=4609#p11)

[Try 10 exercises](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=en) in the browser. The verification kit includes 19 simulation inputs and three executed notebooks. Recalculate the tables offline with the Python standard library.

[English PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples-en.pdf) · [Offline HTML](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples.html) · [Jupyter + data](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/between-samples-checks-f501394.zip) · [SHA-256](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/SHA256SUMS) · [Methods and citation](reports/2026-12-02/README.md)

**[01 · Same motion, different outcomes](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=en)**　Two pushes of 240 N start 50 ms apart in the gait cycle. Why does only one G1 fall? Pick a frame in the [report preview](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=1&lang=en) to open the same moment in the 3D experiment.

[![Report 01 in dark mode, two G1 walkers 862 ms after the onset of a push, with the FR3, Go2 and G1 chapter links below](docs/display/reports-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=1&lang=en&theme=dark)

Try the [780-pose Go2 map](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=en&height=48&roll=31#p8) or [omit one of 48 loads](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=en&omit=45#p11) to see the G1 ranking change. The 13-page report covers simulated trials at [cded23c](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/cded23cb43980ef4cd042c6f6eb9b8ddbfa2a54f). The ZIP includes the data and three notebooks for recomputing six comparisons offline.

[English PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-results-en.pdf) · [Offline HTML](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-results.html) · [Jupyter + data](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-checks-cded23c.zip) · [SHA-256](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/SHA256SUMS) · [Build and cite](reports/2026-12/README.md)

## Research & reproducibility

[**Step through the last 2 ms of a G1 trial**](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en&case=g1&ms=4500). The pelvis moves from 3.77 mm above the cutoff to 0.13 mm below it. Rotate the 3D view, advance one step and share the exact frame.

[![G1 at 4.500 s, with a 0.50 m reference plane, the measured trajectory and 2 ms controls](docs/research/research-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en&case=g1&ms=4500&theme=dark)

[Move the Go2 deadline](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en&case=go2&deadline=500) to compare 780 landings, or [shift the FR3 recorder](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en&case=fr3&phase=250) to inspect a 96.998 N difference in sampled peaks. Each comparison links to its source.

[Verification report](research/aeb8c50/README.md) · [Evidence ZIP](https://mosslandopendevs.github.io/physical-sim-lab/research/physical-sim-lab-validation-aeb8c50.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/research/SHA256SUMS) · [Research page checks](research/publication/e63fb7c/README.md#english) · [15 research notes](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en#notes) · [Research roadmap](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en#roadmap)

The [release archive](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/validation-aeb8c50) preserves the checks for `aeb8c50`. Unpack it and run `python3 verify.py` inside the folder. [The verification guide](research/README.md) explains how to recompute each comparison from the source files.

## Insertion microscope

**[Why does 0.1 mm change the failure?](https://mosslandopendevs.github.io/physical-sim-lab/lab/)** At +3.2 mm the FR3 plug reaches 24.80 mm depth but misses the lateral tolerance. At +3.3 mm it stops just 0.54 mm inside the socket. **Both trials fail** with a 20 ms contact time constant.

Select **Only one in contact** to pause both 3D views at 2.434 s. Step forward 2 ms and the depth gap grows from 0.826 to 1.030 mm. Select **Only one ≥ 24 mm** to inspect the depth plot at 3.170 s. Each jump shows ±40 ms around the selected sample. Reaching 24 mm alone does not establish seating.

Select **Focus comparison** above the 3D views to pause at the current sample. Both views, charts and event buttons fit together on a phone. Rotate the phone for controls on the right. **Back to experiment** or Esc keeps the selected time and trial settings.

In focus view, select **First contact** or **Peak load** under either trace. Both views switch to elapsed time and show the same sample in a ±40 ms load window, clipped at the recording boundaries. In the default pair A peaks at 2.416 s (146.5 N). B reaches its highest recorded load at the last sample (4.000 s, 160.1 N), when A carries 16.0 N.

**Max load gap** pauses both 3D views and load plots at the earliest maximum of |A − B| across 2,001 simultaneous samples (0–4 s inclusive, 2 ms apart). The default simulation reaches 153.7 N at 2.490 s (A 0.0 N, B 153.7 N). Identical traces show 0 N and disable the jump. Missing loads or misaligned timestamps block replay. These simulated samples cannot establish physical loads or peaks between samples or beyond the recording.

**Focus comparison → Load limit** draws a dashed reference on both load traces. Choose an interval to inspect its first sample, peak or last sample. With the default simulated pair, A exceeds 140 N for **52 ms** (amber, brief). B stays above it for **1,636 ms** through the end of the recording (red with a solid top edge, sustained). Change the duration from 100 to 20 ms to classify both as sustained.

**Brief spike or sustained pressure?** At 140 N the simulated excess impulse is **0.173 N·s for A** and **22.916 N·s for B**. Select a total below either trace to move both 3D views and charts to the first sample reaching half that total (A 2.402 s, B 3.340 s). The bar tracks each trial’s own fraction. Set the limit to 20 N to see A cross back above it 29 times while B stays above after its first crossing.

Each total sums max(load − limit, 0) × 0.002 s across the recorded steps. Time above the limit includes all intervals. Re-entries exclude the first crossing and require a step at or below the limit in between. Changing the duration cutoff only changes the labels. These figures cannot establish damage or its cause.

The cyan dashed outline shows each simulated plug one sample before the selected interval. Compare the first sample above the limit, peak, last sample above and first sample back at or below the limit. A falls to 65.416 N at 2.418 s but still touches the socket. **One in contact** finds the first mismatch in contact state (load > 0.05 N) from interval start through 40 ms after its last sample, within the recording. At 2.434 s only B is in contact and the depth gap is 0.826 mm. This is a timing clue, not proof of cause. B has no observed return, so only **Record end** is shown. Reloading the same tab restores the open interval and cursor when session storage is available.

Each consecutive step strictly above the limit counts for 2 ms. Timestamps mark step ends. The initial pose is excluded and equality breaks the interval. The thresholds are adjustable analysis settings for synthetic trials, not equipment ratings. The record ends at 4 s and cannot establish when B unloads.

<img src="docs/insertion-comparison.png" width="1024" alt="Two insertion trials with shared depth and normal load scales at 3.170 seconds">

The two charts under each 3D view share scales across trials for the visible window. Read depth above normal load. The strip below marks samples above 0.05 N. Tap or drag either chart, or focus it and use the arrow keys. At 2.434 s, A has lost contact (0.0 N) while B still bears 148.7 N at just 0.60 mm depth. The plots show load magnitude only.

[![FR3 direct insertion at 4 seconds. The left plug is deep but off-center. The right plug stalls at the entrance. Both miss the seating criteria.](docs/fr3-loop.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/)

The loop shows simulation time from 1.50 to 4.00 s at half speed. [View the full still with load traces](docs/fr3-lab.png).

**Choose a starting point** · [FR3 wrist dropout](#when-the-wrist-signal-freezes) · [Inference budget](#fr3-inference-budget) · [G1 ankle support](#g1-ankle-support-on-uneven-ground) · [G1 timing lab](#g1-timing-lab) · [Walking balance](#g1-balance-under-a-timed-push) · [Go2 landing](#go2-landing-map) · [Classroom lists](#build-a-reading-list)

### Try it in 30 seconds

1. [Jump to first contact](https://mosslandopendevs.github.io/physical-sim-lab/lab/?frame=932) and press **Play**. Drag either cutaway to rotate both. The red point marks the strongest current plug contact.
2. [Test recovery at +3.3 mm](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.3&b=3.3&bc=Search&frame=933). Play from the load spike to watch B withdraw, shift laterally and seat. A stays blocked.
3. [Inspect the trade-off at +2.1 mm](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=2.1&b=2.1&bc=Search). Search seats the plug but raises peak load from 21.4 N to 56.1 N. Select **Copy view link** to share a frame or **Download A/B traces** to analyze all 2,001 samples per trial.

### What happens at each controller’s peak?

[Align the two load peaks at 0 ms](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.2&b=3.2&bc=Search&sync=peak&span=40&speed=0.1). With the same +3.2 mm offset and 20 ms contact time constant, Direct peaks at **2.416 s** and Search at **1.866 s**. Play the 80 ms window at 0.1× speed. Switch the plot to tip depth to see how each plug moves after the spike.

[![Two FR3 cutaways at their individual peak times, with the 146.5 N and 67.0 N peaks aligned to the center of the graph.](docs/display/fr3-figure-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.2&b=3.2&bc=Search&sync=peak&span=40&speed=0.1)

**Save figure** captures the selected poses and chart at 1,800 × 1,240 px. [Export and verify the traces](docs/insertion.md#export-and-check-a-comparison) to keep all 4,002 samples, including the ones outside the plot. [Phone view](docs/display/fr3-peaks-ko.webp) · [Tablet view](docs/display/fr3-peaks-ja.webp)

### What the sweep found

The same 101 signed offsets and three contact settings were tested once per controller. A seat requires both ≥24 mm tip depth and ≤2 mm lateral center error at 4 seconds. The load is a sum of simulated contact normals. It has no wrist-sensor calibration.

| Controller | Seated | Median peak | Largest peak |
| --- | ---: | ---: | ---: |
| Direct | 123 / 303 | 99.8 N | 160.1 N |
| Contact-triggered search | 303 / 303 | 63.4 N | 90.4 N |

![Peak normal load by signed offset for 10, 20 and 30 ms contact settings. Red marks identify 4, 8 and 11 conditions where search raises the peak.](docs/fr3-load.svg)

Search increased peak load in **23 paired conditions** by more than 0.001 N. At 30 ms the median peak rose from 37.6 to 59.6 N. The grid describes a fixed simulated geometry and a hand-designed controller. These counts do not estimate hardware reliability or generalization to other sockets.

[Protocol and reproduction](docs/insertion.md) · [CSV](web/public/lab/study.csv) · [JSON with model hash](web/public/lab/study.json) · [Phone screenshot](docs/fr3-phone.png) · [Negative-offset boundary](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=-3.2&b=-3.3)

### Does the direction of the offset matter?

[Compare −3.2 and +3.2 mm](https://mosslandopendevs.github.io/physical-sim-lab/lab/?pair=3.2) at 20 ms. The two tips reach **15.33 mm and 24.80 mm**. Both miss the seating criteria. Drag the profile to change the magnitude on both sides, or switch to [retry count at ±2.0 mm](https://mosslandopendevs.github.io/physical-sim-lab/lab/?pair=2&bc=Continuous&measure=attempt). The negative trial takes two retries. The positive trial takes none.

[![Signed offsets at 20 ms. The shaded band marks four pairs with different failure categories. The two linked cutaways show partial insertion and a deep but off-center plug.](docs/display/fr3-pairs-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?pair=3.2)

Across 150 nonzero pairs, the Direct controller changed failure category in **13 pairs**. No pair changed from seated to failed. The [paired protocol](docs/insertion.md#opposite-offsets) explains how to download the two measurements and their difference. The starting arm pose also varies with the target.

### What caused the load spike?

[Compare the two withdrawal commands](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.3&b=3.3&ac=Search&bc=Continuous&frame=933). Search starts withdrawal at a fixed waypoint. Continuous starts at the previous commanded waypoint. Both seated in all 303 trials. The median peak fell from 63.4 to 22.6 N. The largest increase was 0.0144 N or less. [Download the additional 303 trials](web/public/lab/feedback/continuous.csv).

## When the wrist signal freezes

**[Can one fresh reading save an insertion?](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1)** In the last 50 ms the wrist sensor repeats its previous value. Same controller, same socket, one change. B receives a fresh measurement at 2.110 s. Watch A stop at **0.32 mm** while B holds at **25.98 mm**. [Find a case where it hurts](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#repair) by clicking a loss.

[![The two FR3 cutaways with six wrist channels, learned time weights and the depth of each plug.](docs/display/fr3-wrist-pair-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1)

At this time and seed, restoring the reading gained **168 holds** and lost **10** across the grid. Across 30,720 replacement trials, choosing the largest pooling weight yielded fewer holds than expected from a random choice for both training methods and all three seeds.

[Compare outage lengths](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?scanMs=60#duration) on 1,024 placements. With short outages simulated during training, the MLP held more often at **50 ms**, seeds disagreed at **60 ms**, and the transformer led on all three seeds at **70 ms**. The change in ranking depends on these contacts, training examples and sensor timings.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/fr3-wrist-dark.svg">
  <img alt="Holds out of 1,024 at thirteen outage lengths. All seeds favor the MLP at 50 ms and the transformer at 70 ms." src="docs/fr3-wrist-light.svg">
</picture>

### Score your own corrections

[Get the NumPy kit](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist-kit.zip), extract it and run `python fr3_wrist_example.py`. Open `commands.json` in the [local scoring panel](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#practice). Start with 64 placements, then score all 1,024. Edit `propose` to test your own method. The browser reads numbers, runs MuJoCo on your device and keeps the scores in the tab. The evaluation grid is public.

[Protocol and reproduction](docs/fr3-wrist.md) · [Before and after](docs/display/fr3-wrist-restore-en.webp) · [Trial table](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist&file=tail.csv&controller=AttentionBurst&seed=1731#viewer) · [Scoring screenshot](docs/display/fr3-wrist-practice-en.webp)

## FR3 inference budget

**[Can one prediction guide the plug?](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/)** A probe collects 25 force and torque readings from the wrist. One controller evaluates a flow model once. The other uses the same weights 16 times. Here the first plug stops 0.31 mm into the opening and the second reaches 25.98 mm.

[![A red contact marker at the rim on A. B holds inside the socket. The map on the right lets you choose another matched offset.](docs/display/fr3-step-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/)

Extra flow steps gained 144 holds and lost 30 on the [same 1,024 fixtures](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#results) at seed 1731. A simpler, direct regression held most often among the learned methods **in all three training runs** with the full signal and 0.25 ms physics. We also tested MeanFlow and an additional direction loss. [Read the implementation and limitations](docs/fr3-step.md#learning-and-numerical-checks).

[Freeze the last five samples](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?x=-3.6&y=-1.2&c=0.7&t=14&a=Regressor&b=Regressor&rb=frozen&channel=0&frame=1055&zoom=1#signals). The same regression drops from 638 holds to 248. Compare the [original and frozen signals](docs/display/fr3-freeze-en.webp), then [time the controllers on your own device](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#timing).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/fr3-step-dark.svg">
  <img alt="Holds out of 1,024 for five inference methods and three seeds. A 50 ms outage reduces holds in every pair." src="docs/fr3-step-light.svg">
</picture>

**[Seven verdicts differed](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#boundary)** between 50,176 browser runs and their independent Python replays. Exchange the commands and inspect the last 101 samples. [Rescore with an extra 50 µm gap](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?um=50#sensitivity) to see how the label depends on the threshold. These are simulated contacts.

[Download the study](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/data/fr3-step.zip) · [Compare any two seeds](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?a=Mean&b=Mean&sa=17&sb=37#results) · [Reproduce the experiment](docs/fr3-step.md#reproduce)

## Six-axis contact probe

**[Can the arm feel a hidden offset?](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/)** The FR3 starts from the same pose. Move the socket in two dimensions, inspect 240 ms of forces and torques, and watch the arm withdraw and correct its aim. Each map cell runs two selected controllers on the same fixture.

[![Dwell holds the plug while a lateral probe stops at the opening. The 17 by 17 map shows where each controller holds.](docs/display/probe-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/)

[Switch the contact time constant from 15 to 25 ms](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?t=25&view=gap). The outcome reverses. Dwell now overlaps a wall by about 9 µm. The lateral probe clears the closest wall by about 69 µm. Both magnifiers use the same scale.

[![Magnified wall overlap on the left and a positive clearance on the right, with the four integration-step outcomes below the map.](docs/display/probe-gap-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?t=25&view=gap)

**The learned correction is sensitive to the simulation step.** Dwell held for the last 200 ms in 1,032 of 1,734 settings at the 2 ms training step. At a [1 ms integration step](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?us=1000&t=25), it held in 193. Commands and sensor readings stayed on a 2 ms clock. This numerical sensitivity limits what the apparent precision can tell us about hardware.

[See the four-step comparison](docs/fr3-probe-stability.svg) · [Inspect the sensing window](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?t=25&zoom=1&ch=5&frame=981&speed=0.1) · [Full arm](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?view=arm&frame=932) · [Protocol and checks](docs/fr3-probe.md) · [Download paired sensor windows, 13 fits and 69,360 simulation runs](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/data/fr3-probe.zip)

## FR3 joint sensing

**[Can the arm find the opening from joint signals alone?](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/)** Watch both arms probe for 240 ms. The plug on the left stops 0.27 mm inside the opening. The one on the right reaches 25.98 mm. Switch the physics step from 0.25 to [2 ms](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?us=2000) and both hold.

[![Two FR3 controllers at the same hidden socket position. At the held-out step, the fixed-step model stalls while the mixed-step model holds.](docs/display/transfer-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/)

[Select a joint reading](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?a=Joints&b=JointsMix&ch=8&frame=1030&zoom=1#observations) to jump to that time in both replays. The dots beside the 20 signals identify the inputs each controller uses. The plot shows how far each prediction missed the ideal correction.

[![Twenty measured signals, the fourteen active joint inputs and the spread of predictions from three training seeds.](docs/display/transfer-inputs-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?a=Joints&b=JointsMix&ch=8&frame=1030&zoom=1#observations)

At the unseen 0.25 ms step, mixing integration steps during training raised joint-only holds from **24 to 245 of 1,024**. With all signals the count went from **6 to 512**. Wrist sensing alone reached **592** with mixed training. At 2 ms all three fixed-step models held more often. These are matched results in one simulator. The [data card](docs/fr3-transfer.md) explains how the opening example was selected and why individual outcomes still change at fine steps.

[Compare all four steps](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/#generalization) · [Light figure](docs/fr3-transfer-light.svg) · [Dark figure](docs/fr3-transfer-dark.svg) · [Get 5,184 paired windows, 18 fitted models and 51,200 runs](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/fr3-transfer.zip)

## Contact policy test

**[Can the arm correct an offset it never saw during training?](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy)** At +6.85 mm, the fixed 3.5 mm correction stalls. A small conditional flow matching network predicts a 6.61 mm shift toward the center and seats the plug.

[![At +6.85 mm the fixed correction stalls while Flow seats. The plots show final errors by offset for three controllers.](docs/fr3-policy.png)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy)

Both learned controllers used 183 simulated corrections. We evaluated each method at 100 new combinations of offset and contact setting, first with nominal observations and then with a +0.75 mm bias on the sensed contact centroid. Mean final lateral error includes failed trials.

| One-retry policy | Seated, nominal | Mean error | Seated, biased | Mean error with bias |
| --- | ---: | ---: | ---: | ---: |
| Fixed shift | 70 / 100 | 1.410 mm | 70 / 100 | 1.410 mm |
| Affine regression | 98 / 100 | 0.238 mm | 98 / 100 | **1.354 mm** |
| Conditional flow matching | 98 / 100 | **0.115 mm** | 98 / 100 | 1.441 mm |

[Add sensor bias](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy&ac=Affine&bc=Flow&offset=6.85&tau=25&bias=0.75) to see the error ranking reverse. [Inspect the shared failure](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy&offset=2.05&tau=25). All three policies miss the 5 N trigger at +2.05 mm. The plug reaches depth with a lateral error just above 2 mm.

[Training and evaluation protocol](docs/feedback.md) · [Teacher demonstrations](web/public/lab/feedback/train.csv) · [Nominal trials](web/public/lab/feedback/test.csv) · [Biased trials](web/public/lab/feedback/bias.csv) · [Weights](web/public/lab/feedback/weights.json)

## Tilt and friction atlas

**[See the ranking reverse at −4°](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress)** with a +6.85 mm offset, friction 0.50 and a 25 ms contact time constant. Fixed holds the plug while Flow exceeds the lateral tolerance by 0.089 mm. Select **Zero tilt**. Now Flow holds and Fixed stalls at the rim.

[![Three maps of final holding outcomes by tilt and offset. Across friction and contact settings Flow leads at zero tilt, while Fixed leads for each tested nonzero tilt.](docs/fr3-stress.svg)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress)

A hold requires uninterrupted seating for the final 0.20 s. The 6,390 trials use frozen policies and 2,130 matched settings per controller. Each policy sees the same grid of 71 offsets, five tilts, three friction coefficients and two time constants.

| Policy | Held at 0° | Held across all tilts | P95 peak load | Mean normal impulse |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 336 / 426 | **1,604 / 2,130** | 159.92 N | 50.68 N·s |
| Affine | 370 / 426 | 1,368 / 2,130 | 158.39 N | 48.47 N·s |
| Flow | **389 / 426** | 1,406 / 2,130 | 158.40 N | 46.23 N·s |

[Inspect a late seat](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&offset=-5.65&tilt=0&tau=15&mu=0.15&frame=1930). Fixed meets both limits from 3.86 s, leaving only 0.14 s before the trial ends. Switch the map between hold outcome, peak load and normal impulse to find other disagreements.

[Protocol and three CSV files](docs/stress.md) · [3D screenshot](docs/fr3-stress.png) · [Sweep code](web/run-fr3-stress.js)

### Does training randomness change the result?

[Replay the same contact with two training seeds](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&offset=3.25&tilt=2&mu=1&tau=15). The networks observe the same 2.207 mm centroid and 26.86 N load. Their corrections differ by 0.298 mm. One holds and the other misses the lateral tolerance.

We trained Flow five times on the same 183 corrections. Across 2,130 matched physical settings, **1,359 held with every seed**, 723 failed to hold with any seed and 48 changed outcome. Individual fits held in 1,363 to 1,406 settings. [Training variability protocol](docs/stress.md#repeat-the-training)

## G1 ankle support on uneven ground

**[Can the foot find support?](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/)** In the opening pair the sensor returns the same 28 heights. Placement A supports **3 of 48** drops. B supports **48 of 48**. Pause at first contact, switch to the contact plane or select another load. The replay uses a simulated left ankle and virtual load. It measures local support, with no walking policy.

[![A slides off the stone and B holds. The same load acts on both ankles. Recorded browser replay at one tenth speed.](docs/display/g1-fall-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?d=29&ms=510)

- [Change the sensor spacing](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?pitch=10#scan). With 40 mm between samples, the predictor gives both placements 24.7%. At 10 mm, 36 of 325 readings differ. The corresponding model gives A 6.0% and B 95.4%. The simulated drops stay fixed.
- [Move the sensor by 20 mm on both axes](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?dx=20&dy=20&pitch=10#alignment). The browser reruns the network on the shifted scans. B's estimate drops to 49.0%.
- [Choose how often the scan is off](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?center=0&outer=100&seed=37&region=terrains#mix). At 2 ms and a 20 mm maximum-axis error, 40 mm spacing has the lowest Brier score when every placement counts equally. With equal weight for each terrain, 20 mm wins across all three training seeds. Select a dot to find out which loads change the ranking.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/g1-foothold-dark.svg">
  <img alt="The two placements have matching 40 mm scans and support counts of 3 and 48. The best spacing changes with scan offset and terrain weighting." src="docs/g1-foothold-light.svg">
</picture>

**[Check one placement in your browser](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?a=1585&b=1585&mode=step&k=3&d=1&ms=600&metric=support&view=contact#audit)**. Chrome and WebKit each replayed all 993,792 drops and matched every native support decision and failure flag. The final contact points can differ. Changing the integration and feedback step from 2 ms to 1 ms changed **11,945 of 496,896** support decisions. [Inspect an impact where both runs failed](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?a=1740&b=1740&d=17&k=2&mode=step&metric=normal&ms=592).

[3D controls](docs/display/g1-drops-en.webp) · [Offset heatmaps](docs/display/g1-offset-en.webp) · [Weighting diagram](docs/display/g1-mixture-en.webp) · [Contact audit](docs/display/g1-audit-en.webp) · [Figure export](docs/display/g1-scan-figure-en.webp) · [Data and methods](docs/g1-foothold.md)

## G1 timing lab

**[What changes in the last 2 ms?](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/)** The same ankle lands on two offset slabs. Both runs use a 0.25 ms physics step. A updates torque every 2 ms, B every 0.25 ms. At [598 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?value=598), both pass. At [600 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?value=600), A has one contact point and B has five. Only B can form a support triangle.

[![Two G1 ankle rigs over the same slabs. The inset shows each contact. The strips below show 20 and 21 passes in the last 40 ms.](docs/display/g1-clocks-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/)

Across **124,224 matched drops**, A leads by 50 at 598 ms. B leads by 84 at 600 ms. That final margin hides 828 pairs where only A passed and 912 where only B passed. [Pick a different observation time](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/#effect), require [at least 11 of 21 checks](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?rule=votes&value=11#grid) or [all 21](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?rule=votes&value=21#grid).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/g1-clocks-dark.svg">
  <img alt="The lead reverses between 598 and 600 ms. The settings disagree on 1,740 final checks, 301 majority votes and 4,554 all-pass requirements." src="docs/g1-clocks-light.svg">
</picture>

**[Does each terrain deserve the same weight?](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/#weights)** At 600 ms, B leads by 0.0676 percentage points when each placement counts equally. Give each terrain the same weight and A leads by 0.1017 points. The slope has just four placements. [Leave out draw 45 at every placement](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?omitDraw=45#weights) and B leads again. Replay an omitted pair on the [18° slope](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?site=2584&d=45&omitDraw=45#stage) or [inspect the calculation](docs/g1-clocks.md#what-happens-if-every-terrain-has-the-same-influence).

[![Seven terrain differences and 48 buttons. The diamond marks the only omission to reverse the equal-terrain ranking at 600 ms.](docs/display/g1-weights-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?omitDraw=45#weights)

**[Inspect the one final verdict that differed between native MuJoCo and Node](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?auditMs=515.5#exception)** across all 869,568 runs. Switch to **Your browser** to replay that drop locally. [Change one rounding step](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?probeMs=34&neighbour=-1#precision) in two recorded browser runs. These extra tests revisit one selected case. The rig represents an isolated ankle under a virtual load.

[Timing matrix](docs/display/g1-timing-en.webp) · [Runtime comparison](docs/display/g1-exception-en.webp) · [Rounding test](docs/display/g1-precision-en.webp) · [48 loads](docs/display/g1-loads-en.webp) · [Opening row in the data library](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&a=6&site=1879&draw=13#viewer) · [Protocol and reproduction](docs/g1-clocks.md)

## G1 balance under a timed push

**Does 50 ms change the outcome?** In [two synchronized walks](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/), a 240 N push to the left lasts 100 ms. With the load on the right foot, G1 falls after 862 ms. Start the same push 50 ms later and the left foot carries the load. G1 stays upright but ends 2.29 m to the left of its starting line.

[![A browser simulation at quarter speed. A falls and B stays up.](docs/display/g1-loop.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?a=0&b=50&angle=90&j=24&width=100)

- [Move the push through the stride](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/#phase-map). Select a timing in either row. The two load curves, overhead paths and 3D views share a playhead. Of 1,818 upright walks that returned to the requested speed range after a 100 ms push, 898 finished over a metre from the unperturbed endpoint.
- [Double the duration and halve the force](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?mode=duration&a=600&ms=772). Across 2,048 matched pairs this prevented 61 falls and introduced 36. The link opens a case where the longer push causes the fall.
- [Inspect the force estimate](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?window=push&ms=40&rate=0.1#signals). The observer uses motion, the model and motor torques. The test supplies the push interval in advance. [See how the estimate was calculated](docs/g1-balance.md#external-force-estimate).

| [Support and path](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/#phase-map) | [Feedback replay](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/) |
| --- | --- |
| [![Foot loads and three measured pelvis paths over eight seconds](docs/display/g1-phase-en.webp)](docs/display/g1-phase-en.webp) | [![Recorded torque replay falls at 4.398 s while feedback preserves the walk](docs/display/g1-feedback-figure-en.webp)](docs/display/g1-feedback-figure-en.webp) |

**Why does a recorded walk fall?** [Replay four recordings](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/) from the same no-push start. In a separate 129-walk test, replaying torque commands in native MuJoCo produced 129 falls. Recomputing torques from target angles and joint feedback recovered all 129 original fall decisions, including 10 falls. Positions still differed. The live push map and saved recordings both use a 12-joint lower-body model with a rigid upper body.

[4,096 pushes](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/) · [Full screen capture](docs/display/g1-balance-en.webp) · [Force detail](docs/display/g1-push-en.webp) · [Four physics steps](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/#repeat) · [Data and reproduction](docs/g1-balance.md)

## Enter the 780-pose challenge

1. [Start with the worked example](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/). The 24-pose preview passes all 24 with hip gain 39. The full run exposes **26 failures**. After all 780, save **Results CSV** and **Run JSON** locally.
2. Enter a public display name and your GitHub handle. Use **Download entry**, then **Load JSON** to check the file again. Submit only [`web/landing-grid-entries/<lowercase-handle>.json`](web/landing-grid-entries/README.md) in a pull request. Names can include Korean or Japanese.
3. The pull request gets provisional results. After merge, the [public board](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/#leaderboard) ranks more passes first, then shorter P90 time among passes. Identical scores share a rank. No passes means no rank. The [one-pose track](#go2-landing-challenge) has its own entries.

[![780-cell comparison. Two cells go only to the hip-gain example, but the baseline is quicker on 452 shared passes](docs/landing-grid/go2-map-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/#map)

**Two more passes, at what cost?** The example recovers in 754 poses and Reference PD in 752. On the 752 shared successes, Reference PD is faster in **452**, the example in **36**, with **264** ties. Recounting saved trajectories at 0.95 mm gives Reference PD 754 passes. Repeating the simulation with that margin gives **753**. [Inspect the differing case](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?cutoff=0.95#margin) · [14,040 native trials](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/native.csv)

### When a new cutoff changes the motion

[Open the two 3D views at 1,750 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/). At 40 cm and −31°, the 1 mm model never records a gap below 0.988347 mm. Applying a 0.95 mm cutoff to its saved contacts gives a pass. Integrating with that smaller margin allows the rear thigh to reach **0.949766 mm**, which fails. Step back 8 ms to see the paths separate.

[![A 40 ms window shows the measured gaps diverging after the first contact. The rerun falls 0.234 µm inside the selected margin.](docs/landing-grid/go2-margins-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/)

[Try the opposite roll at 0.99 mm](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?roll=31&margin=0.99&ms=1744&view=detail&shapes=1) · [Read the two cases and reproduce the checks](docs/go2-grid.md#where-the-paths-separate)

## Go2 landing map

[![Two articulated Go2 models at 1.800 s. Four feet are down on the left while the robot on the right has rolled over.](docs/display/go2-pair.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?height=48&roll=31&frame=900)

**Does the winning controller stay ahead?** At [40 cm and 8°](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?height=40&roll=8&frame=83), Damped PD stabilizes 20 ms earlier. At [40 cm and 28°](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?height=40&roll=28&frame=221), Reference PD leads by 38 ms. At [48 cm and 31°](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?height=48&roll=31&frame=803), only Reference PD recovers. Both stiffness and damping gains change between controllers.

[Open the 780-cell map](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/#map) · [Download 1,560 run summaries](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/recovery.csv) · [See the protocol and full replay](docs/go2-recovery.md)

Choose any cell to recompute both landings. Select a foot contact band to seek both views, inspect the physics shapes or download all 3,002 samples from the pair. The [public challenge](#go2-landing-challenge) retains its fixed release pose.

## Research data

**[Browse 10 studies](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=shapes)** · [Sources, units and splits](docs/study-catalog.md) · [Machine-readable catalog](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/catalog.json) · [30 verified examples](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/examples.json)

The FR3, G1 and Go2 archives contain **71 CSV tables with 547,951 rows**. From 424,425 of them you can open the trial or a representative member of a group in 3D. Counts include training inputs, repeated conditions and summaries. Keep matched trials together when forming a new split.

[![Choose a robotics study and open the source row behind one of three recorded peak loads](docs/study-catalog/overview-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=shapes)

| Start from a question | Try it in the browser |
| --- | --- |
| [When do the training sets overlap?](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=probe&join=xy&pair=4609#overlap) | Pair by XY, then add clearance and contact time. Of 5,156 shared positions, 17 have different split labels. Those 17 differ in physical settings. Download the matched pairs. |
| [How often did the ankle support the load?](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=clocks&file=switches.csv&row=1796#record) | Choose **Recalculate this row**. A passes 17 of 21 checks and B passes 14. Select a time to open both drops. |
| [Where did the force peak go?](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=shapes&file=data%2Fsampling.csv&row=11#record) | Trace FR3 row 11 to the original correction, then open 3D at 3.99825 s. |
| [Why did the landing verdict change?](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=landing&file=margins%2Fnative.csv&row=1190#record) | Inspect Go2 row 1,190 at 40 cm and −31°. Reopen the 0.95 mm rerun at 1,750 ms. |

[![G1 support checks at 21 times from one pair of drops, recalculated from the native records](docs/study-catalog/checks-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=clocks&file=switches.csv&row=1796#record)

Use **Row reference** to save the unrounded fields, source and replay links, and both SHA-256 hashes. The [offline check](docs/study-catalog.md#verify-a-download-or-a-citation) reproduces each reference. A separate command reconstructs all **99,394** rows of the seven G1 ankle tables from the underlying data.

| Study | Simulation rows | Fitted models | Files |
| --- | ---: | ---: | --- |
| [FR3 unseen sockets](docs/fr3-shapes.md) | 5,184 evaluations + 432 references + 6,144 demonstrations | 36 | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/data/fr3-shapes.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/data/SHA256SUMS) |
| [Go2 landing grid](docs/go2-grid.md) | 2,340 baseline rows + 14,040 native sensitivity runs | Three fixed profiles | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/study/go2-grid.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/study/SHA256SUMS) |
| [Insertion, tilt and bias](docs/fr3-data.md) | 16,605 | 5 weight files | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/fr3-research.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/SHA256SUMS) |
| [Six-axis contact probe](docs/fr3-probe.md) | 69,360 | 13 | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/data/fr3-probe.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/data/SHA256SUMS) |
| [Joint and wrist sensing](docs/fr3-transfer.md) | 51,200 | 18 | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/fr3-transfer.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/SHA256SUMS) |
| [FR3 wrist signal](docs/fr3-wrist.md) | 145,408 | 12 + linear example | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/SHA256SUMS) |
| [FR3 inference budget](docs/fr3-step.md) | 50,176 browser + 50,176 native | 12 | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/data/fr3-step.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/data/SHA256SUMS) |
| [G1 ankle support](docs/g1-foothold.md) | 993,792 drops | 16 | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/g1-foothold.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/data/SHA256SUMS) |
| [G1 timing lab](docs/g1-clocks.md) | 869,568 drops, including 248,448 from the ankle study | Fixed feedback | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/data/g1-clocks.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/data/SHA256SUMS) |
| [G1 balance and feedback](docs/g1-balance.md) | 20,484 | [Fixed policy](web/public/robots/g1/policy.f32) | [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/g1-balance.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/SHA256SUMS) |

The original eight archives from [Report 01](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/) contain 63 CSV tables with 514,195 rows, including sensor records used for training. That edition links 396,813 rows to the corresponding 3D settings. Counts in the table above describe simulation runs. A [G1 site row](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold&file=support.csv&site=489#viewer) summarizes 48 drops and opens one representative load. The archive includes all individual outcomes. Native-only simulations, training rows and individual fits without a matching player remain available as data.

**[Compare all eight controllers at one socket position](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=transfer&file=dt-250us.csv&metric=marginMm&clearanceMm=0.375&timeMs=23&dxMm=-2.75&dyMm=-1.75#viewer)**. Select a row number to hold the physical settings fixed. Switch between the original order and a ranking by any measurement. [Try the same interaction with 16 walking phases](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=balance&file=sweep.csv&metric=drift&durationMs=100&directionDeg=90&impulseNs=24#viewer).

[Controller comparison screenshot](docs/display/library-matched-en.webp) · [Walking trial filters](docs/display/library-balance-en.webp)

We [replayed all 120,560 runs](docs/fr3-replay.json) in the two sensing studies with traces enabled. The six audited metrics and both seating decisions matched the saved summaries. [Repeat the probe check](docs/fr3-probe.md#reproduction) or [the joint sensing check](docs/fr3-transfer.md#reproduce).

**[Inspect the 512 mixed-training holds](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=transfer&file=dt-250us.csv&metric=marginMm&controller=FusionMix&result=Held#viewer)**. Choose a fit-margin range, download the matching rows or open one in 3D. The browser checks a selected CSV against the published digest before drawing the distribution. Use **Check a downloaded file** to verify a ZIP or data file locally.

[![Which training and validation positions do the two FR3 studies share?](docs/study-catalog/split-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=probe&join=xy&pair=4609#overlap)

[![Filtered rows and a fit-margin histogram for the mixed controller. Each row links to the original simulated trial.](docs/display/library-subset-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=transfer&file=dt-250us.csv&metric=marginMm&controller=FusionMix&result=Held#viewer)

To compare the public archives with a checkout of the deployed revision, run [the verification script](scripts/verify_lab_downloads.py). It checks ZIP and file hashes, model binaries, CSV headers and row counts, data cards and licenses without extracting the files.

```sh
python3 scripts/verify_lab_downloads.py
```

## Run the 3D demos

**[Step through the FR3 contact at 3.99825 s](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay)** · [Compare the peaks of 648 motions](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?every=2000&metric=spread&rank=1#p10) · [Recalculate the measurement](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e7)
**[Run a 45-minute Go2 class](https://mosslandopendevs.github.io/physical-sim-lab/classroom/)** · [Load the 780-pose comparison](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=2&rollDeg=31&ms=1742#grid) · [See how the ranking changes](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=byTime#scores)

[English](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=en) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja) · [Research reports](https://mosslandopendevs.github.io/physical-sim-lab/reports/) · [Display settings and link options](docs/display.md)

The first visit follows the browser language when it is English, Korean or Japanese and opens in dark mode. Use the language menu and sun or moon button on any of the 41 interactive pages. Switch mid-replay without losing the selected time or conditions. The browser remembers your choices when storage is available. The eight external viewer links use their own interface.

| [Light · 한국어](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&theme=light) | [Dark · 日本語](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja&theme=dark&frame=1642) |
| --- | --- |
| [![Korean experiment catalog in light mode](docs/display/catalog-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&theme=light) | [![Japanese FR3 microscope in dark mode with both contact forces at 3.284 s](docs/display/microscope-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja&theme=dark&frame=1642) |

[English catalog screenshot](docs/experiment-catalog.png) · [Korean phone layout](docs/display/explore-ko.webp) · [Japanese phone layout](docs/display/phone-ja.webp)

**[Go2 contact margin](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/)** · **[FR3 unseen sockets](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/)** · **[FR3 at 3.99825 s](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay)** · **[G1 support by instant](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=clocks&file=switches.csv&row=1796#record)** · [Data library](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/) · [Check for overlapping positions](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=en&set=probe&join=xy&pair=4609#overlap)

### Pick a frame and open it in 3D

Drag the graph in any of the five previews. Each stop pairs an actual screen capture with two readings. **Open in 3D** takes you to that experiment at the selected time. The previews use 213 sampled frames in total. The 3D pages compute the motion or daylight model again.

| Start here | What to compare |
| --- | --- |
| [FR3 at first contact](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=insert&sample=932) | Both tips are 0.10 mm inside at 1.864 s. Where do their depths diverge? |
| [G1 at the first fall](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=balance) | Pelvis height is 0.498 m versus 0.767 m at 862 ms after the push starts. |
| [Ankle above the stone](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=ankle) | At 510 ms the two feet have moved 143.8 and 0.3 mm from first contact. |
| [Wrist reading at 2.110 s](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=wrist&sample=1055) | Only B receives the new reading. Follow the two insertion depths. |
| [Sunlight at noon](https://mosslandopendevs.github.io/physical-sim-lab/explore/?feature=sun) | The two overhangs leave 2.05 and 0.00 m² of floor in direct sun. |

### Build a reading list

[Contact and sensing](https://mosslandopendevs.github.io/physical-sim-lab/explore/?list=microscope,probe,transfer,fr3-step,fr3-wrist#catalog) · [Gait and support](https://mosslandopendevs.github.io/physical-sim-lab/explore/?list=g1-foothold,g1-clocks,g1-balance,g1-feedback,g1-low-grip-recovery#catalog) · [Handling objects](https://mosslandopendevs.github.io/physical-sim-lab/explore/?list=rack-cable-cutaway,cable-retry-compare,parcel-dock,barista-compare#catalog) · [Building models](https://mosslandopendevs.github.io/physical-sim-lab/explore/?list=building-self-shadow,overhang-daylight,hvac-smoke-control,vestibule-door#catalog)

Use the bookmark on each experiment. **Saved** keeps your order in this browser and has **Copy saved list link**, which shares just the experiment IDs. A shared list opens separately and leaves each reader’s bookmarks intact. [Saved list screenshot](docs/display/explore-list-ko.webp) · [Challenge briefs](docs/display/explore-challenges-ja.webp) · [How the previews were recorded](docs/display.md#catalog-previews)

### Browser links

Browse by [robotics](https://mosslandopendevs.github.io/physical-sim-lab/explore/?domain=Robotics#catalog), [industry](https://mosslandopendevs.github.io/physical-sim-lab/explore/?domain=Industry#catalog), [buildings](https://mosslandopendevs.github.io/physical-sim-lab/explore/?domain=Buildings#catalog) or [fundamentals](https://mosslandopendevs.github.io/physical-sim-lab/explore/?domain=Fundamentals#catalog). Filter by dynamics, kinematics, analytical models or rules. Start with [one Go2 drop](#go2-landing-challenge), then [test the same gains across 780 poses](#enter-the-780-pose-challenge).

| Browser demo | What to watch | Source | Browser model or results |
| --- | --- | --- | --- |
| [Robot charging](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/) | [Wh](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch) | [JavaScript](web/public/robots/charge/) | [Meter](web/public/robots/charge/meter.js) |
| [Parcel relay](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/) | [PX-17](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late) | [JavaScript](web/public/robots/relay/) | [Replay](web/public/robots/relay/model.js) |
| [SO-101](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html) | [01](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html?trial=1) · [02](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html?trial=2) · [03](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html?trial=3) · [04](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html?trial=4) | [Z0217](https://huggingface.co/datasets/Z0217/so101-pick-cube-dataset/tree/b9561855e37f51239ef81539744063e2039aacea) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [grasp-model.mjs](web/public/motion/grasp-model.mjs) |
| [Motion Transfer](https://mosslandopendevs.github.io/physical-sim-lab/motion/?clip=contact) | [3D](https://mosslandopendevs.github.io/physical-sim-lab/motion/?clip=contact) · [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) | [Docktor No](https://commons.wikimedia.org/wiki/File:Weng_Chun_Throw_Combination.webm) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [kinetics.mjs](web/public/motion/kinetics.mjs) |
| [G1 timing lab](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/) | Hold the physics step fixed. [Choose a sample](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/#sample), [compare all seven settings](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/#grid) or [inspect the rounding test](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/#precision). | [Experiment](scripts/run_g1_clocks.py) | [869,568 drops](docs/g1-clocks.md) |
| [G1 ankle support](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/) | [Shift a terrain scan](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?pitch=10&dx=20&dy=20#alignment), [weight the errors](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?center=0&outer=0#mix) or replay a load at two time steps. | [Experiment](scripts/run_g1_foothold.py) | [993,792 drops](docs/g1-foothold.md) |
| [FR3 unseen sockets](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/) | [Compare both contact peaks in 3D](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay). Select a recording start, align both views to A or B and step through the first contact or retry. [Try a 50 ms freeze](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?freeze=50#inputs). [Change the recording clock](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling). |
| [FR3 wrist signal](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/) | [Restore one reading](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1), change the duration or [score your predictor](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/#practice). | [Trainer](scripts/train_fr3_wrist.py) | [145,408 trials](docs/fr3-wrist.md) |
| [FR3 inference budget](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/) | Compare one and sixteen flow steps, direct regression and MeanFlow. Inspect a 50 ms wrist signal freeze. | [Trainer](scripts/train_fr3_step.py) | [50,176 paired replays](docs/fr3-step.md) |
| [G1 balance map](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/) | Push the walking robot at two points in a stride. Compare support, falls, force estimates and time steps. | [Experiment](web/public/robots/balance/experiment.js) | [4,096 pushes](docs/g1-balance.md) |
| [G1 feedback replay](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/) | Follow the first millimeter of drift in a recorded walk. Compare feedback and torque replay. | [Native replays](scripts/build_g1_replay.py) | [Joint traces](docs/g1-balance.md#which-feedback-is-needed-to-reproduce-a-walk) |
| [FR3 joint sensing](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/) | Switch between joint and wrist signals. Inspect a hidden offset at four physics steps. | [Trainer](scripts/train_fr3_transfer.py) | [Protocol, paired counts and checks](docs/fr3-transfer.md) |
| [FR3 contact probe](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/) | Compare seven controllers with two-axis offsets, six sensor channels and submillimetre clearances. | [Contact model](web/public/lab/probe/physics.js) | [Data and protocol](docs/fr3-probe.md) |
| [FR3 insertion microscope](https://mosslandopendevs.github.io/physical-sim-lab/lab/) · [Opposite offsets](https://mosslandopendevs.github.io/physical-sim-lab/lab/?pair=3.2) | Compare 303 conditions per controller. Match the offset magnitude and vary its sign. | [Model](web/public/robots/socket/model.js) | [Protocol and data](docs/insertion.md) |
| [FR3 contact policy test](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy) | Evaluate a fixed shift, affine regression and conditional flow matching on unseen offsets. | [Policy](web/public/lab/feedback/policy.js) | [Training and results](docs/feedback.md) |
| [FR3 tilt and friction atlas](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress) | Change wrist tilt and friction. Inspect final hold, peak load and normal impulse. | [Sweep](web/run-fr3-stress.js) | [Protocol](docs/stress.md) |
| [Single-cube drop](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/drop-test.xml) | A cube falls, contacts the floor and settles. | [USD](scenes/drop-test.usda) | [MJCF](scenes/drop-test.xml) |
| [Two-cube stack](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/stack-test.xml) | The orange cube hits the floor first. The blue cube lands on it. | [USD](scenes/stack-test.usda) | [MJCF](scenes/stack-test.xml) |
| [Incline friction](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/ramp-test.xml) | The orange cube slides downhill. The blue cube holds near its release point. | [USD](scenes/ramp-test.usda) | [MJCF](scenes/ramp-test.xml) |
| [Robot tray push](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/robot-tray.xml) | A two-axis gantry lowers its tool and pushes a sliding tray into a dock. | [USD](scenes/robot-tray.usda) | [MJCF](scenes/robot-tray.xml) |
| [Data-center rack cable](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/rack-cable.xml) | A robot inserts a pre-aligned plug while the tethered cable bends. | [USD](scenes/rack-cable.usda) | [MJCF](scenes/rack-cable.xml) |
| [Rack cable comparison](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/rack-cable-cases/interactive.xml) | Change the socket offset and cable slack, then compare seating and stalls. | [USD](scenes/rack-cable.usda) | [Preset results](#compare-alignment-and-slack) |
| [Rack cable 3D comparison](https://mosslandopendevs.github.io/physical-sim-lab/cable/) | Compare two heatmap settings in sync and inspect either first contact in a cutaway. | [USD](scenes/rack-cable.usda) | [Sweep results](#measured-alignment-and-slack-sweep) |
| [Rack cable automatic retry](https://mosslandopendevs.github.io/physical-sim-lab/retry/) | Run the same offset and slack with straight insertion and contact-triggered retry. | [USD](scenes/rack-cable.usda) | [Results](#automatic-cable-retry) |
| [Parcel loading and unloading](https://mosslandopendevs.github.io/physical-sim-lab/parcel/) | Compare a fixed retry pose and rechecking the box position after a slip. | [Model](web/public/parcel/model.js) | [Results](#parcel-loading-and-unloading) |
| [Hotel housekeeping](https://mosslandopendevs.github.io/physical-sim-lab/housekeeping/) | Compare holding a caught sheet with releasing and regrasping it. | [Model](web/public/housekeeping/model.js) | [Results](#hotel-housekeeping) |
| [Robot barista](https://mosslandopendevs.github.io/physical-sim-lab/barista/) | Compare pouring into an offset cup with checking and repositioning it first. | [Model](web/public/barista/model.js) | [Results](#robot-barista) |
| [Humanoid obstacle arena](https://mosslandopendevs.github.io/physical-sim-lab/arena/) | Compare maintaining pace and slowing before hurdles on the same course. | [Model](web/public/arena/model.js) | [Results](#humanoid-obstacle-arena) |
| [Open Robot Bench](https://mosslandopendevs.github.io/physical-sim-lab/robots/) | Run public Go2 and FR3 models with live joint actuation and contacts. | [Controller](web/public/robots/physics.js) | [Benchmark](#open-robot-bench) |
| [Unitree G1 speed tracking](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/) | Compare the same public walking policy at two commanded speeds. | [Controller](web/public/robots/g1/physics.js) | [Methods and results](#g1-speed-tracking) |
| [Unitree G1 walking challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/#leaderboard) | Tune and compare walking controllers on the fixed 1.00 m/s trial. | [Protocol](web/public/robots/g1/challenge.js) | [Entry guide](#g1-walking-challenge) |
| [FR3 obstacle reach](https://mosslandopendevs.github.io/physical-sim-lab/robots/reach/) | Move a column and compare tool poses with joint 3 locked and free. | [Pose solver](web/public/robots/reach/physics.js) | [Methods and results](#fr3-obstacle-reach) |
| [FR3 column insertion](https://mosslandopendevs.github.io/physical-sim-lab/robots/insertion/) | Compare straight insertion and elbow reconfiguration, then replay ranked routes. | [Protocol](web/public/robots/insertion/challenge.js) | [Entry guide](#fr3-column-insertion) |
| [G1 low-grip recovery challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/#leaderboard) | Replay four courses. Step through [a fall 30 ms after exit](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=slick&ms=4250#replay) at 2 ms intervals. | [Controller](web/public/robots/slip/model.js) | [Results](#g1-low-grip-recovery) |
| [Go2 stair ascent](https://mosslandopendevs.github.io/physical-sim-lab/robots/stairs/) | Watch a fixed swing and a lift-first swing approach the same three risers. | [Model](web/public/robots/stairs/model.js) | [Results](#go2-stair-ascent) |
| [Go2 stair dynamics](https://mosslandopendevs.github.io/physical-sim-lab/robots/stairs-dynamics/) | Compare two foothold schedules with joint torques, gravity and contact at three riser heights. | [Model](web/public/robots/stairs-dynamics/model.js) | [Results](#go2-stair-dynamics) |
| [FR3 contact insertion](https://mosslandopendevs.github.io/physical-sim-lab/robots/socket/) | Replay a physical plug and socket with four lateral offsets. | [Model](web/public/robots/socket/model.js) | [Results](#fr3-contact-insertion) |
| [Humanoid cart delivery](https://mosslandopendevs.github.io/physical-sim-lab/robots/cart/) | Compare holding the lane and slowing and centering a loaded cart at a doorway. | [Model](web/public/robots/cart/model.js) | [Results](#humanoid-cart-delivery) |
| [Go2 landing map](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/) | Compare foot contacts and recovery times across 780 matched release poses. | [Protocol](docs/go2-recovery.md) | [1,560 trials](web/public/robots/landing/recovery.csv) |
| [Go2 contact margins](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/) | Rescore a saved motion and rerun the same pose. Inspect the floor gap every 2 ms. | [Solver](web/public/robots/landing-grid/margins/experiment.js) | [14,040 checks](docs/go2-grid.md#where-the-paths-separate) |
| [Go2 landing grid](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/) | Test the same gains at 780 starting poses. Compare foot contacts at 2 ms intervals and see where two scores diverge. | [Evaluator](web/run-landing-grid.js) | [Protocol, evidence and entry guide](docs/go2-grid.md) |
| [Go2 landing challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/) | Tune, submit and compare controllers on a fixed drop-and-recovery task. | [Protocol](web/public/robots/landing/challenge.js) | [Entry guide](#go2-landing-challenge) |
| [Semiconductor wafer transfer](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/wafer-transfer.xml) | A blade carries a wafer and lowers it onto two receiving pads. | [USD](scenes/wafer-transfer.usda) | [MJCF](scenes/wafer-transfer.xml) |
| [Automotive fixture fit](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/fixture-fit.xml) | The aligned green panel seats. The orange panel stops on the locator lips. | [USD](scenes/fixture-fit.usda) | [MJCF](scenes/fixture-fit.xml) |
| [Building self-shadow and cooling](https://mosslandopendevs.github.io/physical-sim-lab/solar/) | Compare window irradiance and cooling with and without building self-shadow. | [Model](web/public/solar/model.js) | [Results](#building-self-shadow-and-cooling) |
| [HVAC and smoke-control replay](https://mosslandopendevs.github.io/physical-sim-lab/fire/) | Compare normal operation and a stuck-open return damper at the 14-second cutaway. | [Model](web/public/fire/model.js) | [Results](#hvac-and-smoke-control-replay) |
| [Vestibule door and airflow](https://mosslandopendevs.github.io/physical-sim-lab/door/) | Open the 3D door and compare airflow and pressure with the closed reference. | [Model](web/public/door/model.js) | [Results](#vestibule-door-and-airflow) |
| [Overhang depth and indoor sunlight](https://mosslandopendevs.github.io/physical-sim-lab/daylight/) | Compare sunlight on the floor, window solar gains, and cooling peaks for two overhang depths. | [Model](web/public/daylight/model.js) | [Results](#overhang-depth-and-indoor-sunlight) |
| [1 Hz oscillator](https://mosslandopendevs.github.io/physical-sim-lab/lab/oscillator.html) | Sample one damped vibration at two timings and compare how much of its peak each one misses. | [Model](experiments/seismic/sampling.js) | [Checks](experiments/seismic/sampling.test.cjs) |

In the MuJoCo Live demos, select **Pause → Reset → Run** to replay from the release positions. Lower **Speed** to inspect motion and contact, and drag or scroll to change the view. The [viewer documentation](https://mujoco.readthedocs.io/en/4.1.0/studio/web_viewers.html) describes supported browsers.

The MuJoCo browser models and their headless checks use the same USD-to-MJCF code. CI regenerates those models and compares them with the committed copies.

```sh
.venv/bin/python scripts/run_drop_test.py --export-mjcf scenes/drop-test.xml
.venv/bin/python scripts/run_drop_test.py --scene scenes/stack-test.usda \
  --export-mjcf scenes/stack-test.xml
.venv/bin/python scripts/run_ramp_test.py --export-mjcf scenes/ramp-test.xml
.venv/bin/python scripts/run_robot_tray.py --export-mjcf scenes/robot-tray.xml
for demo in rack-cable wafer-transfer fixture-fit; do
  .venv/bin/python scripts/run_industrial_demo.py "$demo" --export-mjcf "scenes/$demo.xml"
done
```

```mermaid
flowchart LR
    USD[OpenUSD scene] --> Inspect[Structure check]
    USD --> Adapter[USD-to-runtime adapter]
    Adapter --> Sim[MuJoCo simulation]
    Sim --> Motion[Fall]
    Motion --> Contact[Floor contact]
    Contact --> Rest[Stable rest]
    Inspect --> Pass{Verified}
    Rest --> Pass
```

## Single-cube drop

`scenes/drop-test.usda` defines a Z-up, meter/kilogram scene with Earth gravity, a static floor, and a 0.5 kg cube. The cube starts at a center height of 0.6 m and has 0.2 m sides.

```text
                 Z ↑
                   │   ┌──────────┐  center = 0.600 m
                   │   │ 0.5 kg   │  size   = 0.200 m
                   │   └──────────┘
                   │
    z = 0.000 m ───┼════════════════  floor top
                   │████████████████  static collider
```

| Authored property | Value |
| --- | ---: |
| Up axis | Z |
| Length unit | 1 meter |
| Mass unit | 1 kilogram |
| Gravity | (0, 0, −9.81) m/s² |
| Cube mass | 0.5 kg |
| Cube side | 0.2 m |
| Initial cube center | 0.6 m |

`scripts/check_scene.py` checks the authored units, gravity, collision and rigid-body APIs, and mass. `scripts/run_drop_test.py` steps the model headlessly and checks the fall, floor contact and resting height.

```mermaid
sequenceDiagram
    participant U as USD stage
    participant A as Adapter
    participant M as MuJoCo
    participant V as Validator
    U->>A: gravity, transforms, size, mass
    A->>M: static and dynamic box bodies
    loop At each sampled state
        M->>M: integrate and refresh collision geometry
        M-->>V: synchronized height, velocity, contacts
    end
    V->>V: verify fall + contact + rest
```

## Two-cube stack

Two 0.20 m cubes start at center heights of 0.45 m and 0.95 m. The lower orange cube has a mass of 0.50 kg, and the upper blue cube has a mass of 0.25 kg. The lower cube first collides with the floor, then supports the upper cube.

```mermaid
flowchart LR
    A["0.000 s · both cubes released"] --> B["0.268 s · lower cube meets floor"]
    B --> C["0.365 s · upper cube meets lower cube"]
    C --> D["2.000 s · stable two-cube stack"]
```

At a 1 ms timestep, the lower and upper cube centers settled at **0.099841 m** and **0.299682 m**. Both supporting contacts were continuous over the final **1.635 s** of the run. [Measured run record](results/stack-test.json)

The stack check requires the two contacts to occur in order, excludes upper-cube contact with the floor, and requires at least 0.2 s of continuous support at the end. It checks that both final heights are within 2 mm of their geometric resting heights and that linear and angular speeds are below 0.01 m/s and 0.01 rad/s.

## Incline friction

Two 0.50 kg cubes start side by side on a 20° ramp. Their bound OpenUSD physics materials specify coefficients of 0.18 and 0.55. Each material has equal static and dynamic friction, which the adapter transfers to the associated MuJoCo cube–ramp contact pair.

The ideal Coulomb model gives a slide threshold of `tan(20°) ≈ 0.364` for a body released from rest. On the low-friction lane, it predicts acceleration `g(sin θ − μ cos θ)` and about 1.908 m of travel after 1.5 s.

| Cube | Friction coefficient | Ideal downhill travel | Measured downhill travel |
| --- | ---: | ---: | ---: |
| Orange | 0.18 | 1.9079 m | 1.9091 m |
| Blue | 0.55 | 0 m | 1.38 mm |

The check allows a 50 mm difference from the ideal low-friction travel and at most 10 mm of downhill drift for the high-friction cube. It also checks that each body's center stays within 2 mm of its release plane measured normal to the ramp and allows up to 20 ms between sampled ramp contacts. The longest observed gap was 7 ms on the low-friction lane. The catch floor receives the sliding cube after it leaves the ramp in the running browser demo. [Measured run record](results/ramp-test.json)

## Robot tray push

A two-axis Cartesian gantry advances in X and lowers its tool in Z. The yellow tool makes contact with the orange tray, which slides on a spring-return joint. The OpenUSD scene defines the joint axes, limits, drive settings, body masses and which shapes participate in collisions.

```mermaid
flowchart LR
    A["Tool lowers and advances"] --> B["First contact at 0.386 s"]
    B --> C["Tray moves along its guide"]
    C --> D["264 mm of travel at 2.5 s"]
```

The tray moved **264.4 mm**, with a final speed of **1.84 mm/s**. In a control run with the traverse target held at its starting position, tray travel was **0 mm**. The check requires pusher–tray contact, at least 230 mm of final tray travel, final tray speed below 10 mm/s, and agreement with the commanded robot positions within the specified tolerances. The browser controls `traverse-offset` and `lift-offset` adjust the corresponding target positions in meters relative to the authored targets. [Measured run record](results/robot-tray.json)

## Industrial scenarios

| Area | Implemented bench experiment | Next validation step |
| --- | --- | --- |
| AI data centers | Insert a tethered connector in a rack mock-up and map how alignment and slack affect seating. | Compare contact force and minimum bend radius against a measured cable. |
| Semiconductor fabs | Transfer a wafer from a support blade to a receiving station. | Add cassette-slot clearance, measured wafer geometry, and repeatability across approach speeds. |
| Automotive assembly | Lower an aligned and an offset two-pin panel into identical fixtures. | Sweep pin clearance, lateral and angular offsets, and compliance under a monitored press load. |

### Rack cable insertion

A linear robot advances a pre-aligned connector into a rectangular test socket. The cable has a fixed base and a tip attached to the plug. Its authored OpenUSD centerline becomes 11 capsules connected by damped ball joints. This segmented model captures bending and sag in the bench scene. Cable length is fixed per segment, and cable–bench collision is enabled.

The plug touched the backstop at **1.277 s** and ended at **135.01 mm** insertion depth. The cable midpoint moved **304.1 mm** relative to the parked control, which reported zero insertion. Acceptance checks also bound the cable attachment gap and the final robot speed. The task starts with the connector already held and aligned. [Run record](results/rack-cable.json)

#### Compare alignment and slack

**[Open the adjustable cable demo](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/rack-cable-cases/interactive.xml).** The robot starts parked. In the top-right panel, select **Inspector → Controls**, then drag the sliders. The displayed values are in millimeters.

| Slider | Physical meaning | Range | Values to try |
| --- | --- | ---: | --- |
| `alignment-offset-mm` | Shifts the socket sideways relative to the robot's fixed insertion axis. | −45 to +45 | 0 or about 30 |
| `slack-change-mm` | Moves the tether anchor along the line toward the fully seated cable end. Negative values consume slack. | −145 to +85 | 0 or about −130 |
| `insert-mm` | Commands robot travel from the parked position. | 0 to 455 | 0 to park or 455 to insert |

1. Select **Pause → Reset** on the left. Reset returns the three controls to zero.
2. Set alignment and slack with insertion at 0, then select **Run** and let the setup settle for about one simulated second.
3. Drag `insert-mm` to the right edge and watch the next four simulated seconds. Use the replay links below to load the exact measured presets.

![Three MuJoCo captures at four seconds. The nominal plug seats, the offset plug stops at the socket mouth, and the short-slack cable is taut before full insertion.](docs/rack-cable-comparison.png)

| Browser preset | Offset | Slack at full seat | Final insertion | Outcome |
| --- | ---: | ---: | ---: | --- |
| [Nominal](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/rack-cable-cases/nominal.xml) | 0 mm | +79.4 mm | 135.01 mm | Seated against the backstop |
| [Misaligned](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/rack-cable-cases/misaligned.xml) | 30 mm | +79.4 mm | 0.10 mm | Blocked at the mouth |
| [Short slack](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/rack-cable-cases/short-slack.xml) | 0 mm | −50.1 mm | 81.08 mm | Cable taut before the backstop |
| [Combined](https://live.mujoco.org/?model=github:MosslandOpenDevs/physical-sim-lab/main/scenes/rack-cable-cases/combined.xml) | 30 mm | −50.6 mm | 0.10 mm | Blocked at the mouth first |

Slack at full seat is the fixed cable centerline length minus the straight-line distance from the tether to the connector tail at the backstop. A negative value is a length deficit. The plug has 18 mm of nominal side clearance in this fixture. Success requires contact with the backstop, a final depth within 4 mm of 135 mm and a settled carriage. The verifier checks all four presets and repeats them using the interactive controls. [Comparison data](results/rack-cable-comparison.json)

```sh
.venv/bin/python scripts/run_cable_comparison.py \
  --export-dir scenes/rack-cable-cases --output results/rack-cable-comparison.json
.venv/bin/python -m pip install matplotlib==3.10.9
.venv/bin/python scripts/capture_cable_comparison.py
```

##### Measured alignment and slack sweep

**[Open the clickable heatmap and 3D comparison](https://mosslandopendevs.github.io/physical-sim-lab/cable/).**

1. Select **Set case A** or **Set case B**, then choose a cell in **Outcome** or **Depth**. The next cell fills the other case. Use the arrow keys and Enter to choose a cell by keyboard.
2. The two 3D views run on a shared clock. Use **Replay** or **Pause** to control both. Orbit and zoom are linked in the normal view.
3. Select **First contact** under either case to pause both views at that case's first plug–socket contact. The cutaway clips the near side of the socket for visibility and marks the contact points from MuJoCo in yellow. A case that reaches the end without plug–socket contact shows that status in its card.

The default comparison pairs +15 mm and +20 mm alignment offsets at the same slack. The +15 mm plug first touches the backstop 1.231 s after insertion starts and seats at 135.0 mm. The +20 mm plug first touches the near wall at 0.432 s and ends at 12.0 mm. The shared clock includes the 0.8 s setup.

[![Side-by-side comparison paused at the first wall contact for case B. The right cutaway shows yellow contact markers on the plug and socket.](docs/rack-cable-cutaway.png)](https://mosslandopendevs.github.io/physical-sim-lab/cable/)

The sweep ran the browser model on a grid of **437 slider combinations** on macOS (arm64) with Python 3.11.14, `usd-core` 26.8 and MuJoCo 4.1.0. Alignment commands ranged from −45 to +45 mm in 5 mm increments, and slack-change commands ranged from −140 to +80 mm in 10 mm increments. Each fresh run settled for 0.8 simulated seconds before a 455 mm insertion command. Final depth and outcome were measured four simulated seconds later at a 1 ms timestep.

[![Two heatmaps show the outcome and final insertion depth. Open the interactive version to select and run a setting.](docs/rack-cable-sweep.png)](https://mosslandopendevs.github.io/physical-sim-lab/cable/)

Of the sampled settings, **105 seated**, **230 stopped at the socket mouth**, **42 became taut before the backstop**, and **60 fell outside the three preset criteria**. At the default slack setting, the ±15 mm offsets seated at 135.0 mm, the ±20 mm offsets reached 12.0 mm, and the ±25 mm offsets stopped at the mouth. With zero offset, a −60 mm slack change still seated, −80 mm reached 126.6 mm without backstop contact, and −90 mm became taut at 118.7 mm. These are sampled settings for this fixture.

The vertical axis is the `slack-change-mm` slider command. The CSV reports both that command and the slack calculated from the final anchor position to the fully seated plug position. Each cell is one simulated setting. The fixture geometry and cable properties are the same as in the adjustable demo above. [Download the measurements](results/rack-cable-sweep.csv)

```sh
.venv/bin/python -m pip install matplotlib==3.10.9
.venv/bin/python scripts/sweep_cable_comparison.py --plot docs/rack-cable-sweep.png
```

To preview the clickable heatmap locally, install its locked browser dependencies, build the static site and open [localhost:8000/cable/](http://localhost:8000/cable/).

```sh
npm --prefix web ci
node --test web/cable-physics.test.js
site_dir=$(mktemp -d)
python3 scripts/build_cable_site.py "$site_dir"
python3 -m http.server 8000 --directory "$site_dir"
```

#### Automatic cable retry

**[Open the same-condition 3D comparison](https://mosslandopendevs.github.io/physical-sim-lab/retry/).** Select one of the 437 simulated heatmap settings to start both simulations. The colors come from the original sweep. The two panes show live phase, insertion depth, retries and final seating on a shared 8-second clock.

[![The same initial misalignment in both views. The straight run is blocked and the automatic run is seated after one retry.](docs/cable-retry-compare.png)](https://mosslandopendevs.github.io/physical-sim-lab/retry/)

| Initial offset and slack change | Straight insertion | Automatic retry |
| --- | --- | --- |
| +30 mm / 0 mm | Not seated, 0 retries | Seated at 135.0 mm, 1 retry |
| 0 mm / 0 mm | Seated, 0 retries | Seated, 0 retries |
| +30 mm / −130 mm | Not seated, 0 retries | Not seated, 1 retry |

Both cases step the same MuJoCo model. The retry strategy checks for socket-wall contact every 10 ms. It retracts to near the starting position, resets relative lateral alignment to a known fixture datum, allows it to settle, and commands one more insertion. The simulated alignment actuator moves the socket relative to the robot's fixed insertion axis. Cable length and slack command stay fixed. Seating requires backstop contact, insertion depth within 4 mm of the seat and carriage speed below 10 mm/s.

Run `node --test web/retry.test.js` to check the misalignment, nominal and short-slack cases.

### Wafer transfer

A 300 mm rigid test disk is carried by friction on a translating blade. A geometric cam lowers the blade near the end of the stroke, leaving the disk supported by two receiving pads. The test uses a 12 mm disk thickness for this bench model.

The disk first touched a receiver at **1.636 s**, came to rest on both pads with **7.34 mm** XY center error, and tilted at most **0.026°**. The parked control stayed on the blade. The receiver tolerance is a lab criterion for this scene. [Run record](results/wafer-transfer.json)

### Automotive fixture fit

Two vertically guided panels have the same geometry, mass and cylindrical locating pins. The fixture provides **13 mm** side clearance. One panel starts aligned and the other is shifted **37 mm** laterally.

The aligned panel traveled **225.0 mm** and rested on the fixture. The offset panel traveled **110.0 mm** and stopped on the locator lips, leaving it **115.0 mm** higher. The guide constrains lateral motion to isolate the effect of the starting offset. [Run record](results/fixture-fit.json)

## Building self-shadow and cooling

**[Open the 3D building demo](https://mosslandopendevs.github.io/physical-sim-lab/solar/).** Move the time slider or play the day, then select a window in either view or a room in the table. The same building and sun position appear on both sides. The reference case excludes obstructions from the irradiance calculation. The second case includes the building's west wing and two overhangs.

[![The two building views at 14:00. The west wing and overhangs shade the windows in the right-hand view, and the selected room's cooling load drops from 2.48 to 1.72 kW.](docs/building-self-shadow.png)](https://mosslandopendevs.github.io/physical-sim-lab/solar/)

For the example lower west room at **14:00 KST**, window irradiance drops from **268 to 96 W/m²** and the cooling load from **2.48 to 1.72 kW**. The full-day incident window solar drops from **1.87 to 0.75 kWh/m²**. That room's peak cooling shifts from **2.48 kW at 13:50** to **1.73 kW at 13:30**. The daily table shows the same metrics for all four rooms.

- **Solar geometry.** The browser computes sun position at five-minute intervals for a representative July 21 in Seoul. Each south-facing window uses a 16 × 8 grid of sample points. Rays from the points identify direct shadow, and 64 weighted sky directions estimate the visible isotropic diffuse component. [NOAA solar position equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF)
- **Cooling model.** Both runs use the same synthetic clear-sky irradiance and outdoor temperature, 0.52 glazing solar heat gain coefficient, scheduled internal gains, envelope conductance and an ideal 26 °C setpoint. The model applies 45% of transmitted window heat to the room immediately and releases the remaining 55% from a two-hour thermal store. It reports thermal cooling demand. The simplified model omits opaque-surface solar gain, ground reflection and inter-room heat transfer. It uses synthetic inputs for this example building.
- **Reproduction.** Run `node --test web/solar.test.js` for the model checks, then use the browser-site build commands above and open `/solar/` on the local server. [Model source](web/public/solar/model.js)

## HVAC and smoke-control replay

**[Open the 3D fire-mode replay](https://mosslandopendevs.github.io/physical-sim-lab/fire/).** Play from the beginning, scrub the shared timeline, or select an event to compare both cutaways at the same moment. The equipment table shows each command and its reported state. The chart shows vestibule pressure minus corridor pressure in pascals.

Playback pauses at **14 s**. Select **14 s cutaway** or the **Feedback check** event to jump straight to the matched close-ups. Press **Play** to continue in cutaway. Arrows appear when flow develops through the stuck-open return branch. Select a duct in either view to highlight its equipment rows and the corresponding pressure trace, or use the legend to highlight both cases.

[![Matched 14-second cutaways showing closed and stuck-open return blades, linked equipment feedback and pressure traces.](docs/hvac-smoke-control.png)](https://mosslandopendevs.github.io/physical-sim-lab/fire/)

At 8 s the demonstration issues the fire signal, stops the general AHU and requests return isolation. At 14 s, the replay flags the stuck-open case because the return damper still reports open. The dedicated exhaust and vestibule supply sequences are identical in both cases. At 26 s, the calculated vestibule-minus-corridor pressure is **17.1 Pa** with the return closed and **20.4 Pa** with it stuck open. The extra return path changes corridor pressure, so the mismatch alarm uses damper feedback rather than the pressure reading.

The fictional floor uses a quasi-steady dry-air balance for three zones with fixed door leakage, linear flow paths, prescribed fan ramps and synthetic timings. The replay is for illustrating equipment feedback and pressure differences. Smoke concentration, heat, evacuation and code compliance are outside the model. [NIST multizone smoke-management background](https://www.nist.gov/el/beed/nist-multizone-modeling/applications/smoke-management)

Run `node --test web/fire.test.js` to verify the event sequence, pressure and flow balance. Use the browser-site build commands above and open `/fire/` to preview it locally. [Model source](web/public/fire/model.js)

## Vestibule door and airflow

**[Open the vestibule door demo](https://mosslandopendevs.github.io/physical-sim-lab/door/).** Click the amber door in the right-hand view or use its Open/Close button. The left door stays closed. The time slider and both charts share the same replay clock. **Load example** restores the 8–16 s opening and returns the clock to 0. Editing an earlier time replaces the later door events.

[![Side-by-side vestibule doors showing the effect of opening on airflow and differential pressure.](docs/vestibule-door.png)](https://mosslandopendevs.github.io/physical-sim-lab/door/)

Both cases hold the same exhaust and vestibule fan flows. The example opens at 8 s and closes at 16 s. While open, vestibule-minus-corridor pressure changes from **17.1 to 1.7 Pa**, and airflow toward the corridor rises from **0.308 to 0.468 m³/s**. Closing restores the reference values. The closed door retains leakage in the model.

The fictional dry-air network uses different conductances for the open and closed door paths and solves quasi-steady pressures at each state. Changes take effect immediately in the replay. These simulated values illustrate the tradeoff between pressure and flow. Smoke concentration, door motion transients and compliance are outside the model. [NIST multizone background](https://www.nist.gov/el/beed/nist-multizone-modeling/applications/smoke-management)

Run `node --test web/door.test.js` for the event and airflow balance checks.

## Overhang depth and indoor sunlight

**[Open the 3D daylight comparison](https://mosslandopendevs.github.io/physical-sim-lab/daylight/).** Select a room and move the time slider or play the day. The synchronized cutaways show direct sunlight landing on the floor in amber. Compare 0.25 m and 0.70 m overhangs using instantaneous and daily window solar metrics, peak irradiance, and peak cooling demand with its time.

[![Matched room cutaways showing the direct-sun floor patch, overhangs and both daily curves.](docs/overhang-daylight.png)](https://mosslandopendevs.github.io/physical-sim-lab/daylight/)

For the example **Level 1 East** room at **14:00 KST**, the 0.25 m overhang leaves **1.62 m²** of floor in direct sun. The 0.70 m overhang leaves **0.00 m²** at that time. On this simulated day, incident window solar changes from **1.39 to 0.52 kWh/m²**, and peak cooling changes from **2.21 kW at 14:00** to **1.50 kW at 15:10**.

The model traces rays from a 96 × 96 floor grid back through the window toward the sun. The room bounds and obstructions determine which floor points receive direct light. The window and cooling metrics use the existing synthetic sky and thermal model, including diffuse light and delayed heat release. They use total window gains, while the floor overlay represents direct light reaching that surface. Both cases share the same weather, glazing, envelope and indoor gains. [Background on interior solar projection](https://energyplus.readthedocs.io/en/stable/guides/engineering-reference/5.4-shading-module.html)

Run `node --test web/daylight.test.js` for the floor projection and comparative cooling checks.

## Parcel loading and unloading

**[Open the same-batch 3D comparison](https://mosslandopendevs.github.io/physical-sim-lab/parcel/).** Switch between truck unloading and loading, play the 30-second batch, or jump to a parcel by number. Parcel 2 shows a slip onto the source deck followed by two different grasp targets. The target rings show where each strategy aims.

[![Synchronized unloading views after parcel 2 slips, with the two retry targets and live counters.](docs/parcel-dock.png)](https://mosslandopendevs.github.io/physical-sim-lab/parcel/)

| Simulated 30-second batch | Same-pose retry | Recheck position |
| --- | ---: | ---: |
| Parcels transferred | 3 of 6 | 5 of 6 |
| Hourly equivalent | 360 parcels/h | 600 parcels/h |
| Drops onto the source deck | 3 | 3 |
| Retry attempts | 3 | 3 |

Both strategies receive the same three scripted slips and get one retry per slip. Released boxes fall under gravity and decelerate along the deck. A retry succeeds if its aim falls within 0.11 m of the final box position. Rechecking reads the simulated box position directly and clamps the aim to a 0.36 m lateral reach. A parcel outside the reachable grasp window is left for manual handling. The run uses a simplified motion and grasp model with a visual humanoid. The hourly figures scale this synthetic batch and do not represent a deployed system's capacity.

Run `node --test web/parcel.test.js` to check the release, recovery and shared metrics.

## Hotel housekeeping

**[Open the 3D sheet comparison](https://mosslandopendevs.github.io/physical-sim-lab/housekeeping/).** Start playback or jump directly to the snag at 3 seconds. Both views follow the same clock. The corner marker, alignment error, regrasp count, finish time and staff handoff show the outcome of each response.

[![The held sheet remains skewed, while the recovery sequence smooths the sheet across the mattress.](docs/housekeeping.png)](https://mosslandopendevs.github.io/physical-sim-lab/housekeeping/)

In this example, holding the original grip leaves 27.8 cm of corner alignment error and requires a staff handoff at the end of the 10-second replay. Releasing tension and regrasping once reaches the target at 7 seconds. The error is the root-mean-square distance of the four corners from their intended positions.

The sheet mesh deforms along scripted corner trajectories. The replay illustrates task sequencing without computing fabric forces, grasp dynamics or real robot task times. Run `node --test web/housekeeping.test.js` to verify matching initial conditions and the recorded outcomes.

## Robot barista

**[Open the 3D pouring comparison](https://mosslandopendevs.github.io/physical-sim-lab/barista/).** Set the initial cup offset, then play or scrub the common timeline. Changing the offset resets both runs. The tray shows spilled liquid, and the two panels report captured volume, spillage, target shortfall and pour finish time. Finish time is when the dispenser stops.

[![The offset cup has a lower fill and visible spillage. The repositioned cup contains the full target volume.](docs/barista-compare.png)](https://mosslandopendevs.github.io/physical-sim-lab/barista/)

| 34 mm initial offset | Pour as is | Check and reposition |
| --- | ---: | ---: |
| Liquid captured | 82.1 mL | 180.0 mL |
| Spilled and short of the target | 97.9 mL | 0.0 mL |
| Pour finish time | 6.6 s | 8.2 s |

The illustrative model dispenses 180 mL at 30 mL/s. Each frame partitions it by the overlap between a 14 mm radius circular stream footprint and a 34 mm radius cup opening. The repositioning strategy reads the simulated cup position and centers it before starting the pour. The mesh and tray pool illustrate the volume balance. Splashes, overflow, sensor error and real robot motion timing are outside this model.

Run `node --test web/barista.test.js` for the boundary and volume-balance checks.

## Humanoid obstacle arena

**[Open the non-contact 3D race](https://mosslandopendevs.github.io/physical-sim-lab/arena/).** Set the hurdle height and play or scrub the shared timeline. Both lanes have the same 12 m course and three hurdles. The two views show distance, falls, recovery time and finish time. The floor marker tracks the projected torso position.

[![The faster approach is in its recovery animation while the other runner steps over a hurdle.](docs/obstacle-arena.png)](https://mosslandopendevs.github.io/physical-sim-lab/arena/)

At the default 22 cm base hurdle height, maintaining pace finishes in **11.47 s** with **2 falls** and **4.20 s** of recovery. Slowing at the hurdles finishes in **9.08 s** with **0 falls**. At 12 cm, both complete without a fall, and maintaining pace finishes first (**7.27 s**).

This illustrative model applies a threshold to hurdle height multiplied by crossing speed squared. Each fall adds a fixed recovery delay. Robot poses, torso projection and course timing visualize the rule with scripted geometry. The results describe this replay; hardware performance and gait dynamics are outside the model.

Run `node --test web/arena.test.js` to check event timing and the tradeoff across hurdle heights.

## Open Robot Bench

**[Run the Open Robot Bench](https://mosslandopendevs.github.io/physical-sim-lab/robots/).** Pick a task and run the shared MuJoCo WASM baseline. The viewer renders the model's collision geometry. The browser and command-line benchmark use the same model binaries and controller.

[![The FR3 workbench shows the displaced parcel and the published baseline scores.](docs/open-robot-bench.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/)

| Task | Reference result |
| --- | --- |
| Unitree Go2 crouch and rise | Lowest body height 14.7 cm, four feet in contact at the end |
| Unitree Go2 landing | First foot contact 0.15 s, four feet in contact at the end |
| Franka FR3 parcel push | Robot–parcel contact detected, 27.1 cm final parcel displacement |
| Franka FR3 free-space sweep | Robot–parcel contact absent, less than 1 mm parcel displacement |

The pinned [MuJoCo Menagerie revision](https://github.com/google-deepmind/mujoco_menagerie/tree/526cc497b73413ecd990200b926be9357c6e6b26) provides the public Go2 (12 actuated joints) and FR3 (7 arm joints) models. The build trims decorative visual meshes, preserves robot collision shapes and joint models, and adds the lab floor and the FR3 parcel fixture. The color-rendered browser view uses the resulting collision geometry. The Go2 baseline uses joint PD targets for standing and crouching; the FR3 baseline commands its existing position actuators. The reference scores describe the simulated tasks. See the model-specific [Go2 license](web/public/robots/assets/go2-LICENSE.txt) and [FR3 license](web/public/robots/assets/fr3-LICENSE.txt).

### Reproduce a result

```sh
npm --prefix web ci
node web/run-robot-bench.js
node --test web/robots.test.js
```

The [baseline JSON](web/public/robots/baselines.json) records task, model revision, model file hashes, engine, time step and metrics. To evaluate a local controller, export a default object mapping task IDs (`crouch`, `landing`, `push`, `sweep`) to functions taking `{time, model, data, task}`. The runner calls the function every 2 ms. Read the simulated state and write the action to `data.ctrl`. Tasks without an override use the reference controller.

```sh
node web/run-robot-bench.js ./controller.mjs ./results.json
.venv/bin/python scripts/build_open_robots.py  # optional asset regeneration with MuJoCo 4.1.0
```

### Challenge candidates

| Public model | Challenge | Evaluation |
| --- | --- | --- |
| Unitree Go2 | Recover from a drop and settle within a target body-height band. | Time to stable support, minimum body height, and final foot contacts |
| Franka FR3 | Push the same parcel into a marked zone across multiple initial placements. | Target position error, completion time, and unintended contact |
| Unitree G1 | [Track two speed commands with the public walking policy](#g1-speed-tracking). | Speed-tracking error, falls, and finish distance |
| Franka FR3 | [Reach the same tool pose alongside a column](#fr3-obstacle-reach). | Tool pose error and signed endpoint clearance with joint 3 locked and free |

[Five open challenges](https://mosslandopendevs.github.io/physical-sim-lab/explore/?domain=Challenges#catalog) cover a single drop, the Go2 grid, two G1 walking tasks and FR3 insertion.

## G1 speed tracking

**[Run the side-by-side G1 walk](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/).** Select one of five forward speed commands for each pane and press **Play both**. Both runs start in the same pose and share the same simulation clock.

[![Two G1 models in the browser after an eight-second trial, with distance and speed error readouts.](docs/g1-speed-tracking.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/)

| Command | Forward distance after 8 s | Lateral displacement | Speed RMSE after warm-up | Fall |
| --- | ---: | ---: | ---: | --- |
| 0.50 m/s | 3.647 m | −0.257 m | 0.036 m/s | None |
| 1.00 m/s | 6.893 m | −0.710 m | 0.100 m/s | None |

The benchmark uses the [Unitree RL Gym 12-action G1 policy and robot at revision `276801e`](https://github.com/unitreerobotics/unitree_rl_gym/tree/276801e46c5d433564f24658bac64f254b7d2d4b). A JavaScript LSTM uses weights exported from the public TorchScript policy. It updates commands at 50 Hz while MuJoCo advances every 2 ms. The checked policy fixture compares five recurrent inference steps against TorchScript. The lab uses convex hulls generated from the source collision meshes, removes visual meshes, and adds a plain floor. These changes can affect trajectories. Results describe walking on level ground in this model. The fall threshold is 0.50 m base height. Speed RMSE uses world-forward velocity from 1 s through the end of the trial. See the [model and policy license](web/public/robots/g1/UNITREE-LICENSE.txt).

## G1 walking challenge

**[Open the public G1 leaderboard](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/#leaderboard).** Select a controller to replay it beside the Unitree reference at the fixed speed. The board shows speed RMSE and whether the robot stayed upright or fell.

[![The G1 leaderboard and a side-by-side replay showing the Unitree policy upright and the neutral joint hold after a fall.](docs/g1-walking-challenge.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/g1/#leaderboard)

### Enter the G1 challenge

1. Open **Try a controller**, enter a name, and tune the six action scales and joint target offsets. Each setting applies to the matching joints on both legs. Select **Evaluate here** to replay your entry locally.
2. Download the JSON, rename it to `<github-handle>.json` in lowercase, and add it under `web/g1-entries/` in your fork. Open a pull request with this file. Edit the same file for a new attempt. [Entry format and example](web/g1-entries/README.md)
3. The **Publish browser demos** workflow scores the entry on the PR and lists the result in its summary. After review and merge, CI rebuilds the public leaderboard.

Challenge v1 tunes the pinned public Unitree locomotion policy. Entries set six scales (0–1.5) and six offsets (−0.15 to +0.15 rad). The evaluator forms each PD target as `neutral + 0.25 * learnedAction * scale + offset`. Policy weights, observation layout, PD gains and simulator settings are fixed.

### G1 scoring

Each entry starts from the compiled G1 model's default joint and base pose, with zero velocity and cleared policy memory. It receives a **1.00 m/s forward command** with zero lateral and yaw commands on level ground for **8 s**. MuJoCo advances at **2 ms**, and the controller updates targets at **50 Hz**.

The score is the root mean square difference between world X velocity and the commanded speed from **1.00 s through 8.00 s**, sampled every physics step. Lower is better. The evaluator rounds scores to six decimals for ranking and identical scores share a rank. A base height below **0.50 m** at any point records a fall and its first timestamp. Falls remain visible with their full-trial speed error and an empty rank. A numerically unstable run has an empty score and rank. The published JSON includes the protocol and the evaluated model and policy hashes.

```sh
npm --prefix web ci
node web/run-g1-board.js
node --test web/g1-board.test.js
```

## FR3 obstacle reach

**[Run the side-by-side FR3 reach study](https://mosslandopendevs.github.io/physical-sim-lab/robots/reach/).** Move the column laterally or change the target yaw. Both panes use the same tool position and orientation. The left pane fixes joint 3 at 0.12 rad. The right pane tests alternative joint-3 values and solves for the other six joints within their limits.

[![Side-by-side FR3 arm poses with the same tool target, with signed clearance and pose error readouts.](docs/fr3-obstacle-reach.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/reach/)

At the default 0° target yaw and +6 cm column offset, the locked configuration overlaps the column (−88.8 mm signed clearance). The free configuration reaches +24.5 mm clearance with less than 0.01 mm position error and 0.001° orientation error. The solver accepts pose errors up to 1 mm and 0.2°, and looks for at least 5 mm column clearance. The reported clearance is the minimum signed MuJoCo distance across the arm’s collision geoms and the column at the final pose. This endpoint study leaves approach paths and physical insertion for separate evaluation.

Reproduce the G1 inference and trial checks and the FR3 clearance check locally:

```sh
npm --prefix web ci
node --test web/articulated.test.js
```

Assets ship with the repository. To rebuild, run `scripts/build_g1_policy.py <pinned-unitree-checkout>` with MuJoCo 4.1.0, NumPy, SciPy and PyTorch installed. Run `scripts/build_open_robots.py` with MuJoCo 4.1.0 to regenerate the FR3 fixture.

## FR3 column insertion

**[Run the FR3 insertion challenge](https://mosslandopendevs.github.io/physical-sim-lab/robots/insertion/).** Play both routes or scrub to the first contact. The teal ring marks the shared virtual socket. At the default 15 cm column position, the straight route stops at **92 mm of 120 mm** after **3.067 s**. The elbow detour seats in **4.000 s** with **12.609 mm** minimum sampled clearance.

[![FR3 stops at the column on the left, while the elbow detour seats at the socket on the right.](docs/fr3-column-insertion.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/insertion/)

Both arms start at the same tool pose, 120 mm back along the socket axis. The straight route holds joint 3 fixed as the tool advances. The detour first changes joint 3 while inverse kinematics holds the tool in place, then advances along the same axis. The evaluator checks 121 equally spaced poses over 4 s using MuJoCo signed arm-to-column distances. It stops at the first sampled overlap or tracking error above 1 mm or 0.2°. Seating requires reaching the final tool pose within those tolerances. This is a kinematic benchmark with a virtual socket.

**Enter the challenge.** Set the joint-3 target and preparation fraction, select **Evaluate here**, and download your JSON. Add the file to `web/fr3-entries/<github-handle>.json` in a pull request. CI reevaluates every entry at a 15 cm column position and ranks successful routes by highest minimum clearance, rounded to four decimals in millimetres. Equal scores share a rank. Failed routes show the stop reason and time. [Entry format and example](web/fr3-entries/README.md)

```sh
npm --prefix web ci
node web/run-fr3-board.js
```

## G1 low-grip recovery

**[Run the G1 low-grip course](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/).** Both runs use the public G1 walking policy and start at a 1.00 m/s forward command. The blue patch covers X = 1.50–3.20 m with sliding friction 0.08, between dry surfaces with sliding friction 1.00. The shorter-step controller starts adapting at X = 1.10 m. It requests 0.82 m/s and scales the hip-pitch action to 90% until the base crosses X = 3.20 m.

[![G1 at eight seconds. The fixed command led to a fall. The shorter steps completed the trial with the pelvis 264.1 mm above the threshold.](docs/g1-low-grip-recovery.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?ms=8000#replay)

The fixed command falls at **3.408 s** without clearing the patch upright. The shorter-step controller exits upright at **4.58 s** and travels **6.12 m** in 8 s. The first pelvis height below 0.50 m records a fall. A robot can already be tipping while its latest reading is above that threshold. **No fall** describes the trial so far. **Clear** requires a full eight seconds. Entry and exit are sampled every 20 ms using the base X position. The course uses the pinned G1 model and policy from the G1 walking benchmark.

[**Exit at 4.320 s, fall at 4.502 s.**](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4320) This example changes the speed multiplier from 0.82 to 0.84. The robot stays up for another 182 ms after the recorded exit. [Pause at 4.500 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500#replay) and press **+2 ms**. The pelvis moves from 3.77 mm above the 0.50 m threshold to 0.13 mm below it. A course counts only if the robot stays up for the full eight seconds.

Drag either view or focus a canvas and use the arrow keys to rotate both cameras. Choose **Collision shapes** to see the inputs to the contact model, including the four spheres under each foot. The outer shell follows the simulated joints. It does not affect scoring.

[![Four G1 course timelines with the exit-to-fall delays of 182 and 78 ms](docs/landing-grid/g1-exit.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4320#courses)

### Low-grip challenge

| Condition | Sliding friction | Strip length | Approach command |
| --- | ---: | ---: | ---: |
| Reference | 0.08 | 1.70 m | 1.00 m/s |
| Slick | 0.06 | 1.70 m | 1.00 m/s |
| Short | 0.08 | 1.00 m | 1.00 m/s |
| Fast | 0.08 | 1.70 m | 1.15 m/s |

**[Open the four-course leaderboard](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/#leaderboard).** Select a course to play the trial. The orange intervals jump straight to the fall. With the 0.82 multiplier, the delay is [30 ms on the slick strip](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=slick&ms=4250#replay) and [194 ms on the fast approach](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=fast&ms=4314#replay). These are differences between recorded events. Position is checked every 20 ms and height every 2 ms.

[![The two reference controllers on four courses. The shorter-step controller falls 30 and 194 ms after leaving the strip on two courses.](docs/g1-slip-challenge.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/#leaderboard)

All runs use the same initial pose, 8 s duration and 2 ms simulation step. Clearance requires an upright exit and no fall by the end of the trial. Entries rank by most completed courses, then fewest falls, then lowest mean crossing time across completed courses. The fixed command cleared **1/4** with **3 falls**. Shorter steps cleared **2/4** with **2 falls**. The **First fall** label follows the course order in the table. It identifies the first course with a fall. [Mobile replays](docs/display.md#g1-fall-replay) · [Download scores](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/leaderboard.json)

To enter, set the approach-speed multiplier, hip-pitch scale and trigger position in **Try a controller**. Load the controller to preview each condition, then download the JSON and submit it to `web/slip-entries/<github-handle>.json` by pull request. CI scores the entry and publishes merged results. [Entry guide](web/slip-entries/README.md)

## Go2 stair ascent

**[Run the Go2 stair ascent](https://mosslandopendevs.github.io/physical-sim-lab/robots/stairs/).** Compare the same prescribed base motion and foot landing positions over three 75 mm steps. The fixed swing interpolates between landings with a 27 mm lift. The terrain-aware swing first raises the foot above the higher tread, advances it over the riser, and then lowers it.

[![Two Go2 models on the upper landing, with each gait's riser contact count below the 3D view.](docs/go2-stair-ascent.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/stairs/)

The fixed swing produces **12** foot–riser overlap events, while the lift-first swing produces **0**. All four feet pass the final riser at **6.10 s** in both runs. The pinned Go2 model uses inverse kinematics. Contact events count starts of foot overlap near a riser exceeding 2 mm, sampled every 20 ms. The prescribed motion continues after overlap and serves as a geometric foot-clearance benchmark.

## Go2 stair dynamics

**[Run the Go2 dynamics trial](https://mosslandopendevs.github.io/physical-sim-lab/robots/stairs-dynamics/).** The public Go2 starts from the same pose and forward velocity in each comparison. Both controllers use the same joint PD gains and actuator limits to track the fixed-swing or lift-first joint references. The base is free under gravity. MuJoCo advances the body, joints and foot contacts every 2 ms with no external body support.

[![Two unassisted Go2 trials compare planted-foot slip and falls at the 75 mm height.](docs/go2-stair-dynamics.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/stairs-dynamics/)

| Riser | Fixed swing | Lift first | Planted-foot slip, fixed / lift-first |
| --- | --- | --- | ---: |
| 45 mm | Incomplete | Fell at 2.76 s | 1.33 / 0.58 m |
| 75 mm | Incomplete | Fell at 5.88 s | 1.29 / 2.04 m |
| 100 mm | Incomplete | Fell at 2.86 s | 1.37 / 0.82 m |

Each controller completes **0/3** heights in the 7.2 s trials. A step is cleared once the base and all four feet have passed its leading edge without a recorded fall. A base less than 105 mm above the local tread or a tilt above 0.85 rad records a fall. Slip sums planar foot displacements over consecutive contact samples taken every 20 ms, with a 2 mm per-sample threshold. These are initial unassisted tracking baselines.

## FR3 contact insertion

**[Run the FR3 physical socket trial](https://mosslandopendevs.github.io/physical-sim-lab/robots/socket/).** The 7-axis arm inserts a rigid 10 mm square plug into a 14 mm aperture modeled as four contact walls. Select a lateral target offset to compare it with the aligned case. The close-up uses translucent wall rendering and highlights contact.

[![Close-up of the aligned plug seating and the 5 mm offset plug jamming at the socket entrance.](docs/fr3-contact-insertion.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/socket/)

| Lateral offset | Outcome | Final tip depth | Peak wall load |
| --- | --- | ---: | ---: |
| 0 mm | Seated | 25.97 mm | 0.0 N |
| 1 mm | Seated | 25.97 mm | 0.0 N |
| 3 mm | Wall contact, outside seating tolerance | 25.03 mm | 120.5 N |
| 5 mm | Jammed at entrance | 0.46 mm | 159.6 N |

A trial seats at 24 mm or greater tip depth and at most 2 mm measured lateral center error. The 4 s trial uses joint position actuators with model-based bias compensation at a 2 ms MuJoCo step. Peak wall load is the largest per-step sum of plug–wall normal forces. Forces depend on the simulated parameters. The deterministic offset sweep seats in two of four cases.

```sh
npm --prefix web ci
node web/run-slip-board.js
node web/run-contact-sweeps.js
node --test web/robot-scenarios.test.js
```

Regenerate the shorter G1 course with `scripts/build_g1_policy.py <pinned-unitree-checkout> --short-slip-course`. The Go2 height variants and FR3 socket are generated by `scripts/build_open_robots.py`.

## Humanoid cart delivery

**[Run the loaded cart delivery](https://mosslandopendevs.github.io/physical-sim-lab/robots/cart/).** Compare holding the initial lane with slowing and centering a loaded cart before a doorway, then turning into the marked delivery bay. The adaptive controller also cuts forward drive when a door contact exceeds 70 N.

[![The fixed-lane cart is stopped at the doorway, while the centered cart has reached the marked bay.](docs/humanoid-cart-delivery.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/cart/)

The fixed-lane cart stalls with **1,167 N** peak normal door contact force in the simulated model. The adaptive cart reaches the bay in **8.92 s** with zero door contact and no cargo drop. MuJoCo advances a planar cart and a free cargo body at 2 ms. The threshold is modeled as rolling resistance, and the rendered humanoid illustrates the handle controller. The peak reports the largest normal force at a single door contact. Cargo drop is recorded when the cargo center falls below 0.20 m.

Reproduce the three comparisons with `npm --prefix web ci` and `node --test web/robot-scenarios.test.js`. To regenerate the fixtures, run `scripts/build_g1_policy.py <pinned-unitree-checkout> --slip-course` for the G1 floor and `scripts/build_open_robots.py` for the Go2 stairs.

## Go2 landing challenge

**[Open the 3D challenge and public leaderboard](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/).** Click a ranked controller to replay its landing. The browser also lets you tune and evaluate your own controller and download a submission.

[![Go2 standing after a landing, with editable controller gains and a leaderboard showing reference successes and failures.](docs/go2-landing.png)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/)

Use **Try these gains on 780 poses** to carry the nine numbers to the [grid challenge](#enter-the-780-pose-challenge). The display name stays on this page.

### Enter the challenge

1. In **Try a controller**, enter a name and set the hip, thigh and calf gains and target offsets. The same three settings apply on all four legs. Use **Evaluate here** to preview the run.
2. Download the JSON. Add it as `web/landing-entries/<github-handle>.json` in your fork, then open a PR with that file. Edit the same file for a new attempt. [Entry format and example](web/landing-entries/README.md)
3. The **Publish browser demos** workflow evaluates the entry and lists its score in the run summary. After review and merge, CI rebuilds the public leaderboard. A failed landing is shown with a reason and an empty rank.

Entries tune one bounded joint-PD controller. Accepted arrays contain three values each. `kp` ranges from 0 to 100, `kd` from 0 to 10, and joint target offsets from −0.30 to +0.30 rad. The evaluator clips commanded torque to the actuator limits and generates all scores from the run.

### Scoring

The pinned Go2 model starts at **0.40 m body height**, **8° roll**, and zero velocity. MuJoCo advances at **2 ms** for **3 s**. A stable frame requires four feet touching the floor, body height at least 0.16 m, tilt at most 12°, base linear speed at most 0.14 m/s, and angular speed at most 0.55 rad/s.

The score is the start time of the final uninterrupted stable period, which must last at least 0.40 s through the end of the trial. Any non-foot floor contact or failure to finish stable makes the run invalid. Faster valid scores rank higher; identical scores share a rank. The published result JSON includes the protocol and model hash.

```sh
npm --prefix web ci
node web/run-landing-board.js
node --test web/landing.test.js
```

## Reproduce

The checks use Python 3.11, OpenUSD Python bindings and MuJoCo.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/check_scene.py
.venv/bin/python scripts/check_scene.py --scene scenes/stack-test.usda
.venv/bin/python scripts/run_drop_test.py
.venv/bin/python scripts/run_stack_test.py
.venv/bin/python scripts/run_ramp_test.py
.venv/bin/python scripts/run_robot_tray.py
for demo in rack-cable wafer-transfer fixture-fit; do
  .venv/bin/python scripts/run_industrial_demo.py "$demo"
done
.venv/bin/python -m unittest discover -s tests -v
```

## Verified results

All three runs passed on macOS 27.2.1 (arm64) with Python 3.11.14, `usd-core` 26.8, and MuJoCo 4.1.0. Each starts at 0.600 m and runs for 2.000 s. The geometric resting center is 0.100 m.

![Measured center height, vertical velocity and signed contact distance for three rigid-body drop runs](docs/drop-contact.svg)

| Integrator step | Contact time constant | First contact | Lowest center height | Deepest overlap | Final center height | Run record |
| ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1.0 ms | 20 ms | 0.3200 s | 0.077924 m | 22.08 mm | 0.099892 m | [Baseline](results/drop-test.json) |
| 0.5 ms | 20 ms | 0.3195 s | 0.077329 m | 22.67 mm | 0.099892 m | [Half step](results/drop-test-half-step.json) |
| 0.5 ms | 10 ms | 0.3195 s | 0.088502 m | 11.50 mm | 0.099973 m | [Stiffer contact](results/drop-test-stiffer-contact.json) |

Ideal free fall over the 0.500 m gap predicts first contact at about 0.3193 s. Halving the integration step changed the measured maximum overlap by 0.60 mm. At a fixed 0.5 ms step, halving the contact time constant reduced maximum overlap by about 49%. The transient overlap is consistent with the compliance in the simulator's [contact model](https://mujoco.readthedocs.io/en/4.1.0/modeling.html#solver-parameters).

The runner samples pose and velocity at each state and recomputes collision detection for that same pose. It reports the minimum signed distance among cube–floor contacts. Negative distances represent overlap, and the CSV field is empty when the collision detector reports no contacts for that pair.

The pass criteria are a drop of more than 0.1 m, contact after release and at the final step, a final height within 2 mm of the geometric resting height, and final linear and angular speeds below 0.01 m/s and 0.01 rad/s respectively. The overlap sweep measures sensitivity to the configured contact model.

## Regenerate the figure

Use the same environment as above. This creates the CSV and JSON files in a temporary directory and regenerates the README figure.

```sh
trace_dir=$(mktemp -d)
.venv/bin/python scripts/run_drop_test.py \
  --csv "$trace_dir/baseline.csv" --output "$trace_dir/baseline.json"
.venv/bin/python scripts/run_drop_test.py --timestep 0.0005 \
  --csv "$trace_dir/half-step.csv" --output "$trace_dir/half-step.json"
.venv/bin/python scripts/run_drop_test.py --timestep 0.0005 --contact-time-constant 0.01 \
  --csv "$trace_dir/stiffer.csv" --output "$trace_dir/stiffer.json"
.venv/bin/python -m pip install matplotlib==3.10.9
.venv/bin/python scripts/plot_drop_trace.py \
  --trace "$trace_dir/baseline.csv" "1 ms step / 20 ms contact" \
  --trace "$trace_dir/half-step.csv" "0.5 ms step / 20 ms contact" \
  --trace "$trace_dir/stiffer.csv" "0.5 ms step / 10 ms contact" \
  --output docs/drop-contact.svg
```

## License

Repository source code is licensed under the [Apache License 2.0](LICENSE). Third-party robot models and policies keep their respective licenses ([Go2](web/public/robots/assets/go2-LICENSE.txt), [FR3](web/public/robots/assets/fr3-LICENSE.txt), [G1](web/public/robots/g1/UNITREE-LICENSE.txt)).

---

Authoring: **AI-assisted · human-reviewed** (the December 2026 badges, lifecycle and license notes) · [AI-Generated Content Labelling Policy v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

AI-assisted · human-reviewed (charging, parcel relay, the G1 timing and record checks, and catalog links) · [AI content labelling policy](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

AI-assisted · human-reviewed / AI-translated · human-reviewed (Parcel custody timeline) · [AI content labelling policy](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
