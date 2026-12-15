// Keep the short label (contents), headline and summary together for each page.
// The same copy supplies the live reader, local edition, PDF and report index.
export const languages = ["en", "ko", "ja"];
const chapters = [
  [
    ["Cover", "Same motion, different outcomes", "Replay the instant a robot makes contact or loses its balance."],
    ["표지", "같은 동작, 다른 결말", "로봇이 접촉하고 균형을 잃는 순간을 3D로 다시 봅니다."],
    ["表紙", "同じ動作、異なる結果", "ロボットが物に触れる瞬間や、バランスを崩す瞬間を3Dで振り返ります。"],
  ],
  [
    ["Guide", "From a graph to a moment in 3D", "Drag the time cursor in the catalog, then choose “Open in 3D”. Both views start at the selected instant."],
    ["실험 길잡이", "그래프에서 고른 순간을 3D로 열기", "실험 목록에서 그래프를 드래그한 뒤 ‘3D로 열기’를 누르세요. 두 화면이 같은 시점에서 열립니다."],
    ["実験ガイド", "グラフで選んだ瞬間を3Dで見る", "実験一覧のグラフをドラッグし、「3Dで開く」を押してください。左右の画面が選んだ時刻でそろいます。"],
  ],
  [
    ["FR3 insertion depth", "A 0.1 mm shift changes where the plug stops", "At a 20 ms contact time constant, only the offset changed. Neither plug seated after 4 s."],
    ["FR3 삽입 깊이", "0.1 mm 차이로 플러그가 멈춘 곳이 달라졌습니다", "접촉 시정수를 20 ms로 고정하고 목표 위치만 바꿔 4초 동안 직선으로 삽입했습니다. 두 경우 모두 안착에 실패했습니다."],
    ["FR3の挿入深さ", "0.1 mmのずれで、プラグの止まる位置が変わる", "接触時定数を20 msに固定し、目標位置だけを変えて4秒間まっすぐ押し込みました。どちらも挿入の完了条件を満たしませんでした。"],
  ],
  [
    ["Contact and training", "The same sensors, different training conditions", "The arm probes sideways for 240 ms. We test at a 0.25 ms step held out from training."],
    ["접촉 탐색과 학습", "같은 센서도 학습 조건에 따라 결과가 달랐습니다", "로봇 팔이 240 ms 동안 옆으로 움직이며 소켓을 찾습니다. 학습 때 쓰지 않은 0.25 ms 간격으로 물리 계산을 해 보았습니다."],
    ["接触探索と学習", "同じセンサーでも、学習条件によって結果が変わる", "240 msかけて横に探り、学習に使わなかった0.25 msの積分刻みで評価しました。"],
  ],
  [
    ["Inference budget", "Do sixteen evaluations beat one?", "We kept the flow matching weights fixed. Even with a clean signal, the winner varied by position."],
    ["추론 횟수", "추론을 열여섯 번 하면 더 잘 맞을까?", "같은 가중치를 쓴 플로 매칭 모델을 1회와 16회로 비교했습니다. 센서가 정상일 때도 어느 쪽이 유리한지는 위치에 따라 달랐습니다."],
    ["推論回数", "推論を1回から16回に増やすとどうなるか", "重みは共通です。信号が正常でも、位置によっては1回の推論が16回を上回りました。"],
  ],
  [
    ["Restoring a wrist signal", "One fresh wrist reading at 2.110 s", "The wrist sensor repeats its last reading for 50 ms. Both arms use the same transformer. Only B gets the original measurement at one instant."],
    ["손목 신호 복원", "2.110초의 측정값을 한 번만 되살렸습니다", "마지막 50 ms 동안 손목 센서가 직전 값을 반복합니다. 두 팔에 같은 트랜스포머를 적용하고 B에만 원래 측정값 하나를 돌려줬습니다."],
    ["手首の信号の復元", "2.110秒の測定値を1点だけ戻す", "最後の50 msは手首センサーが直前の値を繰り返します。両方のアームに同じトランスフォーマーを使い、Bだけで測定値を1点復元しました。"],
  ],
  [
    ["G1 balance under a push", "Which foot bore the load when the push began?", "We pushed the walking G1 to its left with 240 N for 100 ms. Each view measures time from the onset of its own push."],
    ["G1 보행과 외력", "힘을 가한 순간, 어느 발로 버텼을까?", "걸어가는 G1을 왼쪽으로 100 ms 동안 240 N의 힘으로 밀었습니다. 두 화면의 시간은 각각 밀기 시작한 순간부터 잽니다."],
    ["G1の歩行と外力", "押された瞬間、どちらの足に体重がかかっていたか", "歩行中のG1を左向きに240 Nの力で100 ms押しました。どちらの画面も、それぞれ力を加え始めた瞬間を0 msとします。"],
  ],
  [
    ["Go2 recovery map", "A steeper tilt changes which controller wins", "Two PD controllers, 780 poses. Roll runs horizontally and starting height runs vertically."],
    ["Go2 착지 지도", "기울기가 커지자 더 빨리 일어나는 쪽이 바뀌었습니다", "높이와 기울기를 조합한 780개 자세에서 두 PD 제어기를 비교했습니다. 가로축은 좌우 기울기, 세로축은 몸통의 시작 높이입니다."],
    ["Go2の着地マップ", "傾きを変えると、先に姿勢を立て直す側が入れ替わる", "初期姿勢を780通りに変え、2種類のPD制御器を比べました。横軸は左右の傾き、縦軸は開始時の胴体の高さです。"],
  ],
  [
    ["Terrain sensing", "Same height readings. Why does one foot slip?", "We applied the same 48 virtual loads to the left ankle at two placements. A height scan with 40 mm spacing cannot distinguish them."],
    ["지형과 센서 간격", "높이 측정값은 같은데 왜 한쪽만 미끄러질까?", "왼쪽 발목에 가상 하중을 얹고 같은 48개 하중 조건으로 두 위치를 비교했습니다. 40 mm 간격으로 읽은 높이만 보면 둘을 구별할 수 없습니다."],
    ["地形とセンサー間隔", "高さの測定値が同じなのに、片方だけ滑るのはなぜか", "左足首に同じ48通りの仮想荷重をかけ、2か所の足場を比べました。40 mm間隔で測った高さだけでは両者を区別できません。"],
  ],
  [
    ["A 2 ms difference", "The lead changes in the final 2 ms", "Both integrate at 0.25 ms. A updates torque every 2 ms and B every 0.25 ms."],
    ["2 ms 차이", "마지막 2 ms에 앞서는 쪽이 바뀝니다", "물리 계산은 양쪽 모두 0.25 ms 간격으로 진행했습니다. 토크만 A는 2 ms마다, B는 0.25 ms마다 다시 계산했습니다."],
    ["2 msの違い", "最後の2 msで順位が逆転する", "物理計算の刻みはどちらも0.25 msです。トルクの更新周期だけを変え、Aは2 ms、Bは0.25 msごとに更新しました。"],
  ],
  [
    ["Terrain and load weights", "One omitted load reverses the terrain ranking", "At 600 ms, B leads by placement and A by terrain. Rankings differ at 10 of 21 scoring times."],
    ["지형 비중과 하중", "하중 하나를 빼자 지형별 평가 순위가 바뀌었습니다", "600 ms에 배치별로 똑같이 세면 B가, 지형별로 똑같이 세면 A가 앞섭니다. 21개 시점 중 10개에서 순위가 갈렸습니다."],
    ["地形の重みと荷重", "荷重をひとつ除くと地形別の順位が逆転する", "600 msでは配置別ならB、地形別ならAが優勢です。全21時点中10時点で順位が分かれました。"],
  ],
  [
    ["Numerical sensitivity", "One different verdict in 869,568 trials", "Site 1947, load 4. At 0.5 ms physics and 2 ms control, contact counts first differed at 515.5 ms."],
    ["수치 민감도", "869,568건 중 마지막 판정이 달랐던 한 건", "위치 1947번, 하중 4번. 적분 간격 0.5 ms, 제어 주기 2 ms일 때 515.5 ms에 접촉점 수가 처음 달라졌습니다."],
    ["数値の感度", "869,568試行のうち、最終判定が異なった1件", "配置1947番、荷重4番。積分刻み0.5 ms、トルク更新2 msで、515.5 msに初めて接触点の数が異なりました。"],
  ],
  [
    ["Data and verification", "How to repeat a comparison", "Search 63 CSV files across eight datasets. Of 514,195 rows, 396,813 link to the matching 3D conditions."],
    ["연구 데이터와 검증", "같은 조건에서 다시 실험하려면", "데이터 라이브러리에서 연구 자료 8종의 CSV 63개를 검색할 수 있습니다. 514,195행 중 396,813행은 해당 조건의 3D 실험과 연결됩니다."],
    ["研究データと検証", "同じ条件で実験をやり直すには", "8種類のデータセットに含まれる63個のCSVを検索できます。全514,195行のうち396,813行から、条件が一致する3D実験を開けます。"],
  ],
];

