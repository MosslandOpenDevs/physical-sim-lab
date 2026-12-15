# G1 · 13 · How much does the torque update period matter?

Follow-up · 후속 실험 · 追試

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?a=6&b=5#grid) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/g1-clocks.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks)

## English

### How much does the torque update period matter?

Hold the physics step at 0.25 ms. Update both torques every 2 ms in A and at every physics step in B. Compare 124,224 matched initial conditions.

At 600 ms, 828 trials passed only in A and 912 only in B. A net difference of 84 hides 1,740 changed decisions.

The score depends on a contact-area rule and other limits. A shorter time step alone cannot establish physical accuracy.

## 한국어

### 토크 갱신 주기만 바꾸면 몇 건의 판정이 바뀔까?

물리 계산 간격을 0.25 ms로 고정했다. A에서는 토크 두 종류를 2 ms마다, B에서는 계산할 때마다 갱신했다. 같은 초기 조건 124,224쌍을 비교했다.

600 ms 시점에 A에서만 828건, B에서만 912건이 지지됐다. 합계는 84건 차이지만 실제로 판정이 바뀐 쌍은 1,740개다.

판정에는 접촉 면적과 여러 한계 조건이 들어간다. 계산 간격이 짧다는 사실만으로 물리적 정확성을 판단할 수 없다.

## 日本語

### トルクの更新周期だけを変えると何件の判定が変わるか

物理計算の刻み幅を0.25 msに固定した。Aでは2 msごとに、Bでは計算のたびに2種類のトルクを更新し、同じ初期条件124,224組を比べた。

600 ms時点でAだけが支持されたのは828件、Bだけは912件だった。合計の差は84件でも、判定の変わった組は1,740組ある。

判定には接触面積や複数の制限が関わる。刻み幅の短さだけでは物理的な正確さを判断できない。

## 실험 설계 기록

초기 발판 실험에서는 적분 간격과 제어 주기가 함께 바뀌었다. 두 효과를 분리하기 위해 발목 피드백과 하중 복원 토크를 모두 사용하는 조건으로 범위를 좁혔다. 적분 간격과 제어 주기를 ms 단위로 짝지어 2/2, 1/1, 1/2, 0.5/0.5, 0.5/2, 0.25/0.25, 0.25/2를 비교했다.

총 869,568건 중 248,448건은 이전 발판 연구와 공유한다. 제어기 출력은 다음 갱신까지 유지하고, 접촉력·최대 이동·관절 한계는 적분 시점마다 관찰했다. 0.25 ms 비교에서 지지 판정이 갈린 1,740쌍 중 1,724쌍은 접촉점 삼각형 넓이 조건만 달랐다.
