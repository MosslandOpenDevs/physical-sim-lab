# Between samples · Verification kit

[Interactive report](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/) · [한국어](#한국어) · [日本語](#日本語) · [Release](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12-02) · [Rebuild the traces](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/reports-2026-12-02/reports/2026-12-02)

## English

Extract `between-samples-checks-f501394.zip`. Inside the `between-samples` folder open `index.html`. Predict an outcome, reveal the recorded Jupyter output and follow the chapter links into `report.html`. Both documents work locally. Links to the live 3D experiments and the project require a connection.

For a fresh numerical check, open a terminal in this folder and run both commands with Python 3.9 or later. They use the standard library and read only the files in this kit.

```sh
python3 verify.py
python3 verify.py --json
```

Open `Between.ipynb` in a Python 3 Jupyter kernel to change the inputs. Run from the first cell. The notebook includes five SVG figures and the original outputs. Try `step = 1000` and `phase = 250` in exercise 7. Then remove the last 2 ms. Compare the range of peaks with the peak missed when starting exactly at time zero.

## 한국어

`between-samples-checks-f501394.zip`의 압축을 풀고 `between-samples` 폴더의 `index.html`을 여세요. 결과를 먼저 예상한 뒤 Jupyter에서 실행한 기록을 펼쳐 보고, 각 장의 링크로 `report.html`을 열어 보세요. 두 파일 모두 인터넷 없이 읽을 수 있습니다. 온라인 3D 실험과 저장소 링크를 열 때는 인터넷 연결이 필요합니다.

위의 두 명령은 Python 3.9 이상에서 실행하세요. 첫 명령은 파일 19개의 해시를 확인한 다음 모든 집계를 다시 계산합니다. 두 번째 명령은 검산 결과를 JSON으로 출력합니다. 외부 패키지를 설치할 필요는 없습니다.

설정을 바꿀 때는 Jupyter에서 `Between.ko.ipynb`를 열고 첫 셀부터 실행하세요. 노트북에 그래프 5개와 실행 결과를 넣었습니다. 7번 실습에서 `step = 1000`, `phase = 250`으로 바꾼 다음 마지막 2 ms를 제외해 보세요. 가장 큰 피크와 가장 작은 피크의 차이가, 시각 0부터 기록했을 때 놓친 하중과 같은지도 확인해 보세요.

## 日本語

`between-samples-checks-f501394.zip`を展開し、`between-samples`フォルダーの`index.html`を開きます。結果を予想してからJupyterの実行結果を表示し、各章のリンクから`report.html`を開いてください。どちらもオフラインで読めます。オンラインの3D実験やリポジトリへのアクセスにはインターネット接続が必要です。

上の2行をPython 3.9 以降で実行します。最初に19ファイルのハッシュを確認し、すべての集計を再計算します。次の行で同じ結果をJSONで出力できます。標準ライブラリだけで動きます。

設定を変えるには、Jupyterで`Between.ja.ipynb`を開き、先頭のセルから実行します。5枚のグラフと実行結果を保存してあります。実習7で`step = 1000`、`phase = 250`に変え、最後の2 ms を除いてみましょう。ピークの最大値と最小値の差は、時刻0からの記録で見落とした荷重と同じでしょうか。

## Data guide

| Inputs under `data/` | Unit of analysis | What to check |
| --- | --- | --- |
| `go2-A.csv`, `go2-B.csv`, `go2-C.csv`, `grid.json` | One 3 s trial per release pose and controller | A and B are the two reference profiles. C is the teaching example with hip Kp 39. A blank score is a failure. The 780 starting poses are fixed. |
| `native.csv`, `left.csv`, `right.csv` | One margin rerun or one 2 ms state | Profile, height, signed roll and margin identify a rerun. Match the two trajectories at the same time. The geometric gap uses mm. |
| `courses.csv`, `courses.json` | One 2 ms G1 observation and one course summary | Travel and height use m. Each trace ends at the first recorded fall or 8 s. Test strip crossings every 20 ms. |
| `shapes.json`, `teachers.csv`, `fits.json` | Protocol, demonstration, model fit | Check held-out geometry, mirror groups, model seeds, signals and training order. |
| `runs.csv`, `references.csv`, `sampling.csv` | One learned or diagnostic command | Join using `id`. The sampling table includes diagnostic commands interleaved with the learned commands. |
| `phases.csv`, `force.csv` | A recording offset within a command, or one integration sample of the selected command | Times use µs, wall loads use N. The 648 trajectories stay fixed across recording rates. A window includes its start and excludes its end. |
| `probe.csv`, `transfer.csv` | One fixture per study | Compare `dxMm`, `dyMm`, `clearanceMm` and `timeMs`. `timeMs` is the contact time constant. Preserve the original split and protocol. |

`sources.json` records each exact input path, revision, size and SHA-256. `expected.json` stores the published numbers. `verify.py` recomputes them from the saved measurements. The verification kit includes no simulator, trained controller binaries, hardware data or participant submissions. The [separate classroom kit](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip) includes a local Go2 simulator.

These files accompany simulated experiments at [revision f501394](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/f5013942ddaa99d4bba05d752968d9a30a84f690). The lab code is distributed under the Apache License 2.0. The `licenses/` folder preserves the original model notices for the Go2, G1 and FR3 simulations.
