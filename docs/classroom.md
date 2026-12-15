# A 45-minute Go2 landing lab

[Start in English](https://mosslandopendevs.github.io/physical-sim-lab/classroom/) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja) · [Offline kit](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/classroom/SHA256SUMS)

**Can a controller recover in more poses and still be slower where both succeed?** Make a prediction, change one gain and look for a landing that challenges your explanation. The browser runs the same [Go2 model and scoring loop](go2-grid.md) as the multi-pose challenge. The workshop has its own private worksheet. Participation requires no account.

[![Two Go2 robots at 90 ms. The prediction panel shows the two sets of gains before the answer appears.](classroom/predict-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/classroom/)

[Read the 45-minute outline in Report 02](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/#p12) · [Check a prediction against every deadline](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e2) · [Download the class kit pinned to this issue](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/go2-workshop.zip)

### Bring this to class

| Time | Task | Evidence to keep |
| --- | --- | --- |
| 0–5 min | [Predict the faster landing](https://mosslandopendevs.github.io/physical-sim-lab/classroom/) at 40 cm and +8°. Select an answer before replaying. | Identify first foot contact and the beginning of lasting stability. |
| 5–15 min | [Change hip Kp](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=1&gain=39&rollDeg=28&ms=618). Compare +8°, +28° and +31°. | State which gains changed and which stayed fixed. |
| 15–30 min | Run 24 poses, then all 780. [Open the checked example](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=2&gain=39&rollDeg=31&ms=1742#grid) if the device is slow. | One pose that supports the prediction and one that challenges it. |
| 30–40 min | [Move the deadline](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&rollDeg=31&ms=1742&criterion=byTime#scores). Compare 500 ms, 700 ms and the final count. | The denominator, the failure policy and a case where the order changes. |
| 40–45 min | Pick a row and a limitation. Save the worksheet. | A replay link, a raw row and a three-sentence explanation. |

| Language | Student notebook | Instructor guide with printable answer key |
| --- | --- | --- |
| English | [Download IPYNB](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2.ipynb) | [Run the session](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.html) |
| 한국어 | [학생용 노트북](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2.ko.ipynb) | [수업 진행 안내서와 해설](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.ko.html) |
| 日本語 | [受講者用ノートブック](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2.ja.ipynb) | [指導ガイドと解説](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.ja.html) |

**Quick controls.** Drag either robot to rotate both cameras. The arrow keys also rotate the focused view. Select the event buttons or step by 2 ms to compare heights, tilt and foot contacts at the same instant. Select a map cell or use the arrow keys on the focused map. At narrow widths, select a height and signed roll directly. A worked link loads the saved grid for 39. A custom link restores the selected pose and gain. Run the grid again for its full scores.

<details>
<summary><strong>Open the worked example and measurements</strong></summary>

### Follow a landing in your language

| | Replay | 780 poses | Deadline | Small screen |
| --- | --- | --- | --- | --- |
| English | [Thigh contact](classroom/evidence-en.webp) | [Map](classroom/map-en.webp) | [Scores](classroom/scores-en.webp) | [Phone](classroom/phone-en.webp) |
| 한국어 | [허벅지 접촉 시점](classroom/evidence-ko.webp) | [자세 지도](classroom/map-ko.webp) | [점수 비교](classroom/scores-ko.webp) | [모바일](classroom/phone-ko.webp) |
| 日本語 | [大腿部の接触時点](classroom/evidence-ja.webp) | [姿勢マップ](classroom/map-ja.webp) | [得点の比較](classroom/scores-ja.webp) | [スマートフォン](classroom/phone-ja.webp) |

### Why the red marker matters

At 40 cm and +8°, A and B both touch down at 138 ms. A settles at 330 ms and B at 310 ms. B changes proportional gains from 34 to 42 and derivative gains from 2.4 to 3.0 on all twelve actuators. This pair alone cannot identify the cause of the difference.

Now start from A. Set only the four hip proportional gains to 39 to make C. All target offsets remain zero. A and C tie at +8°. At +28° A settles at 610 ms and C at 618 ms. At +31° C succeeds and A fails.

[![A at the first reported right rear thigh contact, C at the identical 1,742 ms, with a synchronized tilt chart and the recorded 0.993661 mm gap.](classroom/evidence-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=2&rollDeg=31&ms=1742)

At [row 129 for A](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=landing&file=data%2Freference.csv&row=129#record), the first non-foot contact occurs at **1,742 ms** with a gap of **+0.99366101 mm** at `RR_thigh`. The model can report contact with separation inside its 1 mm margin. This invalidates A even though its last stable interval begins at 1,966 ms. [C at the same pose](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=landing&file=data%2Fexample.csv&row=129#record) settles at 1,786 ms. Inspect the [collision cross-section](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?height=40&roll=31&ms=1742&shapes=1) and [change the model margin](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/).

[![Map of 780 paired releases. C alone passes at 40 cm and both signs of 31 degrees.](classroom/map-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=2&rollDeg=31&ms=1742#grid)

The 24-pose preview covers four heights, each with both signs of 8°, 28° and 31°. It includes both one-sided wins for C. A succeeds in 22 of 24 and C in 24 of 24. The full grid has 12 heights and 65 angles. A is faster in 452 shared successes, C in 36. They tie in 264. Only C passes in 2 and both fail in 26. This is a deterministic evaluation on preselected conditions. Neither ratio estimates the success probability in the field.

### How a deadline changes the result

[![Successful recoveries for A and C. The graph plots C minus A over 1,301 onset deadlines in 2 ms steps.](classroom/scores-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=byTime&rollDeg=31&ms=1742#scores)

| Rule | A | C | Lead |
| --- | ---: | ---: | --- |
| [More passes, then lower P90](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=coverage#scores) | 752 / 780 | 754 / 780 | C |
| [At or before 500 ms](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=byTime&deadline=500#scores) | 413 / 780 | 405 / 780 | A |
| [At or before 700 ms](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=byTime&deadline=700#scores) | 696 / 780 | 696 / 780 | Tie |
| [P90 on the 752 paired successes](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=shared#scores) | 680 ms | 690 ms | A |

The largest lead for A is 16 at [686 ms](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=byTime&deadline=686#scores). C first leads by its maximum of 4 at [672 ms](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?stage=3&criterion=byTime&deadline=672#scores). Comparing the two cumulative curves alone makes these short reversals easy to miss.

The first rule follows the challenge. The two classroom alternatives answer different questions. A score is the onset of the final stable interval, sustained for at least 400 ms through the end of a 3 s trial. It requires four feet down, base height ≥16 cm, tilt ≤12°, speed ≤0.14 m/s and angular speed ≤0.55 rad/s. Any non-foot floor contact invalidates the run. Failures have no time and stay in the denominator of the deadline count. P90 uses rank `ceil(0.9 × n)` among successful runs in the chosen set. The onset becomes known only after the remaining samples have been examined.

</details>

## Verify a worksheet

[Open the local reviewer](https://mosslandopendevs.github.io/physical-sim-lab/classroom/#compare) · [Sample worksheet](https://mosslandopendevs.github.io/physical-sim-lab/classroom/example.json) · [Format and checks](../web/public/classroom/lesson.js)

A `go2-class-v1` worksheet contains a controller, the two selected answer codes, the scoring rule, its deadline, 780 measurements, summary statistics, a pair of source lines and links. Row numbers start at 1 after the header. Line hashes cover UTF-8 without a newline. File hashes include the final LF. The export omits names, file paths, free text and device identifiers. Settings-only links omit the answers. Full worksheets and individual answers stay in the browser until you choose to save or share them.

Choose up to 12 files at a time. Confirm both the rule and the deadline before comparing scores. Recomputing a self-consistent score does not prove that the controller produced the submitted rows. For a custom gain use **Recompute 780**. The browser compares the full canonical CSV, including all 20 fields per row and their recorded precision. A public source link exists for C only when its values match the published example. Other C rows live in the worksheet.

### Run without a connection

Extract the [class kit](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip) and change into its `go2-workshop` directory. Python 3.9 or later runs both commands with the standard library.

```sh
python3 check.py
python3 serve.py
```

Open `http://127.0.0.1:8740/classroom/`. If that port is busy, run `python3 serve.py --port 0` and open the address it prints. The [current kit](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip) uses the numeric address directly at startup. This avoids waiting for a hostname lookup when disconnected. You can close a tab during a large download without interrupting the next request or printing a connection error in the terminal. The [Report 02 archive](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12-02) preserves the original launcher and its checksums. Both versions use the same simulator, lesson and scores.

The server binds to loopback and serves the verified lab files from memory. Leave the browser open to keep unsaved answers. The [portable kit notes](../teaching/go2/README.md) describe the network-free Node verifier, localized notebooks and file checks.

### Rebuild in a source checkout

```sh
npm --prefix web ci --ignore-scripts
node --test web/classroom.test.js
python3 scripts/build_cable_site.py _site
node web/verify-worksheet.js _site/classroom/example.json
node web/verify-worksheet.js --physics _site/classroom/example.json
```

With the [Playwright setup](display.md#verify-in-a-browser), serve the built site at the address below. The full classroom test pauses and resumes an evaluation, changes gains during another, exports a custom worksheet and recomputes it independently. Add `--quick` after the output path to use the checked example after pausing.

```sh
site=http://127.0.0.1:8995/
for engine in chromium webkit; do
  LAB_BROWSER="$engine" NODE_PATH="$pw/node_modules" node web/check-classroom.cjs "$site" "$pw/class-$engine"
  LAB_BROWSER="$engine" NODE_PATH="$pw/node_modules" node web/check-handouts.cjs "$site" "$pw/guide-$engine"
done
```

**Cross-check.** Chrome 159 and WebKit 27.2 produced byte-identical worksheets at gains 37 and 39. With Kp 37, C had 754 passes, a 688 ms P90 and 409 recoveries by 500 ms. Node 25.4.0 reproduced all 780 rows for both gains using MuJoCo WASM 4.1.0. All three notebooks ran in fresh Python 3.12 kernels and produced matching maps and time plots. The [source models](go2-recovery.md) are simulated. The time plan is a teaching proposal. Completion by first-time students and transfer to physical robots remain unmeasured.
