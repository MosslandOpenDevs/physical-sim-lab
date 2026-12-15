# G1 · 15 · Can one rounding change flip a boundary case?

Exploratory · 추가 탐색 · 追加の探索

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?probeMs=34&neighbour=-1#precision) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/g1-clocks.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks)

## English

### Can one rounding change flip a boundary case?

At one of 283 controller updates, replace one positive floating-point value with its next lower or higher neighbour. Restart from the same state for each trial.

The lower and higher replacements changed 46 and 40 final verdicts in Chrome, and 61 and 59 in WebKit, each out of 283.

All 1,132 replays concern one selected case. The counts cannot estimate how often rounding changes outcomes in general.

## 한국어

### 한 번의 반올림 차이가 경계 사례의 판정을 바꿀까?

제어 갱신 시점 283개 중 한 곳에서 양의 부동소수점 값 하나를 바로 아래나 위의 이웃 값으로 바꿨다. 매번 같은 초기 상태에서 다시 시작했다.

각각 283건 중 아래·위 값으로 바꿨을 때 최종 판정이 변한 횟수는 Chrome에서 46·40건, WebKit에서 61·59건이었다.

1,132회 모두 사후에 고른 한 사례의 반복이다. 이 횟수로 일반적인 반올림 영향의 빈도를 추정할 수 없다.

## 日本語

### 一度の丸めの違いで境界事例の判定が変わるか

283回の制御更新のうち一つを選び、正の浮動小数点数をすぐ下かすぐ上の隣接値に置き換えた。毎回同じ初期状態からやり直した。

それぞれ283件のうち、下・上の値で最終判定が変わった件数はChromeで46・40件、WebKitで61・59件だった。

1,132回はすべて、後から選んだ一つの事例の繰り返しである。丸めによって結果が変わる一般的な頻度は推定できない。

## 실험 설계 기록

위치·방향 1947번, 하중 4번, 물리 0.5 ms, 제어 2 ms 조건에서 네이티브와 Node의 판정이 갈린 뒤 시작한 탐색이다. 34 ms에 두 브라우저의 자세 토크가 처음 달라졌다. 하중 자세를 복원하는 계산에서 회전 행렬 성분 두 개로 구한 길이 하나만 IEEE 754 배정밀도 이웃 값으로 바꿨다.

34~598 ms의 283개 갱신 시점에 각각 아래·위 두 방향을 적용했다. 각 브라우저 안에서 조작하지 않은 기준 궤적과 비교했다. 1,132회는 발목 주기 연구의 869,568건에 합산하지 않는다. 이 검사는 어떤 구현을 물리적 참값으로 택할지 결정하지 않는다.
