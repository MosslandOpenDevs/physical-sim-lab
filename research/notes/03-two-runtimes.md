# FR3 · 03 · Can two implementations disagree on the same fixture?

Follow-up · 후속 실험 · 追試

[All notes](README.md) · [Experiment](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/#boundary) · [Method, commands and references](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/fr3-step.md) · [Data](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=step)

## English

### Can two implementations disagree on the same fixture?

Recompute the observation, correction and insertion in Python and in WebAssembly. Compare all 50,176 paired decisions, then exchange the two correction commands in each mismatch.

Seven hold decisions differed. With the same command, both implementations reached the same verdict in all seven cases.

Both paths use the same engine and robot model. A final fit and a continuous hold use different tests.

## 한국어

### 같은 조건에서 두 구현의 판정이 달라질까?

Python과 WebAssembly에서 관측부터 보정, 재삽입까지 각각 계산했다. 50,176쌍의 유지 판정을 대조한 후 차이가 난 경우 두 구현의 보정 명령을 서로 바꿔 재생했다.

안착 유지 판정이 7건 달랐다. 두 구현에 동일한 명령을 주면 7건 모두 판정이 일치했다.

두 구현은 물리 엔진과 로봇 모델을 공유한다. 마지막 한 시점의 안착과 일정 시간 동안의 안착 유지는 따로 판정했다.

## 日本語

### 同じ条件でも実装によって判定が変わるか

PythonとWebAssemblyで観測、補正、再挿入をそれぞれ計算した。50,176組の維持判定を照合し、食い違った例では両者の補正指令を入れ替えた。

維持判定は7件で異なった。同じ指令を与えると、7件すべてで両実装の判定が一致した。

両実装は物理エンジンとロボットモデルを共有する。最終時点の挿入状態と一定時間の維持は別々に判定した。

## 실험 설계 기록

이 검사는 2 ms 집계를 확인한 뒤 추가했다. 평가용 관측 창을 학습과 분리하고 0.25·2 ms에서 수집했다. 신호 정지 조건에서는 0부터 센 표본 20~24번을 19번의 값으로 대체했다. 고장 없는 0.25 ms 17,408쌍, 정지 조건 15,360쌍, 2 ms 17,408쌍을 대조했다.

두 구현이 자체 관측과 추론을 수행하는 비교에서 마지막 한 시점의 안착은 41·35·16건, 유지 판정은 3·3·1건 달랐다. 그 뒤 7건에서만 두 명령과 두 구현을 교차했다. 이 차이를 별도 엔진이나 실물의 정확도 차이로 일반화할 근거는 없다.
