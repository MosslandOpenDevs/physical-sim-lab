# FR3 · 04 · How much does a micrometre change the score?

Exploratory · 추가 탐색 · 追加の探索

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?um=50#sensitivity) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/fr3-step.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=step)

## English

### How much does a micrometre change the score?

Re-score the same trajectories at ten clearance thresholds. Keep the 24 mm depth requirement and all 101 checks over the final 200 ms.

For seed 1731, allowing 1 µm of overlap added 33 holds with one flow call and 19 with sixteen. Requiring 1 µm of clearance removed one and zero.

Only the scoring boundary moved. The original zero threshold, the forces and the motions stayed fixed.

## 한국어

### 벽 여유 기준 1 µm가 점수를 얼마나 바꿀까?

같은 궤적에 여유 기준 열 가지를 적용했다. 깊이 24 mm와 마지막 200 ms 동안의 101개 검사 시점은 고정했다.

시드 1731에서 1 µm까지 겹침을 허용하자 플로 모델을 한 번 호출할 때 33건, 열여섯 번 호출할 때 19건이 추가로 통과했다. 반대로 1 µm의 여유를 요구하면 각각 1건과 0건이 탈락했다.

다시 채점할 때만 경계를 옮겼다. 원래의 0 µm 기준과 힘, 궤적은 그대로 보존했다.

## 日本語

### 壁との隙間の基準を1 µm動かすと何が変わるか

同じ軌跡を10通りの隙間の基準で採点し直した。深さ24 mmと最後の200 msにおける101回の判定時刻は固定した。

シード1731で1 µmの重なりを許すと、フローの推論1回で33件、16回で19件が新たに成功した。逆に1 µmの隙間を求めると、それぞれ1件、0件が失敗に変わった。

動かしたのは再採点の境界だけで、元の0 µmという基準、荷重、軌跡はすべて保存している。

## 실험 설계 기록

두 구현의 일곱 불일치 사례를 교차 재생한 뒤 설계한 사후 분석이다. 기준은 −50, −10, −5, −1, 0, +1, +5, +10, +50, +100 µm다. 음수는 계산상 겹침을 허용하며 양수는 추가 여유를 요구한다.

각 구현이 계산한 명령으로 궤적을 재생하고 시간창에서 가장 작은 깊이와 여유를 보존했다. 시드 1731, 정상 신호, 0.25 ms 조건에서 +50 µm를 요구하면 한 번 호출한 모델이 391건, 열여섯 번 호출한 모델이 516건을 유지했다. 이 분석으로 물리적인 가공 공차를 정할 수 없다.
