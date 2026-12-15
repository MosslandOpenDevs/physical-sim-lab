# G1 · 08 · Does the timing of a disturbance matter?

Design · 주 평가 설계 · 主評価の設計

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?mode=duration&a=0&ms=862) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/g1-balance.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=balance)

## English

### Does the timing of a disturbance matter?

Apply a horizontal impulse at 16 points in a walking cycle. For each direction and magnitude, compare a 100 ms pulse with a 200 ms pulse at half the force.

With 100 ms pulses, 35 of 128 groups contained both falls and upright finishes. Lengthening the pulse prevented 61 falls and introduced 36 across 2,048 pairs.

The phase belongs to the policy clock. A finish above the height cutoff does not imply a return to the original path.

## 한국어

### 걷는 도중 언제 외란이 가해지는지가 중요할까?

보행 한 주기의 16개 시점에서 수평 충격량을 가했다. 방향과 충격량을 맞춘 뒤 100 ms 동안 가한 힘을 절반으로 낮춰 200 ms 동안 가한 경우와 비교했다.

100 ms 조건에서 128개 집단 중 35개는 시점에 따라 낙상 여부가 달랐다. 2,048쌍에서 시간을 늘리자 61건은 낙상을 피했고 36건은 새로 넘어졌다.

위상은 제어기 내부 시계를 따른다. 끝까지 높이 기준을 지켜도 원래 경로로 돌아왔다고 단정할 수 없다.

## 日本語

### 歩行中のどの時点で外乱を受けるかは重要か

歩行周期の16時点で水平方向に力を加えた。方向と力積をそろえ、100 msの場合と力を半分にして200 msに延ばした場合を比べた。

100 msでは128群のうち35群で、外乱の時点によって転倒の有無が変わった。2,048組で時間を延ばすと61件で転倒を免れ、36件で新たに転倒した。

位相は制御器の内部時計で決まる。最後まで高さの基準を満たしても、元の経路に戻ったとは限らない。

## 실험 설계 기록

12개 관절을 구동하는 32.1069 kg 모델에서 8초간 +X 방향 1.00 m/s를 명령했다. 정책 주기는 20 ms, 물리 간격은 2 ms다. 주 평가표를 만들기 전에 2.400~3.150초의 16개 시점, 수평 방향 16개, 충격량 4~32 N·s의 8단계를 정했다. 두 지속 시간에 4,096건과 외란 없는 기준 한 건을 별도로 관찰했다.

수평 충격량을 추정할 때 전체 질량과 골반 속도 변화의 곱을 기준으로 삼았다. 역동역학 잔차를 이용한 관찰기에는 접촉 판정, 접촉력, 정답 외력, 무외란 기준 궤적을 제공하지 않았다. 100 ms 구간에서 추정 오차 중앙값은 기준 4.862 N·s, 전체 정밀도의 잔차 방식 0.009 N·s였다. 추정값은 보행 정책을 바꾸는 데 쓰지 않았다.
