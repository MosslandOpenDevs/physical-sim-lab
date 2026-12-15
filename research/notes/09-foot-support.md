# G1 · 09 · What keeps a foot supported on an edge?

Follow-up · 후속 실험 · 追試

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?mode=ankle&a=2584&d=2&metric=pitch&ms=600) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/g1-foothold.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold)

## English

### What keeps a foot supported on an edge?

Cross locked or feedback-controlled ankles with the restoring torque of a virtual load switched on or off. Match all 124,224 drops per combination and step size.

At 2 ms with restoring torque, ankle feedback gained 16,258 supports and lost 4,853 compared with the locked ankle. Without that torque the counts looked very different.

The model isolates one foot and a virtual load. Support at 600 ms is a local outcome, not a walking success rate.

## 한국어

### 발판 가장자리에서 발을 지탱하는 것은 무엇일까?

발목을 고정하거나 피드백으로 제어하고 가상 하중의 복원 토크를 켜거나 껐다. 각 조합과 계산 간격에 동일한 124,224개 낙하 조건을 적용했다.

2 ms에서 복원 토크를 켠 채 고정 발목을 피드백 제어로 바꾸자 16,258건이 지지를 얻고 4,853건이 잃었다. 토크를 끄면 수치가 크게 달라졌다.

한쪽 발과 가상 하중을 분리해 실험했다. 600 ms 시점의 지지 여부만으로 보행 성공률을 추정할 수는 없다.

## 日本語

### 足場の端で足を支えるのは何か

足首の固定とフィードバック制御に、仮想荷重の復元トルクの有無を組み合わせた。各組み合わせと計算刻みで同じ124,224条件を試した。

2 msで復元トルクを有効にしたまま固定からフィードバック制御に変えると、16,258件で新たに支持され、4,853件で支持を失った。復元トルクを切ると結果は大きく変わった。

片足と仮想荷重を切り出したモデルを使った。600 ms時点の支持判定から歩行成功率を推定することはできない。

## 실험 설계 기록

예비 낙하를 확인한 뒤 본 실험 범위를 정했다. 왼쪽 발목의 두 관절과 180×70 mm 평평한 밑창, 질량 17.5~52.5 kg의 가상 하중을 사용했다. 일곱 지형에서 위치·방향 2,588개와 하중·마찰·힘 조합 48개를 맞췄다. 네 모드와 2·1 ms를 합쳐 993,792회의 낙하를 계산했다.

발목 한계 도달, 밑창과 하중 기울기, 첫 접촉 이후의 평면 변위, 지지점의 수평 삼각형 넓이를 따로 기록했다. 2 ms에서 복원 토크를 끄면 고정 33,107건, 발목 피드백 1,291건이 지지됐다. 복원 토크를 켜면 41,304건과 52,709건이었다. 각 수치는 같은 124,224개 조건을 분모로 쓴다.
