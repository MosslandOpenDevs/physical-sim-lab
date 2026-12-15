# FR3 · 01 · Does training on several time steps help?

Design · 주 평가 설계 · 主評価の設計

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?a=Fusion&b=FusionMix) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/fr3-transfer.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=transfer)

## English

### Does training on several time steps help?

Keep the 25 readings and correction rule fixed. Train on 2 ms alone or mix 2, 1 and 0.5 ms. Test both on the same 1,024 fixtures at 0.25 ms.

With joint and wrist inputs, 6 insertions held for the final 200 ms after fixed-step training and 512 after mixed training. Five held under both.

Checkpoint selection used 2 ms validation data for both groups. The test changes the numerical setting within one simulator.

## 한국어

### 학습할 때 계산 간격을 섞으면 도움이 될까?

관측 25개와 보정 규칙을 고정하고 2 ms로만 학습한 모델과 2·1·0.5 ms를 섞어 학습한 모델을 비교했다. 평가에는 두 모델 모두 같은 1,024개 조건과 0.25 ms를 썼다.

관절과 손목 신호를 함께 쓰면 마지막 200 ms 동안 안착을 유지한 경우가 고정 학습에서 6건, 혼합 학습에서 512건이었다. 두 모델 모두 유지한 경우는 5건이었다.

두 집단 모두 2 ms 검증 자료로 가중치를 골랐다. 이 결과의 범위는 한 시뮬레이터 안에서 계산 간격을 바꾼 경우까지다.

## 日本語

### 計算の刻み幅を変えて学習するとどうなるか

25回の観測と補正方法を固定し、2 msだけで学習する場合と、2・1・0.5 msを混ぜる場合を比べた。評価は共通の1,024条件で、刻み幅を0.25 msとした。

関節と手首の両方の信号を使うと、最後の200 msにわたって挿入状態を維持できたのは固定条件で6件、混合条件で512件だった。両方で維持できたのは5件だった。

どちらも2 msの検証データで重みを選んだ。同一のシミュレータ内で数値計算の条件を変えた結果である。

## 실험 설계 기록

기존 탐색 실험을 보고 후속 비교를 설계했다. 새 평가표를 산출하기 전에 주 비교 대상을 정했다. 측정은 힘의 크기와 관계없이 1.880초부터 2.120초까지 10 ms마다 진행했다. 손목의 힘과 토크 6채널, 일곱 관절의 목표 추종 오차와 각속도 14채널, 두 신호를 합한 20채널을 비교했다. 모델에 한쪽 틈새를 알려 주고 실제 위치 오차와 적분 간격은 숨겼다.

훈련 위치 4,608개와 검증 위치 576개를 사용했다. 2 ms 고정 검증 창은 고정 학습의 분포와 더 가깝다. 평가에서는 두 축의 위치를 각각 16개로 나누고 한쪽 틈새 0.375·0.750 mm, 접촉 시정수 13·23 ms를 교차했다. 세 시드의 평균 보정과 시드별 결과를 구분했다. 0.25 ms에서 혼합 학습만 유지한 경우는 507건, 고정 학습만 유지한 경우는 1건이었다.
