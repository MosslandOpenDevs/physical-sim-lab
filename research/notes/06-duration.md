# FR3 · 06 · When does the model ranking reverse?

Exploratory · 추가 탐색 · 追加の探索

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?scanMs=80#duration) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/fr3-wrist.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist)

## English

### When does the model ranking reverse?

Freeze the last 0 to 12 readings in 10 ms increments. Reuse the two outage-trained models and all three seeds without further fitting.

The MLP held more often at 50 ms for every seed. At 60 ms the winner depended on the seed. From 70 to 120 ms the transformer held more often for every seed.

The same fixtures recur across durations. These points do not establish a universal crossover time.

## 한국어

### 신호가 얼마나 오래 멈추면 두 모델의 순서가 바뀔까?

끝에서부터 표본 0~12개를 10 ms씩 늘려 가며 멈췄다. 정지 신호로 학습한 두 모델과 세 시드를 다시 학습하지 않고 사용했다.

50 ms에서는 세 시드 모두 MLP가 더 자주 안착을 유지했다. 60 ms에서는 시드마다 결과가 갈렸고, 70~120 ms에서는 세 시드 모두 트랜스포머가 앞섰다.

정지 길이마다 같은 조건을 반복했다. 이 결과만으로 다른 시스템에 적용할 전환 시점을 정할 수는 없다.

## 日本語

### 観測が何ミリ秒止まると順位が入れ替わるか

末尾の0〜12標本を10 ms刻みで停止させた。停止例を含めて学習した2モデルと3シードを再学習せずに使った。

50 msでは全シードでMLPの維持数が多かった。60 msではシードによって順位が変わり、70〜120 msでは全シードでトランスフォーマーの維持数が多かった。

各停止時間で同じ条件を繰り返した。他のシステムにも当てはまる切り替え時刻は、この結果だけでは決まらない。

## 실험 설계 기록

50 ms와 80 ms의 순서가 다른 것을 확인한 뒤 범위를 넓혔다. 0·50·80 ms는 앞선 기록을 썼고 나머지 열 가지 길이에서 61,440회의 재생을 추가했다. 적분 간격은 0.25 ms다. 각 시드에서 같은 위치의 성공과 실패가 바뀌는 양쪽 방향을 비교했다.

정지가 길수록 반드시 실패가 많아지지는 않았다. 시드 1731의 MLP에서는 90 ms에 197건, 100 ms에 217건을 유지했다. 정지 시작점을 바꾸면 마지막으로 유지하는 값도 달라지므로 두 상황의 입력은 서로 다르다.
