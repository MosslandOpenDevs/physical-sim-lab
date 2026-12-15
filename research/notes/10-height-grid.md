# G1 · 10 · Can two footholds look identical to the sensor?

Exploratory · 추가 탐색 · 追加の探索

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?pitch=10#scan) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/g1-foothold.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold)

## English

### Can two footholds look identical to the sensor?

Compare 40, 20 and 10 mm scan spacing within the same field of view. Interpolate every grid to 25 by 13 before adding five motion features.

At sites 489 and 505 the same 28 height readings accompanied support in 3 of 48 drops at one site and 48 of 48 at the other.

This pair was picked for its large difference. The grid comparison uses all 2,588 placements and the same network width.

## 한국어

### 센서에 똑같이 보이는 두 발판의 결과도 같을까?

같은 시야에서 높이를 40·20·10 mm 간격으로 읽었다. 모든 격자를 25×13으로 보간하고 착지 상태 다섯 가지를 더했다.

489번과 505번 지점에서 높이 28개가 같았지만, 한쪽은 낙하 48건 중 3건만 지지됐고 다른 쪽은 48건 모두 지지됐다.

이 두 지점은 차이가 커서 사후에 골랐다. 격자 비교에는 2,588개 위치·방향 전부와 같은 너비의 신경망을 사용했다.

## 日本語

### センサーには同じに見える二つの足場で、結果も同じになるか

同じ視野の中で高さを40・20・10 mm間隔で測った。どの格子も25×13に補間し、着地時の状態量を五つ加えた。

地点489と505では高さの観測値28個が一致した。それでも一方は48回中3回しか支持されず、もう一方は48回すべてで支持された。

この2地点は差が大きかったため後から選んだ。格子の評価には全2,588配置と同じ幅のネットワークを使った。

## 실험 설계 기록

두 계산 간격의 낙하 결과와 초기 예측을 확인한 뒤 공간 해상도 영향을 조사했다. 240×120 mm 시야를 7×4, 13×7, 25×13으로 나눴다. 실제로 측정하는 높이 수는 28·91·325개다. 보간은 입력 크기를 맞추기 위해서만 사용했다.

동일한 330차원 입력과 128·128·64개 은닉 유닛을 썼다. 훈련 122,880개, 검증 6,144개, 시드 1731·17·37, 30 에포크로 고정했다. 2 ms 지지 판정에서 중심을 맞췄을 때 평균 브라이어 점수는 간격이 좁아지는 순서로 0.06167, 0.04982, 0.04856이었다. 브라이어 점수는 예측 확률과 실제 이진 결과 사이의 제곱 오차 평균으로, 작을수록 좋다.
