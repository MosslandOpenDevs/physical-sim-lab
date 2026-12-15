# G1 · 12 · Does the sampling unit change the ranking?

Exploratory · 추가 탐색 · 追加の探索

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?center=0&outer=100&region=terrains#mix) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/g1-foothold.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=foothold)

## English

### Does the sampling unit change the ranking?

Keep the 16 largest scan offsets and all predictions. Weight every placement equally, then give each of the seven terrains equal weight.

At a 2 ms step, 40 mm spacing had the lowest Brier score per placement at 0.08530. With equal terrain weights, 20 mm spacing led at 0.07043.

These scores answer different questions. Leaving out one shared load at a time is a sensitivity check.

## 한국어

### 평균을 내는 단위를 바꾸면 순위도 달라질까?

가장 바깥쪽 위치 오차 16개와 전체 예측을 고정했다. 모든 지점을 같은 비중으로 셌을 때와 일곱 지형에 같은 비중을 줬을 때를 비교했다.

2 ms 조건에서 지점마다 같은 비중을 주면 40 mm 격자가 0.08530으로, 지형마다 같은 비중을 주면 20 mm 격자가 0.07043으로 가장 낮은 브라이어 점수를 기록했다.

두 점수는 평가 대상의 비중이 다르다. 공통 하중을 하나씩 빼는 계산은 결과의 민감도를 살펴보기 위한 것이다.

## 日本語

### 平均を取る単位を変えると順位も変わるか

外周の16通りのずれと全予測を固定した。各配置を均等に数える場合と、7地形を同じ比重で扱う場合を比べた。

2 msの条件で配置を均等にすると、40 mm格子のブライアスコアが0.08530で最小だった。地形を均等にすると20 mm格子が0.07043で最小だった。

二つの集計では評価対象の比重が違う。共通の荷重を一つずつ除く計算で感度も調べた。

## 실험 설계 기록

20 mm 테두리에서 지점마다 같은 비중을 주면 40 mm 격자의 점수는 0.08530, 20 mm 격자의 점수는 0.08551이었다. 이 차이가 작아 가중치에 따라 순위가 달라지는지 살폈다. 지형별 동일 가중치는 지형에 각각 1/7을 준 뒤, 해당 지형 안에서만 각 지점의 가중치를 같게 나눈다.

중앙·10 mm·20 mm 그룹의 비중을 조절하고 동일한 하중 하나를 양쪽 집단에서 함께 제외하는 계산을 48번 반복했다. 이때 얻은 최솟값과 최댓값은 가중치와 표본 구성에 따른 민감도를 나타낸다. 통계적 신뢰구간으로 해석할 수 없다.
