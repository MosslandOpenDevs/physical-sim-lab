# FR3 · 02 · What does one network call cost in missed insertions?

Design · 주 평가 설계 · 主評価の設計

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?a=Flow1&b=Flow16&x=2.64&y=0.24&c=0.4&t=14) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/fr3-step.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=step)

## English

### What does one network call cost in missed insertions?

Use the same flow model and wrist window for one or sixteen network calls. Score a continuous 200 ms hold across 1,024 conditions for each seed.

For seed 1731, one call held in 433 conditions and sixteen calls in 547. Only one call succeeded in 30 pairs. Only sixteen succeeded in 144.

One-call direct regression held in 638 conditions for this seed. The call count alone cannot predict total robot cycle time.

## 한국어

### 신경망을 한 번만 호출하면 어떤 안착을 놓칠까?

같은 플로 모델과 손목 관측을 사용해 한 번 호출한 경우와 열여섯 번 호출한 경우를 비교했다. 시드마다 1,024개 조건에서 200 ms 내내 안착했는지 평가했다.

시드 1731에서 한 번 호출하면 433건, 열여섯 번 호출하면 547건이 유지됐다. 한 번만 성공한 쌍은 30개, 열여섯 번만 성공한 쌍은 144개였다.

같은 시드에서 직접 회귀 모델은 한 번의 호출로 638건을 유지했다. 호출 횟수만으로 로봇의 전체 작업 시간을 알 수는 없다.

## 日本語

### 推論を1回にすると、どの挿入を逃すか

同じフローモデルと手首の観測列を使って推論を1回または16回行った。各シードで1,024条件を試し、最後の200 msにわたる挿入状態の維持を判定した。

シード1731では1回で433件、16回で547件が成功した。1回だけで成功したのは30組、16回だけで成功したのは144組だった。

同じシードで直接回帰を使うと、推論1回で638件が成功した。推論回数だけではロボットの作業時間全体は決まらない。

## 실험 설계 기록

기존 접촉 연구에서 손목 신호의 이점을 확인한 뒤 새 평가 조건을 정했다. 25×6 손목 관측과 벽 여유를 입력하고 직접 회귀, 플로 매칭, 평균 속도 모델, 방향 손실을 추가한 평균 속도 모델을 비교했다. 플로 매칭은 16회 추론 기준으로 선택한 가중치를 두 호출 방식에 공통으로 썼다. 시드 1731·17·37을 모두 남겼다.

각 축 −3.60~+3.60 mm를 0.48 mm 간격으로 나눠 16×16개 좌표를 만들고, 틈새 0.4·0.7 mm와 시정수 14·24 ms를 교차했다. 주 평가는 정상 신호와 0.25 ms 적분이다. 마지막 50 ms가 멈춘 조건과 2 ms 적분은 별도로 분석했다. 추론 계산 시간과 모델 초기화 시간을 구분했다.
