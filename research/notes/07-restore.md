# FR3 · 07 · Which single reading should we restore?

Exploratory · 추가 탐색 · 追加の探索

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&restore=23&pair=1) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/fr3-wrist.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=wrist)

## English

### Which single reading should we restore?

After a 50 ms freeze, restore just one of five samples. Compare the highest pooling weight, the final sample and the expected score under a uniform choice.

In six training and seed combinations, the highest-weight rule always scored below the uniform expectation. Restoring the last sample also beat that rule every time.

Pooling weights combine encoded tokens. They cannot establish the causal effect of a raw reading.

## 한국어

### 멈춘 표본 중 하나만 복원한다면 무엇을 고를까?

50 ms 동안 멈춘 표본 다섯 개 중 하나만 복원했다. 풀링 가중치가 가장 큰 시점, 마지막 시점, 균등하게 하나를 고를 때의 기대 점수를 비교했다.

두 학습 방식과 세 시드의 여섯 조합 모두에서 최대 가중치 규칙은 균등 선택의 기대 점수보다 낮았다. 마지막 표본을 복원하는 방법도 여섯 번 모두 최대 가중치 규칙보다 좋았다.

풀링 가중치는 문맥이 반영된 토큰을 합칠 때 쓰인다. 이 값만으로 원래 측정값의 인과적 영향을 알 수는 없다.

## 日本語

### 停止した標本を一つだけ戻すなら、どれを選ぶか

50 msの停止区間にある5標本のうち一つだけを元に戻した。プーリング重みが最大の時点、最後の時点、一様に選んだときの期待値を比べた。

学習法2通りと3シードの全6組で、最大重みの規則は一様に選ぶ場合の期待値を下回った。最後の標本を戻す方法も全6組で最大重みの規則を上回った。

プーリング重みは文脈を含むトークンをまとめる係数であり、元の測定値の因果効果を示すものではない。

## 실험 설계 기록

예시 206번에서 2.110초의 값을 복원해 안착이 회복되는 것을 본 뒤 전 조건으로 범위를 넓혔다. 표본 20~24번을 19번 값으로 대체하고, 그중 하나만 원래 관측으로 되돌렸다. 그 뒤의 표본은 19번 값에 남겨 두었다. 센서가 계속 정상 동작하는 재연결과는 구분된다.

1,024개 위치, 복원 시각 5개, 학습 방식 2개, 시드 3개를 곱한 30,720건이다. 최대 가중치는 복원 전 float32 값으로 골랐으며 동률이면 이른 시각을 썼다. 다섯 결과를 모두 아는 경우의 최고 점수는 사후 상한으로만 기록했다.
