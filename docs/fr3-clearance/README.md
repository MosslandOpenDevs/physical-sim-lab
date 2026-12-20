# FR3 · What does a stale wrist reading change?

[Live comparison](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?case=11) · [48 trials](../../web/public/lab/shapes/pilot/runs.csv) · [384 peak readings](../../web/public/lab/shapes/pilot/phases.csv) · [144 clock rows](../../web/public/lab/shapes/pilot/clocks.csv) · [한국어](#한국어) · [日本語](#日本語)

[![Two simulated FR3 insertions. The live wrist clears the wall and the frozen wrist interferes with it.](en.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?case=11)

## Results

Twelve fixtures combine three socket families, two wall-normal clearances (0.55 and 0.85 mm), two horizontal offsets (±1.6 mm) and zero transverse offset. The four runs within each fixture use the same simulated state at 2.300 s. Each of the two frozen models is run with fresh wrist readings and with a stale final 50 ms. The joints-only model cannot see this intervention, yielding 12 identical pairs. Its repeats check the simulator and do not add independent evidence.

| Fixture | X (mm) | Clearance (mm) | Joints only | Live wrist | Frozen wrist |
|---|---:|---:|---|---|---|
| [Square](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?case=0) | −1.6 | 0.55 | Shallow | Shallow | Held |
| [Square](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?case=2) | −1.6 | 0.85 | Shallow | Interference | Held |
| [Diamond](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?case=7&mode=live) | +1.6 | 0.85 | Held | Interference | Interference |
| [Skew](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?case=11) | +1.6 | 0.85 | Shallow | Held | Interference |

These are all fixtures with at least one hold. The other eight never held. With live input, adding the wrist gained one hold and lost one. With frozen input it gained two and lost one. Comparing the two wrist conditions directly, two square fixtures gained holds and one skew fixture lost a hold. A change of command can help by chance in this small, deliberately constrained pilot. No conclusion about fault tolerance follows from the totals.

In the skew case the live correction was (−1.684, +0.741) mm. Repeating the last wrist reading gave (−0.277, +0.509) mm. The plug reached 24.21 mm depth but had −0.056 mm signed clearance. Depth alone cannot identify a successful insertion.

## Three clocks

| Physics step | Command updates | Holds / 12, joints | Live wrist | Frozen wrist |
|---:|---:|---:|---:|---:|
| 250 µs | 2 ms | 1 | 1 | 2 |
| 250 µs | 1 ms | 1 | 1 | 2 |
| 500 µs | 2 ms | 1 | 0 | 1 |

The 3D player integrates the first row. The table below it uses separate native runs at each setting with a 2 ms logger starting at zero. The 1 ms branch inserts the midpoint of successive joint targets, updates bias compensation at each command and keeps the original knots and sensor window. This changes the actuator input between knots. The model still predicts one correction per trial. In that branch four failure labels changed without changing which trials held. At 500 µs the frozen square at 0.55 mm and the live skew at 0.85 mm lost their holds. The first 48 clock rows rerun the baseline and are checked against runs.csv.

[Shift recording by 1,750 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?case=10&mode=live&phase=1750) on the skew fixture at −1.6 mm and 0.85 mm. At zero, the maximum recorded wall loads for joints and live wrist are 156.739 and 156.704 N. At 1,750 µs they are 156.190 and 156.305 N. This is the only strict reversal in the 12 joints-versus-live pairs. The difference is small. Both fail. Each offset reads every eighth sample of the same 250 µs trajectory. The pose slider and instantaneous gap still use the 2 ms grid. No load is assigned to the terminal pose.

## Method

We reused the [held-out socket models](../fr3-shapes.md), straight demonstrations, seed 17 and probing at evaluation. No refit. Before scoring, the script checks all four inner faces from actual MuJoCo geometry, including wall half-width and projected plug width. It regenerates the 25 observations at 10 ms intervals. For the fault it repeats the 2,070 ms sample in the six wrist channels at 2,080 through 2,120 ms. Joint inputs and physical contacts remain live. A hold requires depth ≥24 mm and nonnegative signed clearance in all 101 samples from 3.8 through 4.0 seconds. This is a simulation, with one training seed and no hardware measurements.

Using the [original Python environment](../fr3-shapes.md) and installed web dependencies, run from the repository root. The first two commands regenerate the three CSVs in place.

```sh
python scripts/fr3_clearance.py
python scripts/fr3_clearance_clocks.py
node --test web/clearance.test.js
node web/check-clearance.cjs http://127.0.0.1:46501/
```

The last command uses Playwright and a locally served build. The Node test checks every pose verdict and all peak times against native results, with a 0.02 N peak tolerance. The original benchmark scores and model weights are unchanged.

## 한국어

[손목 신호 비교](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ko&case=11)에서 정상 입력과 마지막 50ms의 손목 측정값이 고정된 경우를 비교합니다. 평행사변형 소켓에서 고정 시 삽입 깊이는 24.21mm였지만 벽면과 0.056mm 겹쳐 실패했습니다. 정사각형 두 조건에서는 반대로 실패가 성공으로 바뀌었습니다. 시드 한 개로 수행한 예비 실험이므로 센서 고정이 유리하다고 일반화할 수 없습니다.

위쪽 3D는 물리 계산 간격 250µs, 명령 갱신 간격 2ms를 사용합니다. 기록 시작점을 바꾸면 관측한 최대 하중만 달라집니다. 아래 표는 물리 계산이나 명령 갱신 간격을 바꿔 새로 실행한 결과입니다.

## 日本語

[手首の信号を比較](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ja&case=11)では、正常時と最後の50 msだけ手首の測定値を固定した場合を比べます。平行四辺形のソケットでは固定時に深さ24.21 mmに達しても、壁と0.056 mm干渉して失敗しました。正方形の2条件では逆に成功に転じました。学習シードが1つの予備実験であり、信号の固定が有利だとは結論づけられません。

上の3Dは物理刻み250 µs、指令更新周期2 msです。記録開始時刻だけを変えても動作は変わりません。下の表は物理刻みや指令更新周期を変えて再計算した結果です。
