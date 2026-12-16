# FR3 · Two clocks on the same contact

[English](#read-the-two-clocks) · [한국어](#한국어) · [日本語](#日本語) · [Open the comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [Reproduce](#reproduce)

## Read the two clocks

Record each trajectory every 2 ms. A uses joint observations. B also uses a six-axis wrist sensor. Both controllers learned from straight demonstrations and performed the same probe before their correction. This example uses a square socket, 0.4 mm normal clearance, −1.6 mm lateral offset, seed 17 and a live wrist stream.

[![A is at 3.69450 s while B is at 2.93850 s. The rings mark their strongest contacts.](pair-en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay)

| First reading | A · peak and time | B · peak and time | B − A |
| --- | ---: | ---: | ---: |
| [0 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=0&magnify=2#replay) | 158.524 N · 3.69400 s | 156.814 N · 2.72400 s | −1.709 N |
| [500 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) | 158.418 N · 3.69450 s | 203.466 N · 2.93850 s | +45.048 N |

Differences use unrounded values. The first reading shifts which force samples are kept. Commands, the 2 ms control loop, the 250 µs simulation step and the hold test stay fixed. Both insertions finish too shallow.

[![B’s wall load every 250 µs. Circles and diamonds show the two 2 ms recording schedules.](trace-en.svg)](window.csv)

B reads **111.152 N**, **203.466 N**, then **48.915 N** in three successive physics steps. The white line joins computed samples. Circles start at 0 µs and diamonds at 500 µs. The table on the right covers the full four seconds, so the 0 µs maximum can fall outside the plotted interval.

- **Separate times** reconstructs one pose per controller. [Both at B](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&sync=b&magnify=2#replay) instead shows A at 2.93850 s too. Its instantaneous load is 117.295 N. The two peak fields keep their original time stamps.
- [First contact](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=first&phase=500&magnify=2#replay) selects the first strictly positive recorded normal load. Both branches follow the same motion until 2.300 s. [Retry contact](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=en&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=retry&phase=1500&magnify=2#replay) starts looking at 2.460 s, when reinsertion begins. These are observation times. Touch may begin between recorded samples.
- **Slow replay** steps through the available interval up to 8 ms on either side. The short plots share a vertical scale and cover ±8 ms around each anchor. Dots mark retained readings. The solid cursor follows the pose. Select the signed time button to return to the event. The red ring shows the strongest contact point in the cutaway. Wall load sums the normal forces across all plug–wall contacts.
- **Starting times · CSV** saves a row for every possible start at the selected period and horizon. **Both poses · JSON** saves run and model identifiers, the selection, force and position data for each displayed pose, and a replay URL. Rows with no positive reading have an empty event time and no event pose. You can still align both views to the other controller when it has a reading.

At the 1,500 µs start, the first recorded retry load occurs at 2.70550 s on A and 2.70350 s on B. The displayed time difference is **−2.00 ms** (B minus A). This is a difference between two recorded samples. The 2 ms recording interval limits the timing inference.

## What was checked

We paired the [primary evaluations](../../../web/public/lab/shapes/data/runs.csv) with a live wrist signal by socket geometry, clearance, signed offset, seed and demonstration path. Each pair compares joints alone with joints plus wrist information. There are 54 physical settings × 3 training seeds × 2 demonstration paths = **324 pairs**. Training seeds repeat physical settings. The eight starts reuse the same motions.

A reversal requires a strictly positive and a strictly negative B − A across the eight starts. Ties alone do not count. **One of 162 pairs trained on straight demonstrations and none of 162 trained on probing demonstrations** met this condition. The example was chosen after inspecting these data. This is an illustration of recording sensitivity. It provides no estimate of field failure rates or hardware limits.

The [verification script](../../../web/verify-peak-pairs.js) loads the published weights, regenerates the observations and runs MuJoCo 4.1.0 WebAssembly. For every 2 ms start it compares the peak and its earliest time with the independent [native table](../evidence/phases.csv). For each positive event it restores the entire integration state at the preceding control tick and steps forward to the requested sample. It checks the wall and wrist readings against the original in-memory trajectory.

| Check | Result |
| --- | ---: |
| Recorded peak values and times | 648 runs × 8 starts = 5,184 |
| Largest absolute peak discrepancy from native | 0.000004632 N |
| Peak time mismatches / A–B order mismatches | 0 / 0 |
| Verified event poses, counting repeated times | 14,063 |
| Missing peak / first / retry events | 248 / 248 / 993 |
| Maximum wall / wrist load difference after restoring the state | 0 N / 0 N |

The 14,063 checks and 1,489 absent events account for the 15,552 combinations of recording and event. Event windows end before 4.000 s, or before 3.998 s when omitting the final 2 ms. Equal positive peaks use the earliest recorded time. With no positive sample, the maximum is zero and its time is undefined.

[Paired results](pairs.csv) · [Eight starts](example.csv) · [65 physics samples](window.csv) · [Environment and input hashes](check.json) · [Original experimental design](../../fr3-shapes-design.md)

## Reproduce

Run these commands at the repository root. The reference run used Node 25.4.0 on macOS arm64. The output directory should be new. Floating-point results can vary slightly across runtimes.

```sh
npm --prefix web ci --ignore-scripts
node --test web/fr3-clock.test.js web/fr3-comparison.test.js
node web/verify-peak-pairs.js /tmp/fr3-peak-check
node docs/fr3-recording/peaks/figure.mjs --check
```

The last command checks the three figures against the archived CSV files. To re-create them, omit `--check`. For interactive checks use a built site with Playwright available to Node. Run `python3 scripts/build_cable_site.py _site` and serve it with `python3 -m http.server 8080 --bind 127.0.0.1 --directory _site`. In another terminal run the following.

```sh
node web/check-peak-pairs.cjs http://127.0.0.1:8080/ --matrix
```

Set `LAB_BROWSER` to `chromium`, `firefox` or `webkit`. The matrix uses three languages, two themes and four viewport widths. To capture the views, place a destination folder between the URL and `--matrix`. The README images use the dark 1,440 px Chromium captures, encoded as lossless WebP.

## 한국어

[0 µs에서 시작](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=0&magnify=2#replay) · [500 µs에서 시작](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [첫 접촉](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=first&phase=500&magnify=2#replay) · [재삽입 접촉 · 1,500 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=retry&phase=1500&magnify=2#replay)

[![B의 하중 파형. 원은 0 µs부터, 마름모는 500 µs부터 2 ms마다 기록한 값입니다.](trace-ko.svg)](window.csv)

**개별 시각**에서는 A와 B의 최대 하중이 서로 다른 순간에 발생해도 각각의 접촉 자세를 볼 수 있습니다. [B 시각에 맞춤](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&sync=b&magnify=2#replay)에서는 두 화면 모두 2.93850초로 이동합니다. 왼쪽의 117.295 N은 그 순간 A의 하중입니다. A가 기록한 최대 하중은 3.69450초의 158.418 N입니다.

벽면 하중은 모든 접촉점에서 벽에 수직으로 작용하는 힘의 합입니다. 붉은 고리는 그중 힘이 가장 큰 접촉점을 표시합니다. 첫 접촉은 하중이 0 N을 넘은 첫 기록이며, 재삽입 접촉은 2.460초부터 같은 기준을 적용합니다. **느린 재생**은 선택한 시각 앞뒤 최대 8 ms를 물리 계산 단위로 보여줍니다. 시간 차이 버튼을 누르면 기준 시각으로 돌아갑니다.

검토한 324쌍 중 한 쌍에서 기록 시작 시점에 따라 최대 하중 순서가 뒤집혔습니다. 두 제어기 모두 삽입 깊이가 부족했습니다. 기존 기록을 살펴본 뒤 고른 사례이므로 실제 장비의 성능으로 일반화할 수 없습니다. [전체 결과](pairs.csv) · [재현 명령](#reproduce)

## 日本語

[0 µs から記録](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=0&magnify=2#replay) · [500 µs から記録](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [最初の接触](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=first&phase=500&magnify=2#replay) · [再挿入時の接触 · 1,500 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=retry&phase=1500&magnify=2#replay)

[![B の荷重波形。丸は 0 µs、ひし形は 500 µs から 2 ms ごとに記録した値です。](trace-ja.svg)](window.csv)

**個別に表示** では、最大荷重に達する時刻が違っていても、それぞれの瞬間の姿勢を並べて確認できます。[B に合わせる](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&sync=b&magnify=2#replay)を選ぶと、両方とも 2.93850 秒に移動します。左の 117.295 N はその瞬間の A の荷重です。A の記録上の最大値は 3.69450 秒の 158.418 N です。

壁面荷重は、すべての接触点で壁に垂直に働く力の合計です。赤い輪は最も強く当たっている点を示します。最初の接触は、壁面荷重が初めて 0 N を超えた記録です。再挿入時の接触は 2.460 秒以降を対象にします。**スロー再生** で基準時刻の前後最大 8 ms を確認できます。時間差を示すボタンで基準時刻に戻れます。

調べた 324 組のうち、記録開始時刻によって最大荷重の大小が逆転したのは 1 組でした。両方とも挿入深さが不足しました。全結果を確認した後で選んだ例であり、実機の性能には一般化できません。[全結果](pairs.csv) · [再現手順](#reproduce)
