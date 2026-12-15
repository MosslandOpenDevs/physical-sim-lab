# G1 · 11 · Which grid works best if the scan is displaced?

Exploratory · 추가 탐색 · 追加の探索

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?pitch=10&dx=20&dy=20#alignment) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/g1-foothold.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold)

## English

### Which grid works best if the scan is displaced?

Move only the scan centre on a five-by-five grid. Reuse the nine fitted networks and the same support outcomes. Lower Brier scores mean smaller probability errors.

With perfect alignment the 10 mm grid scored best at 0.04856. Averaged equally over 25 shifts, the 20 mm grid scored best at 0.07598.

The 582,300 predictions reuse the foot drops. The chosen shifts have equal weight by design.

## 한국어

### 높이 측정 위치가 어긋나면 어떤 격자가 유리할까?

발은 그대로 두고 센서 중심만 5×5 격자로 옮겼다. 학습한 신경망 아홉 개와 기존 지지 결과를 사용했다. 브라이어 점수가 작을수록 예측 확률의 오차가 작다.

위치가 정확하면 10 mm 격자가 0.04856으로 가장 좋았다. 25개 이동량에 같은 가중치를 주면 20 mm 격자가 0.07598로 가장 좋았다.

예측 582,300건은 기존 낙하를 다시 사용했다. 이동량별 가중치는 분석을 위해 정했다.

## 日本語

### 計測位置がずれたときに有利な格子はどれか

足を固定し、センサーの中心だけを5×5の格子上で動かした。学習済みの9モデルと同じ支持結果を使った。ブライアスコアが小さいほど確率予測の誤差が小さい。

位置が合っているときは10 mm格子が0.04856で最も良かった。25通りのずれを等しく重み付けすると20 mm格子が0.07598で最も良かった。

582,300件の予測では既存の落下記録を再利用した。各ずれの重みは分析のために設定した。

## 실험 설계 기록

중심이 맞는 경우의 점수와 두 예시를 본 뒤 위치 오차 비교를 설계했다. 전진축과 왼쪽 축에서 각각 −20·−10·0·+10·+20 mm를 적용했다. 25개 위치 오차, 2,588개 배치, 간격 세 가지와 시드 세 가지를 곱했다. 발의 위치와 진행 방향, 낙하의 초기 상태는 바뀌지 않았다.

두 축 오차 중 절댓값이 큰 쪽을 기준으로 중앙 한 점, 10 mm 테두리 8개, 20 mm 테두리 16개를 구분했다. 2 ms에서 지점별 가중치를 같게 둔 결과다. 실제 장치의 정렬 오차 분포를 측정한 자료는 없다.
