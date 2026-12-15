# G1 · 14 · Can the last two milliseconds reverse the ranking?

Exploratory · 추가 탐색 · 追加の探索

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?value=598#grid) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/g1-clocks.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks)

## English

### Can the last two milliseconds reverse the ranking?

Keep the same trajectories and move only the observation time. A updates torque every 2 ms and B every 0.25 ms. Both use a 0.25 ms physics step.

At 598 ms A had 50 more supports. At 600 ms B had 84 more. The original primary endpoint remains 600 ms.

The 21 readings from 560 to 600 ms belong to the same trajectory. They show sensitivity to the observation rule.

## 한국어

### 마지막 2 ms 사이에 순서가 뒤집힐까?

같은 궤적에서 판정을 읽는 시각만 옮겼다. A의 토크 갱신 주기는 2 ms, B는 0.25 ms다. 둘 다 0.25 ms마다 물리를 계산했다.

598 ms에서는 A가 50건 더 지지됐고, 600 ms에서는 B가 84건 더 지지됐다. 원래 주 평가 시각은 600 ms로 유지했다.

560~600 ms의 21개 측정값은 한 궤적에서 읽었다. 관찰 규칙에 대한 민감도를 보여 준다.

## 日本語

### 最後の2 msで順位が逆転するか

同じ軌跡を使い、判定を読む時点だけを動かした。トルクの更新周期はAが2 ms、Bが0.25 msで、どちらも物理計算は0.25 ms刻みとした。

598 msではAの支持数が50件多く、600 msではBが84件多かった。主評価の時点は当初の600 msに据え置いた。

560〜600 msの21回の観測は同じ軌跡から取っている。観測規則に対する感度を示す結果である。

## 실험 설계 기록

접촉점의 삼각형 넓이가 판정에 미치는 영향을 확인한 뒤 종료 시각을 바꿔 보았다. 조건 일곱 가지에서 560~600 ms를 2 ms 간격으로 읽고 7개 실패 비트를 저장했다. 관절 한계 도달과 최대 변위는 각 판정 시점까지의 이력을 포함했다.

598 ms에는 A에서만 885건, B에서만 835건이 지지됐다. 600 ms에는 각각 828건, 912건이었다. 21개 시점 중 11개 이상 또는 모두 지지된 조건도 따로 집계했다. 이 보조 규칙은 관찰 창의 영향을 살펴보기 위한 것이며 주 평가 기준은 그대로 남겼다.
