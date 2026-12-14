# Mossland 物理シミュレーション研究室

[English](README.md) · [한국어](README.ko.md) · **日本語**

[35件の実験を見る](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja) · [公開チャレンジ](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&domain=Challenges#catalog) · [研究データ](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja)

ブラウザでロボットを動かし、同じ時刻の動作と計測値を左右に並べて比べられます。画面上部で言語を選び、太陽と月のアイコンで配色を切り替えます。初期設定は英語とダークテーマです。上のリンクからは日本語で開きます。

[![日本語のダークテーマで表示したFR3の挿入過程。3.284秒時点の断面と荷重を比較](docs/display/microscope-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja&theme=dark&frame=1642)

## 0.1 mmの差で何が変わるか

[FR3の挿入過程を拡大してみましょう。](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja)同じアームとソケットを使い、接触の時定数を20 msに固定して、目標位置を横に0.1 mmずらしました。**どちらも挿入の完了条件を満たしませんが、原因は異なります。**

| 目標位置のずれ | 4秒後の深さ | 最終的な横ずれ | 結果 |
| --- | ---: | ---: | --- |
| +3.2 mm | 24.80 mm | 2.329 mm | 深さは十分でも、中心からのずれが2 mmを超える |
| +3.3 mm | 0.54 mm | 3.186 mm | ソケットの入口で止まる |

1. 接触時刻とピーク荷重のボタンを交互に押すと、両方の画面が同じ時刻に移動します。赤い点は接触力が最も大きい箇所です。
2. 条件マップからAまたはBに適用する条件を選びます。グラフをクリックすると、その時点の挿入深さと法線荷重を確認できます。
3. 表示中の実験へのリンクをコピーするか、AとBの時系列データをダウンロードします。CSVの列名と制御器の識別子は各言語で共通です。

## 荷重のピークをそろえて比べる

[それぞれのピークを0 msにそろえます。](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.2&b=3.2&bc=Search&sync=peak&span=40&speed=0.1&lang=ja&theme=dark)位置ずれを+3.2 mm、接触時定数を20 msに設定すると、荷重が最大になるのは直進挿入で **2.416秒**、探索で **1.866秒** です。前後40 msを0.1倍速で再生し、グラフを「先端の深さ」に切り替えると、荷重が下がった直後のプラグの動きを追えます。

[![それぞれのピーク時の3D断面と、ピークを中央にそろえた荷重曲線](docs/display/fr3-figure-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.2&b=3.2&bc=Search&sync=peak&span=40&speed=0.1&lang=ja&theme=dark)

**図を保存** で断面とグラフを1枚のPNGにまとめられます。時間軸を拡大しても、CSVとJSONには両試行の全4,002サンプルが入ります。**保存した結果と照合する** でJSONを選び直すと、端末内で再計算した値と照合できます。[タブレット画面](docs/display/fr3-peaks-ja.webp) · [検証手順](docs/insertion.md#export-and-check-a-comparison)

## 左右に同じ幅だけずらすと、結果も同じか

[−3.2 mm と +3.2 mm の試行を並べて再生します。](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja&pair=3.2)接触の時定数が20 msの場合、挿入深さはそれぞれ **15.33 mm と 24.80 mm** です。片方は途中で止まり、もう片方は深く入っても中心からずれたままです。どちらも完了条件を満たしません。

グラフをドラッグすると、左右のずれ幅が一緒に変わります。[±2.0 mm で再試行回数を比べる](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja&pair=2&bc=Continuous&measure=attempt)と、マイナス側だけが2回やり直しています。**50組のCSV** には両方の測定値とその差が入っています。[タブレット幅での表示例](docs/display/fr3-pairs-ja.webp)

## 力の変化から位置ずれを推定できるか

[6軸センサーを使った接触探索](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ja)では、アームの初期姿勢を固定し、ソケットの位置を2方向にずらします。240 msの間、定位置で力とトルクを測る場合と、横に動かしながら測る場合を比べてみましょう。

[![接触の時定数が25 msの場合、左のプラグは壁と約9 µm重なり、右には約69 µmのすきまが残ります。](docs/display/probe-gap-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ja&t=25&view=gap)

[接触の時定数を15 msから25 msに変える](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ja&t=25&view=gap)と、挿入を維持できる方式が入れ替わります。**積分刻みを変えても結果は大きく変わります。** 定位置での計測で挿入を維持できたのは、1,734条件のうち、学習時と同じ2 msでは1,032条件、1 msでは193条件でした。指令と計測の周期は2 msに固定しています。これらの値から実機の精度を判断することはできません。

[タブレット幅の表示例](docs/display/probe-ja.webp) · [4種類の積分刻みで比較](docs/fr3-probe-stability.svg) · [69,360試行の結果とセンサー波形をダウンロード](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/data/fr3-probe.zip) · [再現手順](docs/fr3-probe.md)

## 関節の情報だけで差し込み口を見つけられるか

[関節センサー実験](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?lang=ja)を開くと、左のプラグは入口から0.27 mmのところで止まり、右は25.98 mmまで入ってその位置を保ちます。[積分刻みを2 msに切り替える](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?lang=ja&us=2000)と、今度は両方とも挿入を維持できます。補正に入るまでの240 ms、左右のアームは同じ動きで差し込み口を探ります。

[![入力信号3種類と積分刻み4種類の組み合わせで、挿入を維持できた回数を比較したグラフ](docs/display/transfer-ja.svg)](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?lang=ja#generalization)

学習時の積分刻みを2 msに固定した場合と、2、1、0.5 msの3種類を混ぜた場合を比較しました。学習に使わなかった0.25 msで評価すると、関節の情報だけで挿入を維持できたケースは、全1,024条件のうち**24条件から245条件**に増えました。関節と手首の両方を使うと**6条件から512条件**に増え、手首の力とトルクだけを使う混合学習モデルでは**592条件**で維持できました。一方、2 msで評価すると、どの入力でも固定して学習したモデルが上回りました。同じシミュレーター内で数値計算の影響を調べた結果です。実機での性能は未検証です。

[20種類の信号から1つを選び、同じ時刻の動きを左右で確認](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?lang=ja&a=Joints&b=JointsMix&ch=8&frame=1030&zoom=1#observations) · [タブレットでの表示例](docs/display/transfer-ja.webp) · [入力と補正量の画面](docs/display/transfer-inputs-ja.webp) · [計測データ5,184組と51,200試行の結果](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/fr3-transfer.zip) · [実験方法と表示例の選び方](docs/fr3-transfer.md)

[2つのセンサー実験を全120,560試行分、再計算しました。](docs/fr3-replay.json)各試行で2,001時点の値を記録し、挿入深さ、先端の2つの座標、壁との最小すき間、最大荷重、力積を照合しました。6つの値に加え、終了時に挿入が完了していたか、最後の200 msにわたってその状態を保てたかという判定も、すべて保存済みの結果と一致しました。

## 着地条件が変わると、順位も変わるか

[![落下開始から1.8秒後。左は4本の脚で立ち、右は転倒しています。](docs/display/go2-pair.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?lang=ja)

[Go2の着地回復マップ](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?lang=ja)で780通りの初期姿勢から1つを選びます。高さ40 cm、傾き8°では減衰重視のPDが20 ms先に安定しましたが、28°では基準PDが38 ms先に安定しました。2つの制御器は剛性と減衰のゲインが両方とも異なります。[1,560件の試行記録](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/recovery.csv) · [タブレット表示](docs/display/go2-ja.webp)

## 集計結果から3Dでの再生へ

[挿入を維持できた512条件](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=transfer&file=dt-250us.csv&metric=marginMm&controller=FusionMix&result=Held#viewer)について、プラグと壁の最小すきまを調べられます。棒グラフを選ぶと、その範囲に該当する行だけが残ります。各行の**3D**を押すと、左側にその条件の試行が表示されます。選択した行だけをCSVで保存したり、ダウンロードしたファイルのSHA-256をブラウザ内で照合したりすることもできます。

[データの絞り込み画面](docs/display/library-subset-ja.webp) · [6軸接触探索のデータ](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=probe) · [関節と手首のデータ](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=transfer)

## 次に試せること

- [荷重中心の測定に偏りがあると、どの方策が有利になるか](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy&lang=ja)。学習に使わなかった100条件で固定補正と2つの学習モデルを比べ、観測値に0.75 mmのバイアスを加えます。
- [学習時の乱数シードを変えても結果は同じか](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&lang=ja)。同じ実演データで5回学習したところ、2,130条件のうち48条件で、最後の0.20秒間に挿入状態を維持できるかどうかが変わりました。
- [自分の制御器でどれだけ早く姿勢を立て直せるか](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/?lang=ja)。Go2の着地条件を固定して関節ゲインを調整します。ランキングに参加するには、評価済みのJSONファイルをGitHubのユーザー名で保存し、[提出先](web/landing-entries)に追加してプルリクエストを送ります。マージ後に公開記録が更新されます。
- [建物自身の影と冷房負荷の関係](https://mosslandopendevs.github.io/physical-sim-lab/solar/?lang=ja)や[前室の扉を開けたときの気流の変化](https://mosslandopendevs.github.io/physical-sim-lab/door/?lang=ja)も比較できます。

[FR3データの一括ダウンロード](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/fr3-research.zip)にはCSVファイル12個と学習済みの重みファイル5個が含まれます。全16,605行には同じ条件での反復試行が含まれます。実機での校正は行っていません。建物モデルは教育用の例であり、設備設計や安全性の判定には使用できません。外部ビューアで開く実験には、リンク先の表示設定が適用されます。

[再現手順](docs/insertion.md#reproduce) · [データの構成](docs/fr3-data.md) · [全実験の解説とソース](README.md#run-the-3d-demos)
