# Physical Simulation Lab · Recompute six comparisons

[English](#english) · [한국어](#한국어) · [日本語](#日本語) · [Download ZIP](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-checks-cded23c.zip) · [Experiment source](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/cded23cb43980ef4cd042c6f6eb9b8ddbfa2a54f)

## English

1. Extract the whole ZIP and open **index.html**. Switch languages or choose the light or dark theme. All tables, charts and code samples are stored locally. Open **report.html** for the interactive report. The 3D links open the public lab online.
2. From this directory, run `python3 verify.py` with Python 3.9 or newer. The standard library is enough. The script checks SHA-256 digests for ten files, pairs records, checks 168 G1 summaries, and prints JSON. Compare it with `expected.json`. A failed check stops the script.
3. In Jupyter with a Python kernel, open **Lab.ipynb**. Run all cells. Change the training seed, landing angle or omitted load and run the relevant cell again. The notebooks include their original results.

Nine CSV files contribute 86,730 rows including summaries and repeated conditions. The tenth file stores G1 pass/fail masks. No physics engine runs in this kit. For new simulations, use the repository above. Results describe fixed simulated conditions. They do not measure performance on hardware.

## 한국어

1. 압축을 모두 풀고 **index.html**을 열어 한국어를 선택하세요. 밝은 화면과 어두운 화면을 전환할 수 있습니다. 표와 그래프, 코드는 오프라인에서 열립니다. 3D 실험 링크는 인터넷에 연결된 상태에서 이용하세요. **report.html**을 열면 보고서에서 직접 조건을 바꿔 볼 수 있습니다.
2. 이 폴더에서 `python3 verify.py`를 실행하세요. Python 3.9 이상이면 별도 설치가 필요 없습니다. 파일 10개의 SHA-256 해시를 대조한 다음 같은 조건의 기록을 짝짓고 G1 집계 168개를 확인합니다. 출력된 JSON을 `expected.json`과 비교하세요. 검사에 실패하면 실행이 중단됩니다.
3. 주피터에서 파이썬 커널로 **Lab.ko.ipynb**를 열고 모두 실행하세요. 학습 시드, 착지 각도, 제외할 하중 번호를 하나씩 바꿔 보세요. 처음 실행한 결과도 노트북에 담았습니다.

CSV 9개에 담긴 86,730행에는 집계와 반복 조건이 포함됩니다. 나머지 한 파일에는 G1 판정 기록이 들어 있습니다. 이 실습은 공개한 시뮬레이션 기록을 다시 집계합니다. 새로 시뮬레이션하려면 위 저장소의 재현 절차를 참고하세요. 실제 장비에서의 성능은 검증하지 않았습니다.

## 日本語

1. ZIPをすべて展開して **index.html** を開き、日本語を選びます。ライトとダークを切り替えられます。表やグラフ、コードはオフラインで確認できます。3D実験のリンクを開くにはインターネット接続が必要です。**report.html** を開くと、レポート上で条件を変えて比較できます。
2. このフォルダーで `python3 verify.py` を実行します。Python 3.9以降の標準ライブラリだけで動きます。10ファイルのSHA-256ハッシュを照合し、条件が同じ記録を組にして、G1の集計値168件を確認します。出力されたJSONを `expected.json` と比べてください。不一致があれば処理が止まります。
3. JupyterのPythonカーネルで **Lab.ja.ipynb** を開き、すべてのセルを実行します。学習シード、着地角度、除外する荷重の番号をひとつずつ変えてみましょう。最初の実行結果も保存してあります。

9つのCSVに収めた86,730行には、集計値や条件の重複が含まれます。残る1ファイルはG1の判定記録です。この実習では公開済みの記録を再集計します。新たにシミュレーションを行う場合は、上記リポジトリの再現手順をご覧ください。実機での性能は未検証です。

## Files

| File | Use |
|---|---|
| `sources.json` | Commit, original paths, lengths and SHA-256 hashes |
| `verify.py` | Paired counts, sign changes, integrity checks |
| `plots.py` | SVG figures computed from local results |
| `data/study.csv` | Direct insertion and contact search |
| `data/tail.csv`, `data/23.csv` | Frozen signal and one restored reading |
| `data/clean.csv`, `data/frozen.csv` | Five predictors with and without a 50 ms outage |
| `data/dt-250us.csv` | Evaluation at a held-out integration step |
| `data/recovery.csv` | Go2 stabilization times for two controllers |
| `data/placements.csv`, `data/windows.bin.gz`, `data/horizons.csv` | G1 terrain labels, raw masks and aggregate checks |

`windows.bin.gz` expands to 7 × 2,588 × 48 × 21 unsigned bytes. The time index varies fastest. A zero byte means pass. The examples pair mode 6 with mode 5. A given load index is shared by all placements. We remove that index everywhere when checking sensitivity.

The study records and original simulation code are pinned to commit `cded23cb43980ef4cd042c6f6eb9b8ddbfa2a54f`. This directory contains the exercise sources. The [release](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12) adds the data and both HTML files. For a local build, follow the [publication instructions](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/reports-2026-12/reports/2026-12). See `LICENSE`.
