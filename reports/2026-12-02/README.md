# Between samples

**Mossland Physical Simulation Lab · Research report 02 · 15 December 2026**

[Read in English](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en) · [측정 사이에 놓친 것들](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko) · [測定の合間に何が起きたか](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja) · [10 exercises](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/) · [Release files](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12-02)

The plug barely moves. Over **250 µs**, the simulated load on the socket walls rises from **147.527 N** to **264.448 N**. A recorder taking one sample every 2 ms can miss the rise entirely. Does moving its first reading change the conclusion for one unusual run or for many?

[![The report index shows three selectable FR3 contact frames above experiments with Go2, G1 and FR3](../../docs/display/between-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=2&lang=en&theme=dark)

[Step through the peak in 3D](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay) · [Check source row 11](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=11#record) · [Download 16,000 readings](../../docs/fr3-recording/evidence/force.csv)

## Try it in two minutes

1. Open [page 9](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?every=2000&phase=0#p9). Keep the interval at 2 ms. Select 0 µs and then 250 µs. Open each peak in 3D. The maximum moves from **167.450 N at 3.24000 s** to **264.448 N at 3.99825 s**. The 96.998 N difference compares two maxima. The 116.921 N rise above compares adjacent steps.
2. Exclude the final 2 ms. For this trajectory the spread falls from **96.998 N** to **0.378 N**. On [page 10](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?every=2000&metric=spread&trim=1&rank=1#p10), a different trajectory now ranks first. Slide down the list or select a point. Both peak times open the matching 3D replay. For a trace with no positive load the peak time is undefined.
3. Restore all four seconds. Switch from [spread](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?metric=spread&rank=1#p10) to [missed by the aligned clock](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?metric=miss&rank=1#p10). Decide which one answers your question. **Copy link** retains the experiment settings, selected rank, page, language and theme.

| One motion, eight starts | All 648 motions, ordered by spread |
| --- | --- |
| [![Peak location, 16 ms load trace and eight recording offsets](../../docs/display/between-page9-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&theme=dark&phase=250#p9) | [![Ranked differences with two links into the same trajectory](../../docs/display/between-page10-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&theme=dark&metric=spread&rank=1#p10) |

## What the two counts measure

The solver takes a step every 250 µs. The recorder samples an unchanged motion at regular intervals. For each start offset, find the largest sum of normal forces across all plug-wall contacts in the half-open interval [0, 4 s). **Spread** is the largest of these maxima minus the smallest. **Aligned miss** is the maximum over all solver steps minus the peak from a clock that starts at zero. All counts use strict thresholds on unrounded differences.

| Interval | Possible starts | Spread > 1 N | Spread > 10 N | Aligned miss > 1 N |
| --- | ---: | ---: | ---: | ---: |
| 2 ms | 8 | 81 | 9 | 27 |
| 1 ms | 4 | 46 | 3 | 15 |
| 500 µs | 2 | 20 | 2 | 8 |
| 250 µs | 1 | 0 | 0 | 0 |

Each row uses the same 648 commands in the primary, live-signal evaluation. At 250 µs a single start gives zero spread by construction. These loads differ from the wrist measurement used by the controller. The largest difference and the shorter window were chosen after inspecting the traces. A 4 s record cannot exclude a later peak. See [sampling protocol and independent checks](../../docs/fr3-recording/README.md) for the 5,184 offset records and how to reconstruct the two moments in each replay.

## When a score hides a change

- **Go2 landing.** At 40 cm and +31°, A and C finish on their feet. [At 1,742 ms](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?moment=1742#p2) A's thigh enters a 1 mm contact margin. The gap is still positive. A fails the no-body-contact rule. C changes hip Kp from 34 to 39 and passes. Across 780 starting poses A passes 752 and C passes 754. A is faster on 452 of the 752 shared successes. [Move the deadline](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?pose=129&deadline=686#p3) to see when the lead changes. C is a teaching example outside the official ranking.
- **Go2 contact.** [Rescore a fixed path or repeat the drop](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?sign=-31#p4). Changing the contact margin in the solver changes the subsequent motion. Two of 14,040 comparisons differ. Both are at 40 cm. The [scoring guide](../../docs/go2-grid.md) specifies how the final 400 ms and the full 3 s window enter the verdict.
- **G1 walking.** [Rewind the exit](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?slip=4#p5). At speed multiplier 0.84 the reference strip ends at 4.320 s and a fall registers at 4.502 s. Strip crossings are observed every 20 ms, falls every 2 ms. The 182 ms is the difference between those two recorded events. A clear requires staying upright through 8 s. Compare the [four courses](../../README.md#g1-low-grip-recovery).
- **FR3 contact.** [Change the wrist input](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?test=primary&demo=probe&freeze=0&cell=138#p7). With probing demonstrations, 40 holds become 41. Eight failures turn into holds and seven holds become failures. With straight demonstrations, 21 holds become 36. The difference in net changes is (41 − 40) − (36 − 21) = −14 out of 162, or −8.64 percentage points. [Reverse one offset](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?flip=1.6#p8) and inspect the opposing outcomes.
- **Overlapping data.** [Compare rows 4609 and 4592](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?key=2&pair=4609#p11). Matching just x and y links 5,156 placements across the probe and transfer studies. In 236 pairs the physical settings differ. In 17 pairs the split differs. The original studies trained separately. When combining the data, define the evaluation split for the intended question and retain the source protocol.

| Find a change of outcome in the reader | Recompute the paired counts from the saved trials |
| --- | --- |
| [![FR3 holds and failures for 54 fixtures under three seeds](../../docs/display/between-page7-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=en&theme=dark&cell=138#p7) | [![Exercise 5 with Python, original output and the gain and loss map](../../docs/display/between-notebook-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=en&theme=dark#e5) |

### Which results depend on the model?

The [FR3 study design](../../docs/fr3-shapes-design.md) takes the question about demonstration paths and force inputs from [FINEST, Zhang et al. (2026)](https://arxiv.org/abs/2612.04960). The lab generated its own three socket families and 6,144 demonstrations. A model uses two families for training and normalization and predicts one lateral correction for the held-out family. A fixed controller executes the motion. The 36 fits rotate the excluded shape, training path, observation set and seed. Each column repeats 54 fixtures with three seeds. The observations share test fixtures and fitted models.

A hold requires a tip depth of at least 24 mm and no wall crossing by the inserted plug at **all 101** control readings from 3.800 through 4.000 s. In the main evaluation the interaction is negative for all three seeds. [Changing the integration step to 2 ms](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?test=coarse&freeze=0#p7) changes its sign. That intervention changes the simulated motion. Pages 9 and 10 keep the motion fixed while changing only the observations. See the [training, outcomes and numerical checks](../../docs/fr3-shapes.md).

The evidence is limited to the listed simulations. The figures describe this grid and the selected examples. They do not establish hardware force limits, safety or performance in deployment.

## Ten exercises and a 45-minute class

[English workbook](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=en) · [한국어 실습](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=ko) · [日本語の実習](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=ja) · [Data dictionary](practice/README.md#data-guide)

| Exercise | Prediction to test | Evidence |
| --- | --- | --- |
| [01](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e1) | Do both landings pass? | Final stance and earlier contact |
| [02](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e2) | Which controller leads at 672 and 686 ms? | 1,301 time limits on the same 780 poses |
| [03](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e3) | Does the path change after moving a contact margin? | Two mirrored traces and all 14,040 comparisons |
| [04](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e4) | Does crossing the far edge guarantee a clear? | G1 strip crossings, height and first fall |
| [05](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e5) | Does a gain of one mean that only one trial changed? | Paired gains, losses and shared holds |
| [06](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e6) | Does a correction work on the other side? | Opposite offsets and numerical steps |
| [07](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e7) | Does the largest peak survive a clock shift? | Eight starts and the shortened window |
| [08](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e8) | Which definition counts more missed peaks? | All 648 commands at four intervals |
| [09](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e9) | Would two rows stay in the same split? | Three matching rules on two fixture lists |
| [10](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/#e10) | Can someone else verify a claim? | A source, a calculation and a limitation |

The browser shows saved outputs. Open one of the three Jupyter notebooks in the ZIP to change the Python code and run it. Each includes 33 cells and five figures. To run the [45-minute Go2 class](https://mosslandopendevs.github.io/physical-sim-lab/classroom/), start with a blind prediction, tune one gain and look for a counterexample. Use the [teaching guide](../../docs/classroom.md) and the [separate offline simulator](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/go2-workshop.zip) for worksheet exchange and verification.

### 한국어로 따라 하기

[실습 7](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=ko#e7)에서 먼저 피크가 언제 나타날지 예상하고 실행 결과를 펼쳐 보세요. [보고서 9쪽](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&theme=light&phase=250#p9)에서 마지막 2 ms를 제외한 다음, [10쪽](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&theme=light&trim=1#p10)에서 차이가 가장 큰 동작이 여전히 같은지 확인하세요. 내려받은 ZIP을 풀고 `between-samples` 폴더의 `index.html`을 열면 인터넷 연결 없이도 실습을 읽을 수 있습니다. 값을 바꿔 계산하려면 `Between.ko.ipynb`를 열고 첫 셀부터 실행하세요.

[한국어 PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples-ko.pdf) · [검산 자료](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/between-samples-checks-f501394.zip) · [45분 실습](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko) · [교수자용 안내서](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.ko.html?lang=ko)

| 손목 신호를 더했을 때 바뀐 판정 | 기록 시점에 따라 달라진 피크 |
| --- | --- |
| [![형상과 시드가 같은 두 모델의 안착 판정을 짝지어 비교한 지도](../../docs/display/between-page7-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&theme=light#p7) | [![여덟 가지 기록 시작 시각별 피크 비교](../../docs/display/between-page9-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&theme=light#p9) |

[648개 동작을 비교한 화면](../../docs/display/between-page10-ko.webp) · [파이썬 코드와 실습 결과](../../docs/display/between-notebook-ko.webp)

### 日本語で試す

[実習7](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=ja#e7)でピークの時刻を予想してから、実行結果を開きます。[レポートの9ページ](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&phase=250#p9)で最後の2 msを除き、[10ページ](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&trim=1#p10)で差が最も大きい軌道が入れ替わるか確かめてみましょう。ダウンロードしたZIPを展開し、`between-samples`フォルダーの`index.html`を開くとオフラインでも実習を読めます。数値を変えて再計算するには、`Between.ja.ipynb`を開いて先頭のセルから実行してください。

[日本語版PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples-ja.pdf) · [検証用データ](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/between-samples-checks-f501394.zip) · [45分実習](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja) · [指導者用ガイド](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.ja.html?lang=ja)

| 手首の信号を加えて判定が変わった条件 | 記録のタイミングによるピークの違い |
| --- | --- |
| [![形状とシードをそろえて挿入結果を比較するマップ](../../docs/display/between-page7-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&theme=dark#p7) | [![8通りの記録開始時刻とピーク荷重](../../docs/display/between-page9-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&theme=dark#p9) |

[648本の軌道を比較した画面](../../docs/display/between-page10-ja.webp) · [Pythonコードと実習結果](../../docs/display/between-notebook-ja.webp)

## Recalculate the release offline

[English PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples-en.pdf) · [Trilingual HTML](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples.html) · [Verification ZIP](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/between-samples-checks-f501394.zip) · [SHA-256 manifest](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/SHA256SUMS) · [Source manifest](practice/sources.json) · [Expected values](practice/expected.json)

These commands download all seven payloads and their checksums to a new directory with the GitHub CLI. You can also download them from the release page. On systems with GNU coreutils, `sha256sum -c SHA256SUMS` does the same check as `shasum -a 256 -c SHA256SUMS`.

```sh
files="$(mktemp -d)"
gh release download reports-2026-12-02 --repo MosslandOpenDevs/physical-sim-lab --dir "$files"
(
  set -e
  cd "$files"
  shasum -a 256 -c SHA256SUMS
  unzip -q between-samples-checks-f501394.zip
  cd between-samples
  shasum -a 256 -c SHA256SUMS
  python3 verify.py
  python3 verify.py --json
)
```

Use Python 3.9 or later. The standard-library verifier reads 19 local inputs and checks ten groups of results. It compares the file digests before the measurements. `index.html` opens the exercises and `report.html` opens the reader. Both are self-contained. Links to the online 3D views and repository require a connection. The [classroom archive](../../teaching/go2/README.md) has its own server for offline Go2 physics.

## Rebuild from source

The experiment code and 15 inputs come from [f501394](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/f5013942ddaa99d4bba05d752968d9a30a84f690). The [publication tag](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/reports-2026-12-02) adds this reader, accompanying material and four files of recorded [Go2 and G1 evidence](evidence/). The folder name `2026-12-02` means the second issue for December 2026. The publication date is 15 December.

From the repository root at that tag, use Node 24 and Python 3.12. The first command installs the site's web dependencies. Keep `out` for the remaining commands. The generated simulator and the charts run without a backend.

```sh
npm ci --prefix web --ignore-scripts
out="$(mktemp -d)"
issue=reports/2026-12-02
python3 "$issue/snapshot.py"
node --test web/report02.test.js
python3 scripts/build_cable_site.py "$out/site"
node web/run-slip-board.js "$out/site/robots/slip/leaderboard.json"
node "$issue/traces.mjs" "$out/site" "$out/new-traces"
for f in left.csv right.csv courses.csv courses.json; do
  cmp "$issue/evidence/$f" "$out/new-traces/$f" || exit 1
done
node "$issue/build.mjs" "$out/site" "$out/files"
python3 "$issue/package.py" "$out/files"
```

- [traces.mjs](traces.mjs) checks the model and policy hashes, replays both margin exceptions and walks three G1 profiles through four courses. A new directory prevents an old trace from being overwritten. Use the [Go2 protocol](../../docs/go2-grid.md), [FR3 experiment](../../docs/fr3-shapes.md), [force recording](../../docs/fr3-recording/README.md) and [data guide](../../docs/study-catalog.md) to regenerate the underlying studies.
- [snapshot.py](snapshot.py) verifies the input paths, sizes and hashes, then checks the Python reductions. [analysis.mjs](analysis.mjs) computes the interactive comparisons from the embedded measurements. Source row 1 is the first line after a CSV header. Join the learned and sampling tables by `id` because the latter also includes diagnostic commands.
- [package.py](package.py) writes the verification archive, opens it in a fresh directory and runs the checker. To exercise all three notebooks in separate kernels, use the following optional environment. The released notebook outputs used Python 3.12.12.

```sh
python3 -m venv "$out/notebooks"
"$out/notebooks/bin/python" -m pip install ipykernel==7.4.0 nbclient==0.11.0 nbformat==5.11.1
PATH="$out/notebooks/bin:$PATH" "$out/notebooks/bin/python" "$issue/workbook.py"
```

### Print, capture and test

The three PDFs come from the same 13 sections as the web reader. The print stylesheet fixes the published conditions and embeds local Inter and Noto Sans faces. The QR patterns are in [qr.json](qr.json). Optional regeneration uses [make_qr.py](make_qr.py) with qrcode 8.2. The published captures used Chrome 159.0.8154.59 and Playwright 1.66.0 on macOS. Use `CHROME_BIN` to specify a local Chrome executable. Browser versions, PDF metadata, platform fonts and compression can change file bytes. Use the release checksums for the original downloads.

```sh
pw="$out/browser"
npm install --prefix "$pw" --ignore-scripts playwright@1.66.0 \
  @fontsource/inter@5.3.2 @fontsource/noto-sans-kr@5.3.2 @fontsource/noto-sans-jp@5.3.2
"$pw/node_modules/.bin/playwright" install chromium webkit
export NODE_PATH="$pw/node_modules"
node "$issue/print.cjs" "$out/files"
python3 "$issue/package.py" "$out/files" --course "$out/site/classroom/go2-workshop.zip"
(cd "$out/files" && shasum -a 256 -c SHA256SUMS)
unzip -q "$out/files/between-samples-checks-f501394.zip" -d "$out/kit"
python3 -m http.server 8995 --bind 127.0.0.1 --directory "$out/site" &
server=$!
```

Open the local reader at `http://127.0.0.1:8995/reports/2026-12-02/`. Use the same shell to compare web and downloaded editions. The checks cover source text and hashes, links back into 3D, charts, phone widths, keyboard selection, preferences, downloaded file navigation and the 15 saved notebook figures. The last command stops this local server.

```sh
base=http://127.0.0.1:8995/
export LAB_REPORT2_HTML="$out/files/physical-sim-lab-between-samples.html"
export LAB_REPORT2_CHECKS="$out/kit/between-samples"
for engine in chromium webkit; do
  LAB_BROWSER="$engine" node web/check-issue02.cjs "$base" "$out/$engine" || break
  LAB_BROWSER="$engine" node web/check-workbook.cjs "$base" "$out/$engine" || break
done
node "$issue/capture.cjs" "$base" "$out/frames"
kill "$server"
```

The two browser checks save the hub, reader and workbook panels in `$out/chromium`. For WebGL figures, [capture.cjs](capture.cjs) hides the floating labels and keeps the 3D view at the recorded time. The [22 selected frames](art/) use `cwebp -q 92 -m 6`. Three localized [classroom images](../../web/public/classroom/) complete the 25 frames. See [display tests](../../docs/display.md) for the wider browser and accessibility checks.

## Cite this edition

Mossland Open Devs (2026). *Between samples*. Mossland Physical Simulation Lab, Research Report 02. 15 December 2026. [BibTeX](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples.bib) · [Release and checksums](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12-02) · [Issue 01](../2026-12/README.md)

Record the issue, experiment revision, source row or command ID, clock and observation window when citing a particular figure. The verification kit carries the [project license](../../LICENSE) and the model notices.
