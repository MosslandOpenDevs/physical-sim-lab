# FR3 · 05 · Can training with frozen readings help?

Follow-up · 후속 실험 · 追試

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/fr3-wrist.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist)

## English

### Can training with frozen readings help?

Train the same MLP with or without simulated freezes. Hold the last five six-axis samples at the preceding value during evaluation.

For the three seeds, holds rose from 248, 130 and 134 to 595, 606 and 649 out of 1,024 at a 50 ms freeze.

The evaluation grid was already public. The augmentation models one kind of stale input.

## 한국어

### 멈춘 신호를 학습에 넣으면 도움이 될까?

같은 다층 퍼셉트론을 정상 데이터로만 학습하거나, 일부 신호를 멈춰 학습했다. 평가할 때는 마지막 다섯 표본의 여섯 축 모두를 정지 직전 값에 고정했다.

50 ms 정지 조건에서 시드별 안착 유지 수는 1,024건 중 248·130·134건에서 595·606·649건으로 늘었다.

기존에 공개한 평가 격자를 다시 사용했다. 신호가 오래된 값에 머무는 한 가지 상황을 모의했다.

## 日本語

### 観測値が止まる例を学習に加えると効果はあるか

同じ多層パーセプトロンを通常のデータだけで学習する場合と、一部を停止させて学習する場合を比べた。評価時は最後の5標本の6軸すべてを直前の値に固定した。

50 msの停止時に挿入状態を維持できたのは、各シード1,024件中248・130・134件から595・606・649件に増えた。

公開済みの評価格子を再利用した。ここで扱うのは古い値が続く一つの故障パターンである。

## 실험 설계 기록

이전 실험에서 직접 회귀 모델이 마지막 50 ms의 정지에 민감한 것을 본 뒤 설계했다. 훈련·검증·평가 위치를 각각 4,608·576·1,024개 재사용했다. MLP와 트랜스포머 각각에 정상 학습과 정지 신호 증강을 적용했다. 훈련 시 50% 확률로 연속 1~5개 표본을 정지시키고 정상 검증 창에서 가중치를 선택했다.

정상, 마지막 50 ms, 중간 70 ms, 마지막 80 ms의 네 상황을 세 시드에서 비교했다. 학습한 네 정책의 49,152건 외에 별도의 릿지 회귀 기준도 있다. 모델에는 정지 시작 시각과 누락 여부를 알려 주지 않았다. 중간 70 ms와 마지막 80 ms는 학습에서 사용한 최대 정지 시간을 넘는다.
