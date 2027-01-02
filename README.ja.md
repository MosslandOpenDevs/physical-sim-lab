# Mossland 物理シミュレーション研究室

<!-- opendevs-badges:start -->
[![Lifecycle: Lab](https://img.shields.io/badge/Lifecycle-Lab-eab308?style=flat)](https://links.moss.land/ecosystem-registry.json)
[![Website: physical-sim-lab](https://img.shields.io/badge/Website-physical--sim--lab-2563eb?style=flat)](https://mosslandopendevs.github.io/physical-sim-lab/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-64748b?style=flat)](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/LICENSE)
<!-- opendevs-badges:end -->

[比較してみる](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=ja) · 荷物は21秒で到着。受け渡しの記録はそろった？ 配送経路と受領記録を比べるシミュレーションです。遅延の例では、欠けていた記録が24秒で届きます。

[方法と制約](web/public/robots/relay/NOTES.md)

**公開する理由** &nbsp; [24.80 mm入ったのに、なぜ失敗なのか](https://mosslandopendevs.github.io/physical-sim-lab/why-ja.html)

[English](README.md) · [한국어](README.ko.md) · **日本語**

**[SO-101](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html?lang=ja)** · [Motion Transfer](https://mosslandopendevs.github.io/physical-sim-lab/motion/?clip=contact&lang=ja) · [JavaScript](web/public/motion/) · [Tests](web/motion.test.js)

**動画解析**で固定カメラと手首カメラの映像から赤いブロックを再検出します。**死角を確認**で、手首カメラを使わない場合と比べられます。3Dのロボットは記録された関節値に合わせて動きます。 [動画と関節記録の形式](docs/so101-recordings.md)

[2人の動きの比較](https://mosslandopendevs.github.io/physical-sim-lab/motion/?clip=contact&lang=ja)で**腕を選択**すると、映像と3D表示、角度グラフで同じ腕を追えます。**腕の未検出区間**で追跡が途切れた箇所に移動します。他の腕が見えていてもグラフは空白のままです。動画ファイルの解析中に場面の切り替わりを検出すると、追跡番号を新しく割り当てます。

[49件の実験を見る](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja) · [FR3 の接触比較](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [研究と再現性](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja) · [45分実習](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja) · [研究レポート](https://mosslandopendevs.github.io/physical-sim-lab/reports/?lang=ja) · [第2号](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja#p9) · [G1の足元の安定性](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja) · [G1の制御周期の実験](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja) · [手首センサーの実験](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?lang=ja) · [推論回数の比較](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ja) · [公開チャレンジ](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&domain=Challenges#catalog) · [研究データ](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja) · [03 · 何が判定を変えるのか](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ja)

スマートフォンでは実験を一覧から探せます。気になる実験を保存してカード表示に切り替えても、検索条件と選択は維持されます。

**差が最大の時点**を選ぶと、プレビューの表示値の差が最も大きい最初の時点に移動します。その時点から3D実験を開けます。FR3の挿入では4秒時点で深さが24.26 mm異なりますが、どちらも着座条件を満たしません。比較には丸めた表示値を使います。

ブラウザでロボットを動かし、同じ時刻の動作と計測値を左右に並べて比べられます。画面上部で言語を選び、太陽と月のアイコンで配色を切り替えます。初めて開いたときはブラウザの言語に合わせて日本語、英語、韓国語のいずれかで表示し、配色はダークテーマです。上のリンクからは日本語で開きます。

[![日本語のダークテーマで表示したFR3の挿入過程。3.284秒時点の断面と荷重を比較](docs/display/microscope-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja&theme=dark&frame=1642)

最初の画面でグラフをドラッグし、**3Dで開く**を押すと、選んだ時点から実験を再生できます。5つのプレビューは実際の実行画面213枚と各時点の測定値を組み合わせたものです。

[初めて接触する瞬間](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&sample=932) · [G1が転倒する瞬間](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&feature=balance) · [飛び石の上の足首](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&feature=ankle) · [手首の信号の復元](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&feature=wrist&sample=1055) · [正午の日差し](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&feature=sun)

### 授業や研究室で共有する

[接触とセンサー](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&list=microscope,probe,transfer,fr3-step,fr3-wrist#catalog) · [歩行と足場](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&list=g1-foothold,g1-clocks,g1-balance,g1-feedback,g1-low-grip-recovery#catalog) · [物を扱う動作](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&list=rack-cable-cutaway,cable-retry-compare,parcel-dock,barista-compare#catalog) · [建物と空調](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ja&list=building-self-shadow,overhang-daylight,hvac-smoke-control,vestibule-door#catalog)

カードのしおりを押すと、選んだ順に**保存済み**に並びます。**保存リストのリンクをコピー**で一覧を共有できます。受け取った人の保存リストには影響しません。[タブレットでの表示](docs/display/explore-ja.webp) · [スマートフォンでの表示](docs/display/phone-ja.webp) · [チャレンジの参加条件](docs/display/explore-challenges-ja.webp)

## 実際に充電した量と請求書の数字は一致するでしょうか。

[充電記録](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=ja)でメーターの値と請求量を比べます。[荷物の受け渡し](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=ja)では、荷物が届いた時刻と受領が記録された時刻の違いを確かめてください。どちらも架空の記録を使い、機器の操作や実際の請求は行いません。

[充電量の計算](web/public/robots/charge/NOTES.md) · [受け渡しの条件](web/public/robots/relay/NOTES.md)

| [充電量と請求量を比較](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=ja) | [ロボット間の荷物の受け渡し](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=ja) |
| --- | --- |
| [![充電量と請求量を比較](web/public/explore/art/robot-energy.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=ja) | [![ロボット間の荷物の受け渡し](web/public/explore/art/parcel-relay.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=ja) |

## Research Workspace · G1 — 地形情報なしで歩く

[**9 cmと12 cmの階段を比較**](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ja&a=stairs3&b=stairs4&ms=2398) · [低摩擦区間](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ja&a=flat&b=slick4&ms=3308&metric=loadedSpeed) · [出口を過ぎた後](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ja&a=ramp4&b=dip4&ms=4424) · [04 · 転ばなければ通過なのか](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=ja)

9 cmと12 cmの段差を比較する画面で **最初の差** を押すと、両方のG1が2,040 msで停止します。右足の荷重はそれぞれ257.5 Nと0.0 Nです。荷重が20 Nを超えた足を支持足とします。グラフの帯は、どちらかが転倒する前に、支持足の組み合わせの違いが2 ms間隔で10回以上続いた区間です。**前へ** と **次へ** で3区間を比較できます。時刻の差だけでは転倒の原因を特定できません。 区間数が「—」のときは荷重を確認できません。0は再生用の計算が完了し、該当する区間がなかったことを示します。

[![G1 · 9 cmと12 cmの階段を比較](web/public/reports/04/ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ja&ms=2422)

同じ制御器で17条件をシミュレーションしました。9 cmの階段では右すねのリンクが角に触れた124 ms後に転倒。12 cmでは転倒の判定はありませんでしたが、通過できませんでした。接触時点を選んで3Dで位置を確認したり、グラフをドラッグして両方の歩行を比較したりできます。

## Research Workspace · G1 — 同じ一歩、50 msの差

[**転倒の100 ms前を3Dで見る**](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&ms=762) · [遅く押すと逆に転倒する例](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&angle=112.5&j=28&a=0&width=100&ms=932) · [比較表 CSV · 3,840](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/pairs.csv) · [研究手法](docs/workspace.md)

**50 ms遅く押すと結果が逆転するでしょうか。** [247.5° · 0 → 50 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&width=100&angle=247.5&j=24&a=0&ms=864) と [247.5° · 50 → 100 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&width=100&angle=247.5&j=24&a=50&ms=848) を比較してください。どちらも240 Nで100 ms押す模擬実験です（24 N·s）。最初の例では、押し始めから864 ms後にAの左足に346.8 Nがかかり、Bは両足とも20 N以下です。892 ms後にBだけが転倒します。次の例ではAだけが転倒します。225°でも [50 → 100 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&width=100&angle=225&j=24&a=50&ms=1012) と [100 → 150 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&width=100&angle=225&j=24&a=100&ms=1024) で結果が逆転します。

**G1 · [仮想報酬の審査](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&review=job) · [記録の復元](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&review=archive)**

![G1の4時点の姿勢と提出した荷重が一致しない場面](docs/g1-review-ja.png)

審査役としてMuJoCo WASM 4.1.0でG1の2試行を再現します。247.5°の方向に100 msで24 N·sの力積を与え、開始時刻を50 msずらします。+864 msを選ぶとAの左足は346.8 N、Bは両足とも0 Nです。Bは+892 msで転倒します。提出値に80 Nを加えると再生内容は変わらず、仮の100ポイントが保留になります。保存した試行の要約、設定、単位、転倒時刻に加え、+0・100・864・892 msの両足の荷重（±0.01 N）、20 N超の判定、骨盤高（±0.00001 m）を照合します。

4つの時刻ボタンには、ブラウザで再計算した姿勢が左にA、右にBの順で並びます。提出値を変更しても元の姿勢は変わりません。時刻を選んでその瞬間を3Dで確かめ、「検証に戻る」から別の提出値を試せます。

設定・利用条件・A・Bのいずれかを削除または変更し、予備のSHA-256が基準値と一致する場合だけ復元できます。記録を保存し、同じモードで再検証してください。保留の再現は承認を意味しません。対象はメモリ上のJSONのみで、モデル本体の復元、作成者の認証、推論の証明、実機認証、決済は行いません。

Δは各時点でA・Bの左右の足について、再実行と保存値の荷重差の絶対値の最大を示します（µN）。小数第6位への丸め誤差を含みます。**一式を保存**で原本と予備をUTF-8のJSONファイルにまとめます（g1-bundle-v1、上限64 KiB）。キーの順番や数値表記を保ったままoriginal.Bを削除し、**ファイルを点検**から復元して再保存できます。各記録を余分な空白なしで直列化し、内蔵のSHA-256と照合します。予備が一致した原本だけを復元し、片方でも破損していれば保留します。点検対象はファイルの内容だけで、3Dには基準試行が表示されます。リセットすると別の審査記録の検証に戻ります。

「比較点まで再生」を押すと、押し終わってから最初の転倒までに、異なる支持足の組み合わせが20 ms以上続く最後の区間の中央付近で止まります。破線はその区間、◆は比較時点、▼は最初の転倒時点です。丸印は荷重が20 Nを超えた足を示し、バーの上限は600 Nです。視差効果を減らす設定では直接その時点に移動します。この比較だけで実機の転倒原因は特定できません。

[![G1の全身歩行を同期し、重心と足の荷重、骨盤高を比較](docs/workspace-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ja&ms=762)

歩行中のG1を横から240 Nで100 ms押します。762 ms後、Aは両足とも荷重がゼロで、Bは左足に約333 Nかかっています。グラフをドラッグして外力なしの動きを重ね、両方の記録を保存できます。隣り合う3,840組のシミュレーションで外力の開始を50 ms遅らせると、75組で転倒を回避し、83組で新たに転倒しました。

## G1 · センサーの値が同じでも、足場の安定性は同じ？

[**予測誤差マップ**](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja&a=505&b=489&seed=1731&d=29&ms=510#unseen) · [2地点を3Dで比較](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja&a=505&b=489&seed=1731&d=29&ms=510#stage) · [研究手法とデータ](docs/g1-unseen.md)

飛び石を学習から外したニューラルネットは、どちらの地点でも荷重を支えられる確率を **12.0%** と予測しました。足首のシミュレーションでは、地点505で **48回中48回**、地点489で **48回中3回** 支えられました。

[![予測誤差マップ](docs/g1-unseen-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja&a=505&b=489&seed=1731&d=29&ms=510#unseen)

地図上の地点を選び、48通りの荷重を試せます。2,584地点を均等に扱うとニューラルネットのブライアスコアが低く、6種類の地形を均等に扱うとロジスティック回帰の方が低くなりました。3つの学習シードで共通の結果です。斜面の評価地点は4か所だけです。

## 2台とも立ち直ったのに、なぜ片方だけ失格なのか

[Go2の着地チャレンジ](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja)を開くと、**1,742 ms**の場面で止まっています。Aの右後脚の上部と床の隙間は0.994 mm。モデルの接触マージンである1 mmを下回り、接触と判定されました。**1,966 ms**からは4本の脚で安定して立っていますが、失格の判定は残ります。

[![同じ時刻のGo2の姿勢と床までの距離、制御器の設定を比較](docs/landing-grid/go2-grid-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja&theme=dark)

[**780通りの着地を再検証**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja&preset=example#controller) · 初期設定のまま**780通りを評価**すると、Bの判定と安定時刻が一致した件数と、全項目が一致した件数を確認できます。差がある姿勢を選ぶと3Dで再生できます。

[![780通りの着地を再検証](docs/landing-grid/audit-ja.png)](docs/go2-grid.md#reproducing-a-new-submission)

1. Bの股関節のゲインを変え、**24通りで試す → 残りを評価**の順に進みます。初期設定の例では24通りすべてで成功しますが、780通りに広げると26通りで失敗します。
2. [着地マップ](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja#map)で**片方だけ成功**を選び、脚ごとの接地の記録を開きます。**この画面のリンクをコピー**または**PNG**で場面を共有できます。名前は含まれません。
3. 全件の評価後、結果のCSVと実行記録のJSONを手元に保存します。参加する場合は公開用の表示名とGitHubのユーザー名を入力し、**提出ファイルをダウンロード**します。[指定フォルダー](web/landing-grid-entries/README.md)に、小文字のユーザー名をファイル名にしたJSONを1つだけ追加し、プルリクエストを送ります。

[公開ランキング](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja#leaderboard)は成功数の多い順です。同数なら成功した試行の安定化時間の90パーセンタイル（P90）が短い順です。両方が同じ場合は同順位、成功が0件の場合は順位が付きません。操作例と手元での試行は集計対象外です。

[**自分の制御器と1位を比較**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja#map) · 自分の制御器を **B** に設定し、**1位をAに設定** を押します。ランキングの **Aに設定** から対戦相手を選ぶこともできます。カードを選ぶと、片方だけが回復した姿勢や、安定までの時間に差が出た姿勢を3Dで再生できます。

[![次に再生する姿勢と安定までの時間差を示す4枚のカードと着地マップ](docs/landing-grid/compare-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja#map)

初期設定ではBだけが回復した姿勢は2通りです。両方が回復した752通りのうち、452通りではAが先に安定しました。 [**Bが60 ms早く安定した場面**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja&height=44&roll=-31&ms=1506#compare) · [模擬提出1件・10件・50件の検証データ](docs/landing-grid/additions/)

[接触の基準を0.95 mmに変える](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ja&cutoff=0.95#margin)と、基準の制御器は元の軌跡を再採点した場合に754通り、物理計算からやり直した場合に753通りで成功します。[データと再現手順](docs/go2-grid.md)

**[同じしきい値で、なぜ判定が分かれるのでしょうか。](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?lang=ja)** 高さ40 cm、傾き−31°で記録された最小の隙間は0.988347 mmです。この記録を0.95 mmで再採点すると成功します。ところがモデルの設定を0.95 mmにして落下させると、左後脚と床の隙間が**0.949766 mm**まで縮まり、失敗します。軌道に差が出るのは1,742 msです。[反対側に傾けた例も確認できます。](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?lang=ja&roll=31&margin=0.99&ms=1744&view=detail&shapes=1)

[![2 ms刻みの隙間と左後脚の断面。再採点では成功し、再実行では失敗する](docs/landing-grid/go2-margins-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?lang=ja)

## G1 · 滑りやすい区間を抜けたら成功？

[4.500秒で止めた画面](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ja&case=after&ms=4500#replay)で **+2 ms** を押してみてください。右のロボットは4.320秒に区間を抜けています。骨盤の高さが基準の0.50 mを3.77 mm上回る位置から、0.13 mm下回る位置に移り、4.502秒で転倒と判定されます。体が傾いていても、骨盤が基準より高ければ、その時点では「転倒なし」と表示されます。区間を抜けて、8秒間の試行が終わるまで転倒しなければクリアです。

[公開ランキング](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ja#leaderboard)の「歩幅を縮める」は、上の例と速度の倍率が異なります。コース名を選ぶと最初から再生できます。オレンジ色の時間を選ぶと、区間を抜けてから[30 ms後に転倒した場面](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ja&course=slick&ms=4250#replay)や[194 ms後に転倒した場面](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ja&course=fast&ms=4314#replay)に移ります。片方の画面をドラッグすると両方の視点が動きます。**衝突形状** に切り替えると、接触判定に使う小さな球が足裏に4個ずつ見えます。

| 摩擦をさらに下げた区間で4.250秒に転倒 | 歩幅を縮めたときの4コースの結果 |
| --- | --- |
| [![2台の骨盤の高さと転倒時刻。右は基準を2.69 mm下回った。](docs/landing-grid/g1-run-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ja&theme=dark&course=slick&ms=4250#replay) | [![2コースをクリア。残りの2コースでは区間を抜けてから30 ms後と194 ms後に転倒。](docs/landing-grid/g1-board-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ja&theme=dark#leaderboard) |

[制御器の提出方法](web/slip-entries/README.md) · [判定方法と試行条件](README.md#g1-low-grip-recovery) · [スコアの元データ](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/leaderboard.json)

## Go2 · 45分で学ぶ着地制御

**[どちらが先に安定するか予想してみましょう。](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja)** 次に股関節のゲインだけを変えます。成功した姿勢の数が多い制御器でも、500 ms以内に限ると逆転するでしょうか。[制限時間を変え](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja&stage=3&criterion=byTime&rollDeg=31&ms=1742#scores)、[結果が分かれた姿勢を再生できます。](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja&stage=2&rollDeg=31&ms=1742)

[![同じ高さと角度から落下する2台のGo2と、どちらが先に安定するかを予想する実習画面](docs/classroom/predict-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja)

[受講者用ノートブック](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2.ja.ipynb) · [指導ガイド](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.ja.html) · [提出物の確認](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja#compare) · [オフライン教材](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip) · [得点の検証方法](docs/classroom.md)

受講者は再生リンク、元データの2行、採点方法、結論の限界を実習シートに保存できます。教員は一度に12件まで端末上で比較し、受講者が選んだゲインで全780姿勢を再計算できます。

## FR3 · 手首の信号が50 ms止まると？

[**成功から失敗へ**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ja&case=11) · [失敗から成功へ](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ja&case=0) · [最大荷重の逆転](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ja&case=10&mode=live&phase=1750) · [手法とデータ](docs/fr3-clearance/)

[![FR3 · 手首の信号が50 ms止まると？](docs/fr3-clearance/ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ja&case=11)

平行四辺形のソケットでは、正常時に壁との隙間が **0.223 mm** ありました。手首の値を最後の50 msだけ固定すると、深さは24 mmを超えても壁と **0.056 mm** 干渉しました。ほかの2条件では逆に成功に転じました。12条件、学習シード1つの予備実験です。

## FR3 · 記録開始を 0.5 ms 遅らせると、最大荷重はどう変わる？

[**2 つの制御器の最大荷重を 3D で比較**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [0 µs から記録](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=0&magnify=2#replay) · [最初の接触](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=first&phase=500&magnify=2#replay) · [再挿入時の接触 · 1,500 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=retry&phase=1500&magnify=2#replay)

動作はそのままで、壁面荷重を 2 ms ごとに記録します。**0 µs** から記録すると、関節情報だけを使う A の最大荷重が **1.71 N** 大きくなります。**500 µs** を選ぶと、関節情報に手首の力覚を加えた B のほうが **45.05 N** 大きくなります。どちらも目標の深さに届かなかったという結果は変わりません。

[![FR3 の接触断面。A は 3.69450 秒で 158.418 N、B は 2.93850 秒で 203.466 N を記録。下のボタンで 8 通りの記録開始時刻を選べます。](docs/fr3-recording/peaks/pair-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay)

**個別に表示** ではそれぞれの最大荷重の瞬間を並べます。[**B に合わせる**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&sync=b&magnify=2#replay)を選ぶと、B が最大荷重に達した瞬間の A の荷重は **117.295 N** です。**− / +** で 250 µs ずつ進めたり戻したりできます。**スロー再生** で接触前後の動きも確認できます。

<details>
<summary>どの測定点がピークを捉えたのか。16 ms の波形と全 324 組の結果を見る</summary>

[![B の壁面荷重を 250 µs 刻みで示した波形。0 µs 開始では見逃す 2.93850 秒のピークを 500 µs 開始で捉えます。](docs/fr3-recording/peaks/trace-ja.svg)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay)

記録開始時刻を 8 通りに変えて最大荷重の大小が逆転したのは 324 組のうち 1 組です。全結果を調べた後でこの例を選びました。[検証方法と限界](docs/fr3-recording/peaks/#日本語) · [8 通りの記録](docs/fr3-recording/peaks/example.csv) · [全組の比較表](docs/fr3-recording/peaks/pairs.csv)

</details>

## FR3 · 手首の力覚はいつ役立つ？

[−1.6 mmで再生](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja)したら、[ずれを+1.6 mmに反転](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&x=1.6&ms=3146)してみてください。ソケットも2つの制御器も同じです。手首の力覚を使うと挿入に成功したのに、ずれの向きを変えると今度は入口に引っかかります。

[![3.726秒のFR3の断面。関節のみでは深さ0.89 mmで止まり、手首の力覚を加えると25.94 mmまで入ります。](docs/fr3-shapes/pair-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja)

[実験結果](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja#findings)で成功や失敗に転じた件数を選ぶと、各試行を再生できます。探索を伴う実演で学習した場合、力覚を加えると8件が成功に、7件が失敗に転じました。直進のみの実演ではそれぞれ21件と6件でした。比較には同じ54条件と3つの学習シードを使いました。積分刻みを粗くすると、成功数の増減幅の差が逆転する場合があります。

[初回接触](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&ms=1864) · [条件マップ](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja#map) · [手首の入力を50 ms固定](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&freeze=50#inputs) · [実験設計と再現手順](docs/fr3-shapes.md) · [データ ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/data/fr3-shapes.zip)

**[接触の瞬間を3Dで1ステップずつ見る](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998000&phase=0&frame=3998000&magnify=2#replay)**。3.99800秒の時点で、Bの壁面荷重は147.527 Nです。**＋** を押して250 µs進めると、**264.448 N** に跳ね上がります。接触点を拡大し、両方の姿勢と力をJSONで保存できます。

| [接触点を拡大](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay) | [記録の開始時刻をずらす](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) |
| --- | --- |
| [![3.99825秒のFR3の接触状態](docs/fr3-recording/contact-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay) | [![2 msの記録間隔はそのままに、開始時刻を8通りに変えた結果](docs/fr3-recording/clocks-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) |

同じ動きを2 ms間隔で記録しても、[0 µsから始める場合](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3240&us=3240000&phase=0&frame=3240000&magnify=2#sampling)と[250 µsから始める場合](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling)では、最大荷重に **96.998 N** の差が出ます。最後の2 msを除くと、8通りの開始時刻で得たピークの最大値と最小値の差は **0.378 N** に縮まります。[全648試行の結果と検証方法](docs/fr3-recording/)

## 研究レポート

**[04 · 転ばなければ通過なのか](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=ja)**　通過12件、転倒4件、未通過1件。棒を選ぶと平地と比較できます。

[![04 · 転ばなければ通過なのか](docs/report04-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=ja)

[Research Workspace](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ja) · [JSON · 17](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.json) · [MuJoCo · 2 ms](reports/04/README.md)

**[03 · 何が判定を変えるのか](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ja)**　棒を選ぶと同じ条件の3Dシーンが開きます。Go2はHip39の方が2回多く成功しましたが、両方が成功した752姿勢のうち452姿勢ではReference PDの方が速く安定しました。G1は予測が同じ2地点で、48通りの荷重のうちそれぞれ48通りと3通りに耐えました。FR3の11番では手首信号が50 ms止まると、記録された最大荷重が84.47 Nから154.25 Nに上昇しました。

[![3つの実験のプレビューとGo2の安定時間の比較](docs/report03-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ja)

[Go2 · 780](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ja#go2) · [G1 · 2,584](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ja#g1) · [FR3 · 12](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ja#fr3) · [CSV · 3,376](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/index.csv) · [元データとチェックサム (ZIP)](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/data.zip)

**[02 · 測定の合間に何が起きたか](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja)**　FR3がプラグを挿し込むとき、ソケットの壁面にかかる荷重は3.99800秒の時点で147.527 Nでした。わずか0.25 ms後には264.448 Nに達しています。[接触の瞬間を3Dでコマ送りにし](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ja&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling)、[記録の開始を250 µs遅らせてみましょう。](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&every=2000&phase=250#p9)同じ動きでも、記録するタイミングだけで最大荷重に1 Nを超える差が出るのは何件でしょうか。

[![ダークテーマの研究レポート第2号。FR3の荷重波形と3つの記録時刻、Go2の着地、G1の転倒、プラグのずれの向きを比べる実験](docs/display/between-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=2&lang=ja&theme=dark)

[648本の軌道を比較](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&metric=spread&rank=1#p10) · [Go2の制限時間を変更](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&deadline=686#p3) · [G1が転倒する直前の182 ms](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&slip=4#p5) · [FR3の判定が入れ替わった15件](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&cell=138#p7) · [データの重複を確認](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ja&key=2&pair=4609#p11)

ブラウザーで[10問の実習](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=ja)に取り組めます。検証用のZIPには、シミュレーションの元データ19ファイルと3言語の実行済みノートブックが入っています。オフラインでもPythonの標準ライブラリだけで表の数値を再計算できます。

[日本語版PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples-ja.pdf) · [オフライン版HTML](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples.html) · [Jupyter実習とデータ](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/between-samples-checks-f501394.zip) · [SHA-256](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/SHA256SUMS) · [実験方法と引用情報](reports/2026-12-02/README.md)

**[01 · 同じ動作、異なる結果](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=ja)**　歩行中のG1を240 Nの力で押しました。押すタイミングを50 ms遅らせると、なぜ転ばずに済んだのでしょうか。[プレビュー](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=1&lang=ja)で時刻を選ぶと、その瞬間を3Dで確認できます。

[![ダークテーマの研究レポート。押し始めてから862 ms後のG1の姿勢と骨盤の高さ、FR3とGo2の実験へのリンク](docs/display/reports-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=1&lang=ja&theme=dark)

[Go2の着地姿勢780通り](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=ja&height=48&roll=31#p8)を比較したり、[荷重45番を除く](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=ja&omit=45#p11)とG1の順位がどう変わるかを確かめたりできます。全13ページに掲載した結果はシミュレーションで得たものです。実習用ZIPのデータと3言語のJupyterノートブックを使えば、6つの比較結果を再計算できます。

[日本語版PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-results-ja.pdf) · [オフライン版HTML](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-results.html) · [Jupyter実習とデータ](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-checks-cded23c.zip) · [SHA-256](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/SHA256SUMS) · [作成手順と引用方法](reports/2026-12/README.md)

## 研究と再現性

[**G1の転倒判定前後の2 msを調べる**](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja&case=g1&ms=4500)。骨盤の高さは基準より3.77 mm上から、次のステップで0.13 mm下に移ります。視点を回し、選んだ時点をリンクで共有できます。

[![4.500秒のG1、0.50 mの基準面、骨盤の高さのグラフ、2 msずつ送るボタン](docs/research/research-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja&case=g1&ms=4500&theme=dark)

[Go2の制限時間](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja&case=go2&deadline=500)を動かして780姿勢の着地結果を比べたり、[FR3の記録開始時刻](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja&case=fr3&phase=250)をずらして最大荷重に96.998 Nの差が生じる理由を確かめたりできます。各比較から元のデータに移動できます。

[検証レポート](research/aeb8c50/README.ja.md) · [検証資料ZIP](https://mosslandopendevs.github.io/physical-sim-lab/research/physical-sim-lab-validation-aeb8c50.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/research/SHA256SUMS) · [研究ページの公開時の検証](research/publication/e63fb7c/README.md#日本語) · [研究ノート15編](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja#notes) · [研究計画](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja#roadmap)

[GitHubリリース](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/validation-aeb8c50)のZIPには `aeb8c50` で確認した記録を収めています。展開したフォルダで `python3 verify.py` を実行すると、オフラインで検査できます。[検算手順](research/aeb8c50/README.ja.md#オフラインで検算する)に従えば、元ファイルから三つの結果を再計算できます。

## 0.1 mmの差で何が変わるか

[FR3の挿入過程を拡大してみましょう。](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ja)同じアームとソケットを使い、接触の時定数を20 msに固定して、目標位置を横に0.1 mmずらしました。**どちらも挿入の完了条件を満たしませんが、原因は異なります。**

| 目標位置のずれ | 4秒後の深さ | 最終的な横ずれ | 結果 |
| --- | ---: | ---: | --- |
| +3.2 mm | 24.80 mm | 2.329 mm | 深さは十分でも、中心からのずれが2 mmを超える |
| +3.3 mm | 0.54 mm | 3.186 mm | ソケットの入口で止まる |

**片側のみ接触**を選ぶと、両方の3D画面が2.434秒で止まります。2 ms進めると、深さの差が0.826 mmから1.030 mmに広がります。**片側のみ ≥ 24 mm**を選ぶと、3.170秒の前後40 msの深さをグラフで確認できます。深さが24 mmに達しても、横ずれが許容範囲を超えると挿入は失敗です。

3D画面の上にある**比較表示**を選ぶと、その時点で一時停止し、両方の3D画面とグラフ、時刻を選ぶボタンが一画面に収まります。スマートフォンを横向きにするとボタンが右側に移ります。**実験に戻る**かEscキーで閉じても、選んだ時刻と実験条件は変わりません。

比較表示で各グラフの下の「初回接触」または「最大荷重」を選ぶと、両画面が実験開始から同じ経過時間で止まります。荷重グラフには記録の範囲内で前後40 msを表示します。初期設定ではAの最大荷重は2.416秒で146.5 Nです。Bの記録上の最大荷重は最終サンプルの4.000秒で160.1 Nとなり、このときAは16.0 Nです。

「最大荷重差」を選ぶと、同じ時刻の荷重差 |A − B| が初めて最大になる時点で両方の3D画面と荷重グラフが止まります。0秒から4秒の最終サンプルまで、2 ms間隔の2,001点を比較します。初期設定では2.490秒で153.7 Nです（A 0.0 N、B 153.7 N）。荷重が全点で一致すると0 Nを表示し、ボタンは無効になります。荷重の欠損や時刻のずれがある場合は再生できません。シミュレーションの結果から実機の荷重やサンプル間・記録終了後の最大値は判断できません。

**比較表示 → 荷重しきい値**で両グラフの破線が示すしきい値を変更できます。超過区間を選び、最初・最大・最後のサンプルに移動できます。初期設定の模擬試験では、Aは140 Nを **52 ms** 超えます（黄色、短時間）。Bは記録末尾まで **1,636 ms** 超え続けます（上端に実線のある赤色、継続）。継続条件を100 msから20 msに下げると、両方が継続に分類されます。

**一瞬のピークか、押し続けたのか。** 模擬試験で140 Nを超えた分の力積は **Aが0.173 N·s、Bが22.916 N·s** です。グラフ下の累積値を選ぶと、両方の3D画面とグラフが、その累積値の半分に初めて達した時点（Aは2.402秒、Bは3.340秒）に移ります。バーは各試行の累積割合を示します。20 Nに下げると、Aは29回再びしきい値を超え、Bは最初の超過から記録末尾まで超えたままです。

各ステップでしきい値を超えた分に0.002秒を掛けて合計します。超過時間は全区間の合計です。再超過は一度しきい値以下に戻ってから再び超えた回数で、初回は含みません。継続条件を変えても区間の分類だけが変わります。実機の損傷やその原因は判断できません。

水色の破線は選択区間の直前のサンプルにおける各プラグの輪郭です。最初の超過、最大荷重、最後の超過、しきい値以下に戻った最初のサンプルを比較できます。Aは2.418秒で65.416 Nに下がっても接触しています。「片側のみ接触」は区間の開始から最後の超過の40 ms後までの記録を調べ、接触状態（荷重 > 0.05 N）が初めて異なる時刻を示します。2.434秒ではBだけが接触し、深さの差は0.826 mmです。この時間関係だけでは原因を特定できません。Bはしきい値以下に戻る前に記録が終わるため、「記録末尾」と表示します。セッションストレージが利用できる場合、同じタブで再読み込みすると区間と時刻が復元されます。

初期姿勢を除き、しきい値を連続して超えた計算ステップごとに2 msを加算します。時刻は各ステップの終了時点を示し、しきい値と等しくなると区間は途切れます。しきい値は模擬試験の分析用で、実機の安全限界を示すものではありません。4秒以降にBの荷重がいつ下がるかは判断できません。

各3D画面の下に、挿入深さ（上段）と接触荷重（下段）を表示します。表示区間に合わせて両試行の目盛りをそろえ、荷重が0.05 Nを超えた区間を下端の帯で示します。グラフをタップまたはドラッグするか、矢印キーで時刻を選べます。2.434秒では、Aは接触が途切れ（0.0 N）、Bは深さ0.60 mmの位置でまだ148.7 Nの荷重を受けています。荷重は大きさのみを示します。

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

## 測定値を1回分だけ復元すると？

[同じモデル、同じ位置で2台を比べます。](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1&lang=ja)最後の50 msは手首の測定値が更新されません。Bにだけ2.110秒の測定値を渡すと、Aは深さ**0.32 mm**で止まり、Bは**25.98 mm**まで入って挿入状態を維持します。[復元前後の比較](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?lang=ja#repair)で失敗に転じた件数を選ぶと、復元が裏目に出た位置も確認できます。

[![2台のプラグの断面と手首の6軸信号、時点ごとの重み、挿入深さ](docs/display/fr3-wrist-pair-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1&lang=ja)

同じシードで2.110秒の測定値を復元すると、**168か所で新たに挿入を維持でき、10か所で失敗に転じました**。計30,720件の復元実験では、2通りの学習方法のいずれも、全3シードで重みが最大の時点を選んだときの維持回数が無作為に選んだ場合の期待値を下回りました。

[信号の停止時間を変えてみましょう。](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?lang=ja&scanMs=60#duration)学習中に短い信号停止を経験した2モデルを、同じ1,024か所で試しました。**50 ms**では全シードでMLPの方が挿入状態を多く維持できました。**60 ms**ではシードによって順位が分かれ、**70 ms**では3シードともトランスフォーマーが上回りました。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/fr3-wrist-ja-dark.svg">
  <img alt="13通りの信号停止時間と3シードで比較した挿入維持回数。50 msではMLPが、70 msではトランスフォーマーが全シードで上回ります。" src="docs/fr3-wrist-ja-light.svg">
</picture>

**自分の予測も試せます。** [NumPy実習キット](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist-kit.zip)を展開し、`python fr3_wrist_example.py`を実行します。[ブラウザの採点画面](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?lang=ja#practice)で`commands.json`を開き、まず64か所、次に全1,024か所で試してください。`propose`を書き換えれば自分の手法と比較できます。ファイルと順位はこのタブだけに残ります。評価条件を公開した練習用の課題です。

[タブレット画面](docs/display/fr3-wrist-main-ja.webp) · [復元前後](docs/display/fr3-wrist-restore-ja.webp) · [採点画面](docs/display/fr3-wrist-practice-ja.webp) · [実験方法と再現手順](docs/fr3-wrist.md)

## 挿入の位置補正に、推論は何回必要？

[同じモデルで推論を1回と16回に切り替えてみましょう。](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ja) 手首で力とトルクを25回計測し、プラグをどこへ動かすかを決めます。最初の例では1回の推論だと入口から0.31 mmで止まり、16回だと深さ25.98 mmで挿入を維持できました。

時間刻みが0.25 msで信号が正常なとき、学習した制御器の中で最も多く挿入を維持できたのは、3つのシードとも**補正量を直接予測する回帰モデル**でした。ただし、[最後の50 msで信号が止まると](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ja&x=-3.6&y=-1.2&c=0.7&t=14&a=Regressor&b=Regressor&rb=frozen&channel=0&frame=1055&zoom=1#signals)、シード1731の維持回数は1,024件中638件から248件に減りました。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/fr3-step-ja-dark.svg">
  <img alt="5種類の推論方法と3つの学習シードで比較した挿入の維持回数。最後の5点を固定すると、すべての組み合わせで回数が減りました。" src="docs/fr3-step-ja-light.svg">
</picture>

ブラウザーとPythonでそれぞれ50,176件を実行し、[7件で維持判定が分かれました。](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ja#boundary) 両方の補正指令をそれぞれの環境で試した結果を2 ms刻みで追えます。[壁との隙間の基準を変えた場合](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ja&um=50#sensitivity)も確認できます。ここでの微小な差はシミュレーションの数値感度を示します。

[タブレットでの3D比較](docs/display/fr3-step-ja.webp) · [手首の信号と補正の軌跡](docs/display/fr3-freeze-ja.webp) · [実験データのZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/data/fr3-step.zip) · [再現手順](docs/fr3-step.md#reproduce)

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

## 同じ高さを測ったのに、なぜ片方だけ落ちるのか

[G1の足を石の上の2か所に下ろしてみます。](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja) 40 mm間隔で測った28点の高さはすべて同じです。ところが、共通の荷重条件48通りのうち、足場が荷重を支えられたのは左が**3回**、右が**48回**でした。ここではG1の左足首に仮想の荷重をかけ、足元の安定性を調べます。全身の動きは別の歩行実験で確認できます。

[![同じ力を加えるとAは石から滑り落ち、Bは踏みとどまります。ブラウザーでの再生を10分の1の速度で収録しました。](docs/display/g1-fall-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja&theme=dark&ms=510&d=29)

- [測定間隔を10 mmに狭めます。](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja&pitch=10#scan) 325点のうち36点で高さが異なります。40 mm間隔のモデルでは両地点とも24.7%だった支持確率が、10 mm間隔で学習したモデルでは6.0%と95.4%に分かれます。落下の条件は同じです。
- [センサーだけをX、Yの両方向に20 mmずらします。](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja&pitch=10&dx=20&dy=20#alignment) ブラウザーで再び推論すると、右側の予測値は95.4%から49.0%に下がります。
- [集計の重み付けを変えてみます。](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja&center=0&outer=100&seed=37&region=terrains#mix) 時間刻みが2 msで、両軸のうち大きい方の位置ずれが20 mmの場合、2,588地点を均等に扱うと40 mm間隔の予測誤差が最小です。7種類の地形を均等に扱うと、3つのシードすべてで20 mm間隔が首位になります。グラフの点を選ぶと、その荷重条件を外した場合の順位も確認できます。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/g1-foothold-ja-dark.svg">
  <img alt="40 mm間隔の測定値は一致しても、荷重を支えられた回数は3回と48回。センサーの位置ずれと地形の重み付けによって、ブライアスコアの順位が変わります。" src="docs/g1-foothold-ja-light.svg">
</picture>

[地点1585で384回の落下を検証できます。](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ja&a=1585&b=1585&mode=step&d=1&ms=600&metric=support&view=contact#audit) ChromeとWebKitでそれぞれ993,792回の落下を再現したところ、支持の判定と失敗の要因はすべてネイティブ版と一致しました。最終接触点には差が出ることがあります。積分と制御の更新間隔を2 msから1 msに変えると、**496,896組のうち11,945組**で支持の判定が変わりました。

[タブレット画面](docs/display/g1-drops-ja.webp) · [位置ずれのヒートマップ](docs/display/g1-offset-ja.webp) · [重み付けと順位](docs/display/g1-mixture-ja.webp) · [接触の検証](docs/display/g1-audit-ja.webp) · [保存した図](docs/display/g1-scan-figure-ja.webp) · [実験データ](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=foothold) · [再現手順](docs/g1-foothold.md)

## 最後の2 msで着地の判定は変わるか

[G1の足を同じ足場に下ろして比べます。](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja) 物理計算の刻み幅はどちらも0.25 msです。トルクの更新周期だけを変え、Aは2 ms、Bは0.25 msに設定します。[598 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&value=598)では両方とも支持条件を満たします。[600 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&value=600)になると接触点はAで1点、Bで5点。接触点を結んで三角形を作れるのはBだけです。

[![同じ荷重をかけたG1の足首。最後の40 msに行った21回の判定で、Aは20回、Bは全21回で支持条件を満たしています。](docs/display/g1-clocks-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&theme=dark)

足の位置と荷重をそろえた**124,224組**で比べると、支持条件を満たした回数は598 msではAが50回多く、600 msでは逆にBが84回多くなりました。最後の時点でAだけが条件を満たしたのは828組、Bだけが満たしたのは912組です。[棒グラフで判定時刻を動かす](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja#effect)ほか、判定基準を[21回中11回以上](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&rule=votes&value=11#grid)や[21回すべて](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&rule=votes&value=21#grid)に変えられます。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/g1-clocks-ja-dark.svg">
  <img alt="判定が分かれたのは最終時点だけで比べると1,740組、過半数を求めると301組、全21回での支持を求めると4,554組です。" src="docs/g1-clocks-ja-light.svg">
</picture>

**[地形の重み付けで順位は変わるでしょうか。](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja#weights)** 600 msの時点で、足の位置と向きの組み合わせを1通りずつ同じ重みで数えると、Bの成功率が0.0676ポイント上回ります。7種類の地形に同じ重みを付けると、今度はAが0.1017ポイント上回ります。斜面で試したのはわずか4通りです。[すべての配置で荷重条件45を除く](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&omitDraw=45#weights)と、再びBが上回ります。[除いた条件を18°の斜面で再生](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&site=2584&d=45&omitDraw=45#stage) · [計算方法](docs/g1-clocks.md#what-happens-if-every-terrain-has-the-same-influence)

[![地形別の成功率の差と48通りの荷重条件。地形ごとに同じ重みを付けた場合、600 msの判定で唯一順位が逆転する45番に◇が付きます。](docs/display/g1-weights-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&theme=light&omitDraw=45#weights)

7通りの設定で計算した869,568件のうち、[ネイティブ版MuJoCoとNodeの最終判定が分かれた1件](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&auditMs=515.5#exception)を開き、**このブラウザー**を選んで手元での再計算結果と比べてください。[丸めの実験](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ja&probeMs=34&neighbour=-1#precision)では、この1件でトルク計算に使う値を一度だけ変え、どの時刻に判定が変わるかを調べました。仮想荷重をかけた片足首のモデルで、実機の歩行安定性は評価できません。

[刻み幅と制御周期](docs/display/g1-timing-ja.webp) · [接触点の比較](docs/display/g1-exception-ja.webp) · [丸め実験の画面](docs/display/g1-precision-ja.webp) · [48通りの荷重](docs/display/g1-loads-ja.webp) · [実験方法と再現手順](docs/g1-clocks.md)

## G1 を押すタイミングを 50 ms ずらすと？

[2 つの歩行を並べて再生します。](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ja&theme=dark) 左向きに 240 N の力を 100 ms 加えます。右足で体重を支えているときに押すと、862 ms 後に転倒します。50 ms 遅らせると、すでに左足に体重が移っています。この場合は転倒を免れますが、8 秒後には出発時の進路から左に 2.29 m 外れます。

[![50 ms の差で変わる G1 の姿勢と骨盤の高さ](docs/display/g1-balance-figure-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ja&theme=dark)

- [左右の足の荷重と 8 秒間の軌跡](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ja#phase-map)を見ながら、押すタイミングを選んでください。100 ms 押した試行のうち、転倒せずに速度が目標範囲に戻ったのは 1,818 件。そのうち 898 件は、押さずに歩いた場合の終点から 1 m を超えて離れました。
- [力を半分にして押す時間を 2 倍にする](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ja&mode=duration&a=600&ms=772)と、2,048 組のうち 61 組で転倒を免れ、36 組で新たに転倒しました。リンク先では弱い力で長く押したときだけ倒れます。
- [関節の動きとモータートルクから推定した力](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ja&window=push&ms=40&rate=0.1#signals)を、実際に加えた力と比べられます。押した時間帯は既知とし、推定値は歩行制御に使っていません。

**トルクを記録どおりに再生すれば、歩き続けられるか。** [同じ歩行を 4 通りの方法で再生](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/?lang=ja)すると、トルク指令だけを再生した場合は、押さなくても 4.398 秒で転倒します。別の検証では、ブラウザで記録したトルク指令をネイティブ版 MuJoCo に与えると、129 件すべてで転倒しました。目標角度と現在の関節の状態からトルクを計算し直すと、元の転倒 10 件を含む全 129 件で判定が一致しました。軌跡には差が残ります。

[![記録したトルクの再生と関節フィードバックを比較する画面](docs/display/g1-feedback-figure-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/?lang=ja)

[足の荷重と移動経路](docs/display/g1-phase-ja.webp) · [外力 4,096 条件を絞り込む](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=balance&file=sweep.csv&metric=drift#viewer) · [実験データ ZIP](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/g1-balance.zip) · [再現手順と制約](docs/g1-balance.md)

## 着地条件が変わると、順位も変わるか

[![落下開始から1.8秒後。左は4本の脚で立ち、右は転倒しています。](docs/display/go2-pair.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?lang=ja)

[Go2の着地回復マップ](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?lang=ja)で780通りの初期姿勢から1つを選びます。高さ40 cm、傾き8°では減衰重視のPDが20 ms先に安定しましたが、28°では基準PDが38 ms先に安定しました。2つの制御器は剛性と減衰のゲインが両方とも異なります。[1,560件の試行記録](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/recovery.csv) · [タブレット表示](docs/display/go2-ja.webp)

## 集計結果から3Dでの再生へ

[データライブラリー](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja)ではFR3・G1・Go2の研究データを**10種類、CSVファイル71点、計547,951行**公開しています。うち424,425行から、該当する試行や集計対象の代表例を3Dで開けます。総行数には学習用の入力や繰り返し測定、集計結果も含みます。[判定の分かれた1組](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&a=6&site=1879&draw=13&lang=ja#viewer)を選ぶか、[制御周期の実験データ一式](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/data/g1-clocks.zip)をダウンロードしてください。

[![10種類の研究データとFR3の最大荷重を測った3つの条件](docs/study-catalog/overview-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=shapes)

**[2つの学習データに共通する位置は？](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=probe&join=xy&pair=4609#overlap)** 接触探索の実験と関節・手首のセンサーを使った実験をX・Y座標で照合すると、5,156か所が一致します。そのうち17か所は一方で学習に、もう一方で検証に使われました。すきまと接触の時定数まで一致する4,920組では、学習・検証の区分も一致します。図の点を選んで両方の元データを開いたり、照合したペアをCSVで保存したりできます。

[![同じ座標ですきまと時定数が異なるFR3の学習・検証データを比較](docs/study-catalog/split-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=probe&join=xy&pair=4609#overlap)

**[G1の落下を21時点で再判定する](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=clocks&file=switches.csv&row=1796#record)** から **この行を再計算** を選んでください。支持に成功したのはAが17回、Bが14回です。時刻を選ぶと2つの軌跡を同時に開けます。G1の足首に関する集計表7点、計99,394行を[検証コマンド](docs/study-catalog.md#verify-a-download-or-a-citation)で元データから再計算できます。

[![560～600 msの各時点での支持判定と入力ファイルの照合結果](docs/study-catalog/checks-ja.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=clocks&file=switches.csv&row=1796#record)

[FR3の最大荷重を記録した11行目](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=shapes&file=data%2Fsampling.csv&row=11#record) · [Go2の接触マージンを0.95 mmに変えて再計算した1,190行目](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=landing&file=margins%2Fnative.csv&row=1190#record) · [出典と単位](docs/study-catalog.md) · [検証済みの30例](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/examples.json)

**行情報のJSON** には、丸める前の値、元の表と該当行のSHA-256、再生リンクが入ります。引用する場合は元の表と一緒に保存してください。

[G1の足首の実験結果](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=foothold&file=support.csv&site=489#viewer)は、1行につき同じ地点で荷重条件を48通り試した集計です。[表示例](docs/display/library-foot-ja.webp)の3Dボタンから、2 ms刻みと1 ms刻みを並べて比較できます。

[手首センサーの実験145,408件](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=wrist&file=tail.csv&metric=errorMm#viewer)から条件を選べます。1回分の測定値を復元した記録を開くと、Aに復元前、Bに復元後を表示します。

[同じ位置で 8 種類の制御器を比較する](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=transfer&file=dt-250us.csv&metric=marginMm&clearanceMm=0.375&timeMs=23&dxMm=-2.75&dyMm=-1.75#viewer) · [タブレット画面](docs/display/library-matched-ja.webp)。行番号を選ぶと、同じ実験条件の試行をまとめて確認できます。G1 では押し方をそろえて歩行位相ごとの結果を比べます。

[挿入を維持できた512条件](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=transfer&file=dt-250us.csv&metric=marginMm&controller=FusionMix&result=Held#viewer)について、プラグと壁の最小すきまを調べられます。棒グラフを選ぶと、その範囲に該当する行だけが残ります。各行の**3D**を押すと、左側にその条件の試行が表示されます。選択した行だけをCSVで保存したり、ダウンロードしたファイルのSHA-256をブラウザ内で照合したりすることもできます。

[データの絞り込み画面](docs/display/library-subset-ja.webp) · [6軸接触探索のデータ](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=probe) · [関節と手首のデータ](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ja&set=transfer)

## 次に試せること

- [荷重中心の測定に偏りがあると、どの方策が有利になるか](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy&lang=ja)。学習に使わなかった100条件で固定補正と2つの学習モデルを比べ、観測値に0.75 mmのバイアスを加えます。
- [学習時の乱数シードを変えても結果は同じか](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&lang=ja)。同じ実演データで5回学習したところ、2,130条件のうち48条件で、最後の0.20秒間に挿入状態を維持できるかどうかが変わりました。
- [自分の制御器でどれだけ早く姿勢を立て直せるか](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/?lang=ja)。Go2の着地条件を固定して関節ゲインを調整します。ランキングに参加するには、評価済みのJSONファイルをGitHubのユーザー名で保存し、[提出先](web/landing-entries)に追加してプルリクエストを送ります。マージ後に公開記録が更新されます。
- [建物自身の影と冷房負荷の関係](https://mosslandopendevs.github.io/physical-sim-lab/solar/?lang=ja)や[前室の扉を開けたときの気流の変化](https://mosslandopendevs.github.io/physical-sim-lab/door/?lang=ja)も比較できます。

[FR3データの一括ダウンロード](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/fr3-research.zip)にはCSVファイル12個と学習済みの重みファイル5個が含まれます。全16,605行には同じ条件での反復試行が含まれます。実機での校正は行っていません。建物モデルは教育用の例であり、設備設計や安全性の判定には使用できません。外部ビューアで開く実験には、リンク先の表示設定が適用されます。

[再現手順](docs/insertion.md#reproduce) · [データの構成](docs/fr3-data.md) · [全実験の解説とソース](README.md#run-the-3d-demos)

---

Authoring: **AI-assisted · human-reviewed** (the December 2026 header badges) · [AI-Generated Content Labelling Policy v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

AIによる執筆補助・AI翻訳、いずれも人が確認済み（充電・荷物の受け渡し・G1の時点比較と記録の検証・実験一覧） · [コンテンツ表示方針](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

AI支援・人による確認済み / AI翻訳・人による確認済み (荷物の引き渡しの比較) · [AI生成コンテンツの表示方針](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