export function contents(lang) {
  const column = languages.indexOf(lang);
  if (column < 0) throw new Error("Unknown language");
  return chapters.map(row => row[column]);
}

export function words(lang) {
  const t = (en, ko, ja) => ({en, ko, ja})[lang];
  return {
    reader: t("Report navigation", "보고서 탐색", "レポートの操作"),
    index: t("Research reports", "연구 보고서", "研究レポート"),
    page: t("Choose a page", "페이지 선택", "ページを選択"),
    language: t("Language", "언어", "言語"),
    close: t("Close", "닫기", "閉じる"),
    next: t("Next page", "다음 페이지", "次のページ"),
    prev: t("Previous page", "이전 페이지", "前のページ"),
    contents: t("Back to contents", "목차로 이동", "目次へ戻る"),
    light: t("Switch to light theme", "라이트 테마로 전환", "ライトテーマに切り替え"),
    dark: t("Switch to dark theme", "다크 테마로 전환", "ダークテーマに切り替え"),
    pdf: t("Download PDF", "PDF 받기", "PDFをダウンロード"),
    share: t("Copy link to this page", "이 쪽 링크 복사", "このページのリンクをコピー"),
    copied: t("Link copied", "링크를 복사했습니다", "リンクをコピーしました"),
    manual: t("Copy this link", "이 링크를 복사하세요", "このリンクをコピーしてください"),
    zoom: t("Enlarge selection", "선택 영역 확대", "選択範囲を拡大"),
    overview: t("Show full map", "지도 전체 보기", "地図全体を表示"),
    fail: t("Failed", "실패", "失敗"),
    tie: t("Tie", "동률", "同率"),
    none: t("None", "없음", "なし"),
    load: t("Load {n}", "{n}번", "{n}番"),
    leading: t("{side} passed {n} more times", "{side}가 {n}회 더 지지", "{side}が{n}回多く成功"),
    count: t("A only {a} · B only {b}", "A만 지지 {a}회 · B만 지지 {b}회", "Aのみ成功 {a}回 · Bのみ成功 {b}回"),
    pairs: t("{n} pairs", "{n}쌍", "{n}組"),
    same: t("Both weightings agree.", "두 방식의 순위가 같습니다.", "両方の順位が一致します。"),
    opposite: t("The rankings disagree.", "두 방식의 순위가 다릅니다.", "順位が異なります。"),
    pp: t(" pp", "%p", "ポイント"),
    more: t("Open in 3D", "3D로 열기", "3Dで開く"),
    catalog: t("Explore 41 experiments", "실험 41개 둘러보기", "41件の実験を見る"),
    archive: t("Data library", "데이터 라이브러리", "データライブラリ"),
    code: t("Source", "소스", "ソース"),
    readme: t("English guide", "한국어 안내", "日本語ガイド"),
    experiment: t("Methods", "실험 방법", "実験方法"),
    reproduce: t("Reproduce", "재현 방법", "再現手順"),
    pageName: t("Research report", "연구 보고서", "研究レポート"),
    measure: t("Check the numbers", "수치 검산", "集計を確かめる"),
  };
}
