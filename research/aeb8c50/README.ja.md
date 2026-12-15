# 検証レポート · 測る時点で何が変わるか

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md)

2026-12-15 · [aeb8c50](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4) · [結果を操作する](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja) · [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/research/physical-sim-lab-validation-aeb8c50.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/research/SHA256SUMS)

**滑りやすい区間を抜けたロボットが、その182 ms後に転倒した。** 同じ動作でも、観測や集計の条件によって答えが変わる例を三つ取り上げる。ここに記録したのは上記のコミットで確認した結果である。現在のサイトにはその後の変更が含まれる場合がある。

## 1 · 最初の転倒判定を探す

[G1の時間軸](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=g1&ms=4500&lang=ja)を動かすか、[4.500秒の3D再生](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=ja#replay)を開いて **+2 ms** 進める。区間を抜けたかどうかは20 msごとに調べる。転倒は2 msごとに確認し、骨盤の高さが初めて0.50 mを下回った時点で判定する。体の傾きは判定に用いない。コースの合格が確定するのは8秒の試行を終えた時点である。

| コースと速度倍率 | 退出 | 転倒 | 時間差 | 2 ms間隔で見た骨盤の高さと0.50 mの差 |
|---|---:|---:|---:|---:|
| [基準 × 0.84](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=ja#replay) | 4.320 s | 4.502 s | 182 ms | +3.77 → −0.13 mm |
| [より滑りやすい区間 × 0.82](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=slick&ms=4250&lang=ja#replay) | 4.220 s | 4.250 s | 30 ms | +1.25 → −2.69 mm |
| [速い進入 × 0.82](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=fast&ms=4314&lang=ja#replay) | 4.120 s | 4.314 s | 194 ms | +1.07 → −2.84 mm |

最初の行は区間を出た後に転ぶ例で、ほかの2行は歩幅を短くする基準制御器を使った。右端の2値は連続する計算ステップで測った。時間差はそれぞれ異なる周期で記録した二つの事象の時刻から求めている。

| [4.500 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=ja#replay) | [4.502 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4502&lang=ja#replay) |
|---|---|
| ![公開した3D再生画面 · 4.500 s · +3.77 mm](screens/g1-4500-ja.png) | ![公開した3D再生画面 · 4.502 s · −0.13 mm](screens/g1-4502-ja.png) |

## 2 · 安定するまでの制限時間を変える

[Go2の同じ780姿勢で股関節の位置ゲイン34と39を比較](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=go2&deadline=500&lang=ja)した。ゲインを上げると、合格数は全体で**752件から754件**に増えた。一方、500 ms以内に安定したのは**413件から405件**に減った。700 ms以内ならどちらも696件だった。失敗した姿勢には安定化時間を割り当てない。[採点規則](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/go2-grid.md)

別の[実習シートの再実行](evidence/classroom.json)ではゲイン37と39を比較した。両方とも754件で合格し、合格例の安定化時間の90パーセンタイルはそれぞれ688 msと690 msだった。500 ms以内の合格は409件と405件だった。最初の比較とは基準にしたゲインが異なる。

## 3 · 荷重の記録開始をずらす

FR3の4秒間の動作を固定し、[最初の記録を250 µs遅らせた](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=fr3&phase=250&lang=ja)。2 msごとに記録したソケット壁面の合計荷重の最大値は、時刻0からなら **167.450 N**、250 µsからなら **264.448 N** だった。最大値の差は96.998 Nである。一方、連続する3.99800秒と3.99825秒の荷重の差は116.921 Nだった。最後の2 msを除くと、8通りの開始時刻で得た最大値の幅は0.378 Nに縮まる。

これは全648動作を調べた後で選んだ極端な例である。8通りの開始時刻で最大荷重の幅が1 Nを超えた動作は81件だった。時刻0からの記録で全計算ステップの最大荷重を1 N超取り逃した動作は27件だった。[元データの11行目](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=11&lang=ja#record) · [接触を3Dで見る](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2&lang=ja#replay) · [学習から外した形状での比較](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?test=primary&demo=probe&cell=138&lang=ja#p7)

## 検証の記録

| 項目 | 確認した内容 |
|---|---|
| [OpenUSDの落下試験](evidence/drop.json) | Python 3.11.14、usd-core 26.8、MuJoCo 4.1.0で実行した。1 ms刻みの場合、初回接触は0.320秒、2秒後の箱の中心の高さは0.099892 mだった。 |
| [データ](evidence/datasets.json) | ZIPは10種類で計165,830,859バイト。CSV 71表の547,951行には繰り返し測定、集計、学習用の行が含まれる。[424,425行](evidence/publication.json)から該当する試行または代表例の3D再生に進める。 |
| [公開ファイル](evidence/release-files.json) | [第1号](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12)の7件と[第2号](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12-02)の8件すべてでSHA-256が一致した。第2号の発行時点は2e82cbcで、その後のウェブ検証はaeb8c50を対象とした。 |
| [変更したコピーの検査](evidence/reject-altered-copies.json) | 第2号の検算ツールは、19個の入力を一つずつ変更したコピーと期待値だけを変更したコピーをすべて検出した。 |
| [レポートのノートブック](evidence/public-notebooks.json) | 3言語それぞれ33セル。コード11セルの出力とSVG 5点が保存済みの結果と一致した。[ブラウザ実習](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=ja) |
| [リンク](evidence/link-checks.json) | 各エンジンでPDF内の実験サイトへのリンク144件とREADMEのリンク20件を開いた。うちG1関連のPDFリンク6件は公開後に再確認した。3エンジンで一致したアドレス一覧は一つにまとめた。 |
| [画面検査](evidence/views.csv) | 58画面・状態 × 4画面幅 × 3言語 × 2テーマ × 3エンジンで4,176件を調べた。別途行ったG1の288件は一部が重複する。両検査ともaxeの自動ルール違反とページの横方向のはみ出しは0件だった。[バージョンと規則](evidence/view-summary.json) |
| [Node](evidence/tests-node.txt)と[Python](evidence/tests-python.txt) | それぞれ202件、15件が通過した。[サイト公開](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49499121147)と[OpenUSD](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49499121175)の[5ジョブ](evidence/ci.json)が成功した。[23ファイル](evidence/confirmed-repo.json)を公開コミットと照合した。 |

## 授業で使う教材

[Go2実習](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja)、[教員用ガイド](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.ja.html?lang=ja)、[教材ZIP](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip)、[チェックサム](https://mosslandopendevs.github.io/physical-sim-lab/classroom/SHA256SUMS)を利用できる。第2号発行時の教材も残してある。58ファイル中、変更したのは起動用スクリプトとチェックサム一覧の二つである。起動時の名前解決待ちをなくし、転送の中断がほかのリクエストに影響しないようにした。

[教材の検査記録](evidence/classroom.json)はPython 3.9.6、3.11.14、3.12.12を対象としている。各環境で同時に開いた12接続のうち6件の転送を途中で止めた。残りのリクエストとその後のリクエストの応答68件は元のファイルと一致した。実習用ノートブックは各言語ともコード10セルで、3言語の数値出力は一致した。レポートの検算用ノートブックとは別の教材である。

## オフラインで検算する

検証用ZIPを展開し、フォルダ内でPython 3.9以降を使って `python3 verify.py` を実行する。標準ライブラリだけで[ファイルのハッシュ](SHA256SUMS)、[測定値](evidence/readings.json)、対応のある比較、行数を確かめられる。検証対象のコミットを用意し、`python3 verify.py --source /path/to/repository` を実行すると、元の5ファイルから3例を再計算できる。取得済みのファイルを照合するには `--downloads DIR` を指定する。DIRの直下にデータZIP 10個と教材ZIPを置き、各リリースのファイルはタグ名と同じサブフォルダに置く。

公開用の記録には検査表、実際の画面8点、検算コードを収めた。環境構築中の出力や一時パス、同じアドレス一覧のコピー、別に配布しているダウンロードファイルは除外した。検算ツールは保存した記録を読み、シミュレータやブラウザを起動しない。結果は限定されたモデルと初期条件に基づく。機器の許容荷重、実機性能、支援技術を利用する人の体験は確認していない。狭い画面の検査にはエミュレーションまたはブラウザの幅の変更を用いた。
