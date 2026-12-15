# Research roadmap · 연구 로드맵 · 研究計画

2026-12-15 · [Research & Reproducibility](README.md) · [Verification snapshot](aeb8c50/README.md)

## English

The first development cycle delivered a 780-pose Go2 challenge, held-out FR3 socket shapes, a searchable library of ten datasets and a 45-minute lesson. The priorities below are proposals. Each has a measurable stopping point and no fixed release date.

### 01 · Can a class reproduce a score?

The Go2 board already validates numeric controller files and reuses verified runs. Measure the cost of adding one submission to boards of 1, 10 and 50 controllers. Check that a fresh run and an incremental run agree on every score and tie.

Publish the environment fingerprint, cache behaviour, timings and any disagreements. Keep the published board reproducible from a clean checkout before expanding the queue.

### 02 · Does the G1 predictor transfer to unfamiliar terrain?

Hold out an entire terrain family at a time. Compare a simple baseline with the learned predictor using the same loads. Report Brier score, calibration and errors by surface, with both placement and terrain weighting.

Freeze the split and publish predictions and failures for every held-out family. Evaluate whole-body walking separately before drawing conclusions about gait.

### 03 · Can the FR3 result survive another sampling schedule?

Keep the insertion commands fixed. Evaluate unseen socket tolerances, sensor outages and recording offsets. Separate the effects of the physics step, control period and measurement interval.

Publish paired gains and losses, peak loads including failures and the cases where the ordering reverses. Keep the training and test split visible even if there is no gain.

### 04 · Can a new reader explain a failure?

The first check is an automated round trip from a link to a record and back. A proposed, consent-based pilot would ask five first-time readers to edit a setting, compare outcomes and share a reproducible link.

The proposed target is four of five completing the task without help in five minutes. No participant results have been collected. Report the points of confusion and repeat the task after revisions.

## 한국어

첫 개발 주기에는 Go2 780자세 챌린지, 학습에서 제외한 소켓 형상으로 평가하는 FR3 실험, 데이터 10종을 검색하는 자료실과 45분 실습을 공개했다. 아래 항목은 후속 연구 제안이다. 완료 기준을 먼저 정하고 출시일은 열어 뒀다.

### 01 · 수업에서 같은 점수를 다시 얻을 수 있을까?

Go2 순위표는 숫자로 구성된 제어기 파일을 검사하고 검증된 결과를 재사용한다. 제어기 1개·10개·50개를 등록한 상황에서 하나를 추가하는 비용을 측정한다. 전체를 새로 계산할 때와 변경분만 계산할 때 모든 점수와 동점 판정이 일치하는지 확인한다.

실행 환경 식별값과 캐시 사용 내역, 소요 시간, 불일치를 공개한다. 새로 받은 소스에서 공개 점수판을 복원할 수 있는지 확인한 뒤 처리 규모를 늘린다.

### 02 · 처음 보는 지형에서도 G1의 발 지지를 예측할 수 있을까?

한 번에 지형 한 종류를 통째로 학습에서 제외한다. 같은 하중을 적용해 단순 기준법과 학습 모델을 비교한다. 지점마다 같은 비중을 주는 방식과 지형마다 같은 비중을 주는 방식으로 브라이어 점수, 확률 보정 수준, 지형별 오차를 보고한다.

자료 분할 방식을 고정하고 제외한 모든 지형의 예측값과 실패 사례를 공개한다. 전신 보행에 관한 결론은 별도 보행 평가를 거친 뒤 내린다.

### 03 · 센서 기록 시각이 달라져도 FR3 실험 결과가 유지될까?

삽입 명령을 고정하고 새 소켓 공차와 센서 정지 구간, 기록 시작점을 바꾼다. 물리 계산 간격과 제어 주기, 센서 기록 간격이 미치는 영향을 분리한다.

같은 조건에서 얻은 성공과 잃은 성공을 따로 세고 실패를 포함한 최대 하중과 순서가 뒤집히는 사례를 공개한다. 개선이 없을 때도 학습과 평가 자료를 어떻게 나눴는지 밝힌다.

### 04 · 처음 방문한 사람이 실패 원인을 설명할 수 있을까?

먼저 공유 링크로 원본 기록을 연 뒤 같은 장면으로 되돌아가는 과정을 자동으로 검사한다. 이후 별도의 동의를 전제로, 처음 쓰는 사람 다섯 명이 조건 변경과 결과 비교를 거쳐 재현 링크를 공유하는 소규모 실습을 제안한다.

다섯 명 중 네 명이 도움 없이 5분 안에 과정을 마치는 것이 제안한 목표다. 참여자를 대상으로 측정한 결과는 아직 없다. 막힌 지점을 기록하고 개선한 뒤 같은 과제를 다시 점검한다.

## 日本語

最初の開発では、Go2の780姿勢チャレンジ、学習から外したソケット形状で評価するFR3実験、10種類のデータを検索できる資料室、45分の実習を公開した。以下は次の研究の提案である。完了の基準を設け、公開日は未定としている。

### 01 · 授業で同じ得点を再現できるか

Go2の順位表では、数値で記述した制御器のファイルを検査し、検証済みの結果を再利用している。制御器が1件、10件、50件の各状態から1件を追加するコストを測り、全件の再計算と差分計算で全得点と同順位の扱いが一致するかを調べる。

実行環境の識別情報、キャッシュの利用状況、所要時間、不一致を公開する。新たに取得したソースから順位表を復元できることを確認した上で処理規模を広げる。

### 02 · 未知の地形でもG1の足の支持を予測できるか

一度に一つの地形群を丸ごと学習から外す。同じ荷重を与え、単純な基準法と学習モデルを比較する。配置を均等に扱う場合と地形を均等に扱う場合の両方で、ブライアスコア、予測確率の較正、地形別の誤差を示す。

データの分割を固定し、各地形群の予測値と失敗例を公開する。歩行に関する結論を出す前に、全身での歩行を別途評価する。

### 03 · 記録のタイミングを変えてもFR3の結果は保たれるか

挿入指令を固定して、新しいソケット公差、センサーの停止区間、記録開始時刻を試す。物理計算の刻み幅、制御周期、記録間隔の影響を切り分ける。

対にした試行で成功に変わった数と失敗に変わった数、失敗を含む最大荷重、順位が逆転する事例を公開する。改善が見られない場合も学習用と評価用の分割を明示する。

### 04 · 初めて使う人が失敗の原因を説明できるか

まず共有リンクから元の記録を開き、同じ場面に戻れるかを自動で検査する。次に、本人の同意を得た上で、初めて使う5人に条件変更、結果比較、再現用リンクの共有を試してもらう小規模な調査を提案する。

5人中4人が助けを借りずに5分以内で終えることを目標とする。参加者による測定結果はまだない。迷った箇所を記録し、修正後に同じ課題でもう一度確認する。

---

[Go2](../docs/go2-grid.md) · [G1](../docs/g1-foothold.md) · [FR3](../docs/fr3-shapes.md) · [Sampling](../docs/fr3-recording/README.md) · [Classroom](../docs/classroom.md)
