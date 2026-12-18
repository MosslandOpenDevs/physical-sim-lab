# Go2 · One more submission

[English](#english) · [한국어](#한국어) · [日本語](#日本語) · [CSV + JSON](runs.zip) · [Python](verify.py) · [Protocol](../../go2-grid.md#scaling-up-the-roster)

## English

**Can we add a controller without changing someone else's score?** We measured three synthetic rosters. Each run starts with two ranked references and an unranked tutorial in addition to the listed entries. The new controller uses hip gain 41.0625. Existing submissions use 30.125 + i/4 for i from 1 through the initial roster size. All other gains and offsets stay at the reference values. Synthetic runs stay off the public leaderboard.

| Entries | Rows | Workers¹ | Add one (s) | Full (s) | Repair (s) | Duplicate (s) | New rank |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 → 2 | 3,900 | 1 | 41.176 | 170.238 | 32.624 | 0.033 | 1 |
| 10 → 11 | 10,920 | 10 | 35.585 | 115.630 | 34.531 | 0.076 | 1 |
| 50 → 51 | 42,120 | 10 | 33.966 | 360.988 | 32.913 | 0.218 | 26 |

¹ Initial and full runs only. The single-process run used no background workers.

**All three rosters matched.** The final boards and CSV files agreed byte for byte after incrementally adding the entry, recomputing every controller independently and repairing one damaged cache record. A differently named copy reused the results and tied with the original. The newcomer scored 754 passes and a P90 of 694 ms in every roster. Its rank changed from 1 to 26 in the largest field. Three controllers shared first at 754 passes and 682 ms.

The row count includes the references and tutorial. The same controllers recur across sizes, so the counts overlap. Times are seconds from one local run per size on Apple M4 Pro, macOS arm64, Node 25.4.0, MuJoCo 4.1.0 WASM. Browser checks and other work shared the machine. The 1-entry study used a single process. At 10 and 50 entries we used ten workers for the initial and independent full calculations. Each worker integrated a complete controller at a time. Incremental scoring and cache repair ran serially. Treat times as observations under different workloads. They do not estimate throughput or deployment latency.

**How to read the evidence.** The clean and initial parallel branches each start with a new, empty directory. The worker count of fresh controller evaluations is recorded under `freshEvaluations`. The compiler then reports `reuse` when it reads those newly generated files for validation and ranking. In the serial run, fresh work appears as `compute` in the event log. The incremental branch reuses existing tables and computes just the newcomer. Corrupting that controller’s cache file exercises repair. The final run adds identical parameters under another name. It should do no physics work and assign the same rank.

## 한국어

**한 명이 새로 제출하면 다른 참가자의 점수는 그대로일까요?** 모의 제출 명단에 제어기 한 개를 추가하고 전체 재계산과 결과를 대조했습니다. 순위는 새 참가자의 점수에 따라 달라질 수 있으므로, 두 계산 방식 모두 **같은 최종 명단**을 사용했습니다. 표의 자세 수에는 기준 제어기 2개와 순위에서 제외한 실습 예제 1개가 포함됩니다. 명단 간에 같은 제어기가 중복됩니다.

세 규모 모두 변경분 계산, 전체 재계산, 손상된 캐시 복구 후의 순위표와 자세별 CSV가 바이트 단위로 일치했습니다. 신규 제어기의 성공 횟수는 754회, 안정화 시간 P90은 694ms로 같았지만 규모에 따라 순위는 1위에서 26위로 바뀌었습니다.

표의 시간 단위는 초입니다. 1건 실험은 순차 실행했고, 10건과 50건 실험에서는 처음 명단과 최종 명단의 전체 재계산에 각각 작업 스레드 10개를 사용했습니다. 변경분 계산과 캐시 복구는 순차 실행했습니다. 같은 컴퓨터에서 브라우저 검사 등도 진행했으며 각 규모에서 한 번씩 측정했습니다. 실제 참가자의 대기 시간과는 차이가 있습니다.

[비교 화면](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko#map)에서 B를 유지한 채 1위를 A로 불러올 수 있습니다. 실험용 명단은 공개 순위표에 등록하지 않았습니다. 아래 명령으로 원본 CSV의 점수와 동점 순위를 직접 검산할 수 있습니다.

## 日本語

**提出が1件増えても、ほかの参加者の得点は変わらないでしょうか。** 模擬提出を1件追加し、最終的な参加者をそろえて全件再計算と差分計算を比較しました。表の姿勢数には基準の制御器2件と順位対象外の実習例1件が含まれます。規模の異なる実験で同じ制御器を繰り返し使っています。

どの規模でも差分計算、全件再計算、破損したキャッシュの復旧後で、順位表と姿勢別CSVがバイト単位で一致しました。新規提出は毎回754回成功し、安定時間の90パーセンタイルは694 msでしたが、順位は1位から26位に変わりました。

時間の単位は秒です。1件の実験は逐次実行し、10件と50件の実験では初回と全件再計算にそれぞれ10ワーカーを使いました。差分計算とキャッシュの復旧は逐次実行です。同じ端末でブラウザーの検証なども行い、各規模で1回ずつ計測しました。実際の参加者の待ち時間を示す値ではありません。

[比較画面](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja#map)でBを変更せずに1位をAに設定できます。模擬提出は公開ランキングに含まれていません。以下のコマンドでCSVから得点と同順位の扱いを確認できます。

## Offline check · 오프라인 검산 · オフライン検証

Download [runs.zip](runs.zip) and [verify.py](verify.py) into one directory. Python 3.10+ with the standard library is sufficient. From this directory run

```sh
python3 verify.py
```

The checker reads the archive directly. It checks the height and roll of every row, counts failures and passes, recomputes P50/P90/P95, checks ties and zero-pass ranking rules, and checks SHA-256 hashes. It does not run the physics engine. To regenerate the physics records, follow the [benchmark instructions](../../go2-grid.md#offline-benchmark) or run the following commands from the repository root with the web dependencies installed.

```sh
study=$(mktemp -d)
node web/benchmark-grid-add.js "$study/1" 1
node web/benchmark-grid-add.js "$study/10" 10 10
node web/benchmark-grid-add.js "$study/50" 50 10
python3 docs/landing-grid/additions/verify.py --pack "$study/1" "$study/10" "$study/50" --archive "$study/recount.zip"
```

| Archive member | Contents |
| --- | --- |
| `{n}/board.json` | Final roster, parameters, scores, ranks and runtime for n initial submissions plus one |
| `{n}/duplicate.json` | Additional same-parameter controller with a different name |
| `{n}/report.json` | Event log, timings, runtime and manifest for the final roster |
| `tables/{sha256}.csv` | One 780-pose table per distinct file digest, looked up by each entry’s `sha256` field |

Packing checks the incremental, clean and repaired files byte for byte and stores one copy of matching tables. The archive omits caches, temporary input folders and device-specific paths. Timing fields change on reruns.

SHA-256 · `5b64664656e60c07cd203ae1d23d24303879628de1ae74981a83d88287b58472`
