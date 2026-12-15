# Research notes · 연구 메모 · 研究ノート

[Browse by question](https://mosslandopendevs.github.io/physical-sim-lab/research/#notes) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko#notes) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja#notes)

Each note gives the question, setup, observation and limits in three languages. The longer Korean section records the reasoning behind the design. Follow the experiment link to replay the condition and the method link to find the source data, commands and references.

Design decisions preceded the stated evaluation. Follow-ups build on earlier observations. Exploratory checks were motivated by results already seen. These editorial labels describe the order of work. None implies formal preregistration. Repeated trials and shared datasets must be counted only once when combining studies.

각 메모는 질문과 관측 결과, 해석 범위를 세 언어로 제공하고 설계 배경은 한국어로 자세히 설명합니다. 주 평가 전에 정한 조건, 선행 결과를 참고한 후속 설계, 결과를 본 뒤 추가한 탐색을 구분했습니다. 메모는 연구 과정의 편집본이며 사전 등록을 뜻하지 않습니다.

問い、実験条件、観測結果、解釈の範囲を3言語でまとめました。設計の経緯は韓国語で詳しく記載しています。主評価前の設計、先行結果を受けた追試、結果を見てから加えた探索を区別しています。研究過程を編集した記録であり、事前登録を意味しません。

| Study | Question | Stage |
|---|---|---|
| FR3 · 01 | [Does training on several time steps help?](01-transfer.md) | Design |
| FR3 · 02 | [What does one network call cost in missed insertions?](02-inference.md) | Design |
| FR3 · 03 | [Can two implementations disagree on the same fixture?](03-two-runtimes.md) | Follow-up |
| FR3 · 04 | [How much does a micrometre change the score?](04-gap.md) | Exploratory |
| FR3 · 05 | [Can training with frozen readings help?](05-outage.md) | Follow-up |
| FR3 · 06 | [When does the model ranking reverse?](06-duration.md) | Exploratory |
| FR3 · 07 | [Which single reading should we restore?](07-restore.md) | Exploratory |
| G1 · 08 | [Does the timing of a disturbance matter?](08-balance.md) | Design |
| G1 · 09 | [What keeps a foot supported on an edge?](09-foot-support.md) | Follow-up |
| G1 · 10 | [Can two footholds look identical to the sensor?](10-height-grid.md) | Exploratory |
| G1 · 11 | [Which grid works best if the scan is displaced?](11-scan-offset.md) | Exploratory |
| G1 · 12 | [Does the sampling unit change the ranking?](12-weighting.md) | Exploratory |
| G1 · 13 | [How much does the torque update period matter?](13-feedback.md) | Follow-up |
| G1 · 14 | [Can the last two milliseconds reverse the ranking?](14-observation.md) | Exploratory |
| G1 · 15 | [Can one rounding change flip a boundary case?](15-rounding.md) | Exploratory |
