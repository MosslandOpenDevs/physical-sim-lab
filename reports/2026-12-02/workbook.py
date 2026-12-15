"""Rebuild each notebook in a fresh Jupyter kernel using the pinned inputs."""
import argparse
import json
import os
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from textwrap import dedent
from xml.etree import ElementTree

import nbformat
from nbclient import NotebookClient
from practice.verify import read_json, require
from snapshot import EDITION, PRACTICE, copy_inputs
from traitlets.config import Config

LANGS = ("en", "ko", "ja")
NAMES = ("Between.ipynb", "Between.ko.ipynb", "Between.ja.ipynb")
STEPS = []


def add(page, titles, intro, code, explain, figure=None):
    STEPS.append((page, titles, intro, dedent(code).strip(), explain, figure))


add(1, (
    "Between samples · Investigate a reversal",
    "측정 사이에 놓친 것들 · 판정이 바뀐 이유 찾기",
    "測定の合間に何が起きたか · 判定が変わった理由を探る",
), (
    "Extract the verification kit and start the notebook in its folder. Python 3.9+ with a Jupyter kernel is enough. Run cells in order. All calculations use the local measurements. Links to the interactive chapters need internet access. Which measurement could change your conclusion?",
    "검산 자료의 압축을 풀고 그 폴더에서 노트북을 여세요. Python 3.9 이상과 Jupyter 커널이 있으면 됩니다. 위에서부터 차례로 실행하세요. 계산에는 폴더 안에 있는 측정값만 씁니다. 웹 보고서 링크는 인터넷에 연결돼야 열립니다. 어떤 측정값이 달라지면 결론도 달라질까요?",
    "検算用ファイルを展開し、そのフォルダーでノートブックを開きます。Python 3.9 以降とJupyterカーネルを用意し、上から順に実行してください。計算には手元の測定値だけを使います。ウェブ版へのリンクを開くときはインターネット接続が必要です。どの測定値が変わると結論が変わるでしょうか。",
), """
    from pathlib import Path

    import plots
    from IPython.display import SVG, display
    from verify import EXAMPLE, Study, clock, read_json, require

    lab = Study()
    print(lab.manifest["study"])
    print(len(lab.files), "SHA-256 OK")
    def show(svg):
        display(SVG(data=svg))
""", (
    "The kit covers three robot models in simulation. Row numbers start at 1 after the CSV header. Hashes identify the files. They do not validate a physical robot.",
    "세 로봇 모델의 시뮬레이션을 다룹니다. CSV 머리글 다음이 1행입니다. 해시로 원본 파일과의 일치 여부를 확인합니다. 실제 로봇의 성능 검증은 별개의 문제입니다.",
    "対象は3種類のロボットモデルのシミュレーションです。CSVの見出しの次を1行目とします。ハッシュで確認できるのは元のファイルとの一致です。実機の性能は別途検証が必要です。",
))

add(2, (
    "01 · Standing on four feet",
    "01 · 네 발로 서 있으면 성공일까?",
    "01 · 四つ足で立てば成功か",
), (
    "At a roll of +31°, Go2 A and C are both standing at the end. Predict the score of each. Change only the hip position gain from 34 to 39. Try +8° next.",
    "기울기가 +31°일 때 Go2의 A와 C 모두 마지막에는 서 있습니다. 판정을 먼저 예측해 보세요. C는 엉덩관절의 위치 이득만 34에서 39로 바꿨습니다. 다음에는 +8°에서도 비교해 보세요.",
    "傾きが+31°のとき、Go2のAもCも最後には立っています。判定を予想してください。Cは股関節の位置ゲインだけを34から39に変えています。次は+8°も試しましょう。",
), """
    pose = (40, 31)
    for controller in ("A", "C"):
        row = lab.table(controller)[pose]
        print(controller, row["firstBody"] or "OK", row["firstGapMm"] or "-",
              row["nonFootMs"] or "-", row["finalStableMs"] or "-", row["stableMs"] or "-")
""", (
    "Read body, first gap in mm, first disqualifying time, final stable onset and score in ms. The 1 mm model margin can produce a contact at positive separation. A stable finish cannot undo it.",
    "차례로 접촉 부위, 첫 간격(mm), 실격을 부른 첫 접촉 시각, 마지막 안정 구간의 시작 시각, 점수(ms)입니다. 모델의 접촉 여유가 1 mm라 간격이 양수여도 접촉이 기록됩니다. 이후에 안정을 찾아도 실격은 유지됩니다.",
    "接触部位、最初のすきま（mm）、失格となる最初の接触時刻、最後の安定区間の開始時刻、得点（ms）の順です。接触マージンが1 mm なので、すきまがあっても接触が記録されます。その後に姿勢が安定しても失格のままです。",
))

add(3, (
    "02 · Move the deadline",
    "02 · 안정화 기한 바꾸기",
    "02 · 安定までの期限を変える",
), (
    "Count recoveries whose final stable interval begins by a deadline. A failure never meets a deadline. Which deadline gives each controller its widest lead?",
    "마지막 안정 구간이 기한 안에 시작한 횟수를 셉니다. 실패는 어느 기한에도 성공으로 세지 않습니다. 각 제어기가 가장 큰 차이로 앞서는 기한은 언제일까요?",
    "最後の安定区間が期限までに始まった回数を数えます。失敗はどの期限でも成功数に加えません。それぞれが最も大きな差をつけるのはどの期限ですか。",
), """
    deadlines = (500, 672, 686, 700, 2600)
    print("ms      A     C   C-A")
    for ms in deadlines:
        a, c = [lab.by_time(ms, key) for key in ("A", "C")]
        print(f"{ms:4} {a:5} {c:5} {c-a:+5}")
    diff = {t: lab.by_time(t, "C") - lab.by_time(t, "A") for t in range(0, 2601, 2)}
    for extreme in (min, max):
        k = extreme(diff, key=diff.get)
        print(k, "ms", diff[k])
    show(plots.deadlines(lab, TITLE))
""", (
    "The denominator stays at 780. The first and last values of a plateau can differ, so report the first time an extreme is reached. The graph zooms in on 600 to 760 ms. Negative bars favor A.",
    "분모는 항상 780입니다. 같은 값이 이어질 수 있으니 극값에 처음 도달한 시각을 적으세요. 그래프는 600~760 ms만 확대합니다. 음수면 A가 앞섭니다.",
    "分母は常に780です。同じ値が続くことがあるので、極値に初めて達した時刻を記します。図は600〜760 ms を拡大しています。負の値ならAが優勢です。",
), ("Go2 · Difference in passes (C − A)", "Go2 · 통과한 자세 수 차이 (C − A)", "Go2 · 合格姿勢数の差（C − A）"))

add(4, (
    "03 · Reclassify a contact or run the solver again?",
    "03 · 기록을 다시 채점할까, 처음부터 다시 계산할까?",
    "03 · 接触を再判定するか、軌道を再計算するか",
), (
    "Start at −31° and a 0.950 mm margin. Compare the two trajectories at the first gap difference and the rerun minimum. Use right and 0.990 for the mirror pose.",
    "−31°에서 여유 거리 0.950 mm로 시작하세요. 두 궤적에서 간격이 처음 달라진 시점과 재실행에서 최소가 된 시점을 찾으세요. 반대편은 right와 0.990을 쓰면 됩니다.",
    "−31°、マージン0.950 mm から始めます。すきまに差が出た最初の時刻と、再計算ですきまが最小になった時刻を調べます。反対側ではrightと0.990を使います。",
), """
    side, margin = "left", 0.950
    gaps = [(int(r["ms"]), float(r["originalGapMm"]), float(r["rerunGapMm"]))
            for r in lab.csv(side)]
    print("ms   mm (1.000)   mm (rerun)")
    for t, a, b in [next(p for p in gaps if p[1] != p[2]), min(gaps, key=lambda p:p[2])]:
        print(f"{t}  {a:.8f}   {b:.8f}")
    print(min(a for t, a, b in gaps) <= margin, min(b for t, a, b in gaps) <= margin)
    print(lab.margins()["changes"])
""", (
    "A smaller margin changes the first contact response. Across 14,040 comparisons, only two pass/fail decisions differ. Both are at 40 cm. Do not interpret the difference as a physical tolerance.",
    "여유 거리를 줄이면 접촉에 반응하는 시점도 달라집니다. 14,040건 중 판정이 달라진 두 건은 모두 40 cm에서 출발합니다. 이 차이를 실제 장비의 허용 공차로 해석할 수는 없습니다.",
    "マージンを小さくすると、接触に反応し始める時刻も変わります。14,040件中、合否が変わった2件はいずれも高さ40 cm です。この差を実機の許容公差には使えません。",
))

add(5, (
    "04 · How long did G1 stay up?",
    "04 · G1은 출구를 지나 얼마나 더 버텼을까?",
    "04 · G1は出口を過ぎてから何秒立っていたか",
), (
    "For the reference strip, look for the first 20 ms checkpoint with travel ≥ 3.2 m and base height ≥ 0.50 m. Check height every 2 ms for a fall. Repeat with the shorter profile, which scales the command by 0.82.",
    "기준 코스에서 이동 거리가 3.2 m 이상이고 몸통 높이가 0.50 m 이상인 첫 20 ms 측정 시점을 찾습니다. 낙상은 2 ms마다 확인합니다. 명령 속도를 0.82배로 줄인 shorter 설정으로도 확인해 보세요.",
    "基準コースで移動距離が3.2 m 以上、胴体の高さが0.50 m 以上となる最初の20 ms ごとのチェック時刻を探します。転倒は2 ms ごとに確認します。指令速度を0.82倍にしたshorterでも試してください。",
), """
    profile = "after"  # 0.84
    trace = lab.traces()[profile, "reference"]
    leave = next(t for t, x, z in trace if t % 20 == 0 and x >= 3.2 and z >= .50)
    fall = next((t for t, x, z in trace if z < .50), None)
    print(leave, fall, None if fall is None else fall - leave)
    print([r[1:] for r in lab.courses() if r[0] == profile])
    show(plots.course(trace, leave, TITLE))
""", (
    "The orange line marks the sampled exit. A course counts only if the robot stays up through 8 s. A missing fall time means no fall during observation. Timing is quantized by the two clocks.",
    "주황색 세로선은 통과가 기록된 시점입니다. 8초까지 자세를 유지해야 코스에 성공합니다. 낙상 시각이 비어 있으면 관측 중 넘어지지 않았다는 뜻입니다. 두 사건은 서로 다른 시간 간격으로 측정했습니다.",
    "オレンジの縦線は出口通過を記録した時刻です。8秒まで姿勢を維持して初めて成功となります。転倒時刻が空欄なら観測中に転倒していません。二つの出来事は異なる時間間隔で記録されています。",
), ("G1 · Base height near the exit", "G1 · 출구 전후 몸통 높이", "G1 · 出口付近での胴体の高さ"))

add(7, (
    "05 · Count both directions of change",
    "05 · 성공으로 바뀐 경우와 실패로 바뀐 경우",
    "05 · 成功と失敗を双方向に数える",
), (
    "Each model predicts one correction on an unseen socket family. Compare joint-only and joint-plus-wrist inputs, holding family, clearance, offset and seed fixed. Try demo = 'straight' after the first run.",
    "학습 때 보지 않은 소켓 형상에서 보정량을 한 번 예측합니다. 형상·간극·오차·시드를 맞춘 뒤 관절만 쓴 경우와 손목 신호를 더한 경우를 비교하세요. 처음 실행한 뒤 demo를 'straight'로 바꿔 보세요.",
    "学習に含めなかったソケット形状で補正量を1回予測します。形状、すきま、ずれ、シードをそろえ、関節のみと手首信号を追加した場合を比べます。一度実行したらdemoを'straight'に変えてください。",
), """
    demo = "probe"
    print(lab.design())
    paired = list(lab.pairs(demo=demo))
    changed = [(i, j) for (i, a), (j, b) in paired
               if (a["outcome"] == "held") != (b["outcome"] == "held")]
    print(len(paired), len(changed), changed[:4])
    print(lab.contrast()[demo])
    show(plots.paired(lab, TITLE, demo))
""", (
    "A plus marks a new hold with wrist input. A minus marks a lost hold. An equals sign means both held, a blank means neither did. Each of the 54 fixtures appears under three model seeds. The grid contains 162 comparisons with shared conditions.",
    "손목 신호를 더해 안착에 성공하면 +, 반대로 실패하면 −입니다. 둘 다 성공하면 =, 둘 다 실패하면 빈칸입니다. 54개 조건마다 학습 시드를 세 번 바꿨으므로 162개 결과에는 같은 조건이 반복됩니다.",
    "手首信号を加えて成功に変われば +、失敗に変われば − です。双方が成功なら =、両方が失敗なら空欄です。54条件を3種類の学習シードで繰り返しているため、162件の比較には共通の条件があります。",
), ("FR3 · Paired holds by shape and seed", "FR3 · 형상과 시드별 안착 비교", "FR3 · 形状とシードごとの挿入結果"))

add(8, (
    "06 · Reverse the offset and change the numerical step",
    "06 · 오차 방향과 적분 간격 바꾸기",
    "06 · ずれの向きと積分刻みを変える",
), (
    "First reverse the signed x error in a selected pair. Then count added holds minus lost holds for each demonstration type. Subtract the straight result from the probing result. Which changes reverse the sign of that difference?",
    "한 쌍에서 먼저 x 오차의 부호만 바꿉니다. 이어서 각 시범 유형에서 새로 성공한 수에서 실패로 바뀐 수를 뺍니다. 탐색 시범의 순증에서 직선 시범의 순증을 뺀 값이 어떤 조건에서 부호가 달라지는지 확인하세요.",
    "まず選んだ組でx方向のずれの符号だけを変えます。次に実演の種類ごとに、新たな成功数から失った成功数を引きます。探索の実演での純増数から直進の実演での純増数を引いた値は、どの条件で符号が変わりますか。",
), """
    for (i, a), (j, b) in lab.pairs(shape="skew", seed=17):
        if float(a["clearanceMm"]) == .7 and abs(float(a["xMm"])) == 1.6:
            print(a["xMm"], i, a["outcome"], j, b["outcome"])
    print("            0 ms  50 ms")
    for block in ("primary", "medium", "coarse", "axial"):
        values = [lab.contrast(block, freeze)["delta"] for freeze in (0, 50)]
        print(f"{block:10} {values[0]:+5} {values[1]:+5}")
    print([lab.contrast(seed=s)["delta"] for s in (1731, 17, 37)])
""", (
    "Primary, medium and coarse use a probing test path at 250, 500 and 2,000 µs. Axial changes the path to straight at 250 µs. The second column freezes the final 50 ms of the wrist input window. A coarser step can change the motion itself.",
    "primary·medium·coarse는 탐색 동작을 각각 250, 500, 2,000 µs 간격으로 적분합니다. axial은 250 µs에서 평가 경로를 직선으로 바꿉니다. 두 번째 열은 손목 신호 입력의 마지막 50 ms를 고정합니다. 적분 간격이 커지면 동작 자체도 달라질 수 있습니다.",
    "primary、medium、coarseは探索動作をそれぞれ250、500、2,000 µs 刻みで積分します。axialでは250 µs のまま評価経路を直進に変えます。右の列は手首信号の入力区間の最後50 ms を固定した結果です。積分刻みは動き自体にも影響します。",
))

add(9, (
    "07 · Shift the recording clock",
    "07 · 기록 시작 시점 바꾸기",
    "07 · 記録を始める時刻をずらす",
), (
    "Use the 16,000 wall-load samples for command 11. Keep the motion fixed. Start with a 2 ms interval and move the first reading by one integration step. Then set trim to True to omit the last 2 ms from each stream.",
    "11번 명령의 벽면 하중 16,000개를 사용합니다. 동작은 그대로 두고 2 ms 간격의 첫 기록 시점을 적분 한 단계만큼 늦춥니다. 이어서 trim을 True로 바꿔 모든 기록에서 마지막 2 ms를 제외해 보세요.",
    "11番の指令で記録した壁面荷重16,000点を使います。動きは変えず、2 ms 間隔での記録開始を積分1ステップ分だけ遅らせます。次にtrimをTrueに変えて、すべての系列から最後の2 ms を除いてください。",
), """
    step, phase, trim = 2000, 250, False
    samples = lab.csv("force")
    stop = 15992 if trim else 16000
    visible = samples[phase // 250:stop:step // 250]
    high = max(visible, key=lambda r:float(r["wallN"]))
    measured = clock(lab.phase_table()[EXAMPLE], step, trim)
    require(measured[phase // 250] == (int(high["us"]), float(high["wallN"])), "peak")
    print("us, N", measured[phase // 250])
    values = [n for us, n in measured]
    print("max - min", round(max(values) - min(values), 6), "N")
    show(plots.contact(samples, TITLE, phase, step, trim))
""", (
    "This example was selected for its large difference. The graph covers only the last 16 ms. At offset zero the peak is earlier, at 3.24000 s. The shorter observation window is a check we added after seeing the spike.",
    "차이가 큰 사례를 골랐습니다. 그래프에는 마지막 16 ms만 보입니다. 시차가 없을 때의 피크는 그보다 앞선 3.24000초입니다. 급등을 발견한 뒤 관측 구간을 줄인 검사를 추가했습니다.",
    "差の大きい例を選びました。グラフは最後の16 ms だけを示します。遅れがない場合、ピークはそれより前の3.24000秒にあります。観測区間を短くする検査は急上昇を見てから加えました。",
), ("FR3 · Wall load in the last 16 ms", "FR3 · 마지막 16 ms의 벽면 하중", "FR3 · 最後の16 ms の壁面荷重"))

add(10, (
    "08 · Two ways to count a missed peak",
    "08 · 피크 차이를 세는 두 가지 기준",
    "08 · ピークの差を二通りの基準で数える",
), (
    "Compare the spread across all recording offsets with the difference between the full peak and the peak from offset zero. The integration step stays at 250 µs. Try 1,000, 500 and 250 µs for the recording interval.",
    "시작 시차를 바꿨을 때 생기는 가장 큰 차이와, 시차 0에서 기록한 값이 전체 피크에 못 미친 양을 비교합니다. 적분 간격은 250 µs로 유지하고 기록 간격을 1,000, 500, 250 µs로 줄여 보세요.",
    "開始時刻をずらしたときの最大差と、時刻0からの記録で見落とした量を比較します。積分刻みは250 µs に固定し、記録間隔を1,000、500、250 µs に変えてみましょう。",
), """
    interval, cut, threshold = 2000, False, 1.0
    ranges, misses = [], []
    for readings in lab.phase_table().values():
        forces = [n for us, n in clock(readings, interval, cut)]
        ranges.append(max(forces) - min(forces))
        misses.append(max(forces) - forces[0])
    print("Δ > 1 N" if threshold == 1 else f"Δ > {threshold} N")
    print("max - min", sum(v > threshold for v in ranges))
    print("max - t0", sum(v > threshold for v in misses))
    show(plots.distribution(ranges, TITLE))
""", (
    "The y-axis uses log10(1 + load in N). At 250 µs there is only one possible recording offset, so both differences must be zero. This tells us nothing about contact forces between integration steps.",
    "세로축은 log10(1 + 하중 차이의 N 단위 값)입니다. 250 µs에서는 가능한 기록 시점이 한 가지라 두 차이 모두 0입니다. 적분 시점 사이의 접촉력 변화까지 알 수 있는 것은 아닙니다.",
    "縦軸はlog10（1 + 荷重差のN単位の値）です。250 µs では記録の開始時刻が1通りしかなく、どちらの差も必ず0になります。積分点の間の接触力は分かりません。",
), ("FR3 · 648 peak ranges in descending order", "FR3 · 피크 차이가 큰 순서로 본 648개 동작", "FR3 · ピークの幅が大きい順に並べた648試行"))

add(11, (
    "09 · Would you combine these rows?",
    "09 · 이 두 행을 합쳐도 될까?",
    "09 · この2行を結合してよいか",
), (
    "Match two earlier studies by x and y. Then add clearance and the contact time constant. Find one pair that changes split, and check both physical settings before you decide what to pool.",
    "두 연구의 행을 x와 y로 묶은 뒤 간극과 접촉 시정수를 차례로 추가합니다. 학습용과 검증용으로 갈라진 한 쌍을 찾아 물리 조건을 비교한 뒤 무엇을 합칠지 결정하세요.",
    "二つの研究をxとyで照合し、すきまと接触時定数を順番に加えます。学習用と検証用に分かれる組を一つ見つけ、物理条件を比較してから、何を統合するか決めましょう。",
), """
    for size in (2, 3, 4):
        print(size, lab.fixtures(size))
    a, b = next((a, b) for a, b in lab.fixtures(2, examples=True) if a["split"] != b["split"])
    for r in (a, b):
        print(*(r[k] for k in ("dxMm", "dyMm", "clearanceMm", "timeMs", "split")))
""", (
    "Keep whole locations together if the test is about unseen locations. For a comparison on matching physical settings, include all four fields and retain the protocol label. The two studies used their own original train and validation splits.",
    "새 위치에 대한 일반화가 목적이라면 같은 위치의 행은 분할할 때 한 그룹으로 다루세요. 동일한 물리 조건에서 비교하려면 네 항목을 모두 맞추고 어느 실험에서 온 기록인지도 남기세요. 원래 두 연구는 각각 학습용과 검증용을 나눴습니다.",
    "未知の位置への汎化を調べるなら、同じ位置の行は一つのグループとして分けます。物理条件をそろえて比べるには4項目すべてを使い、実験手順の識別子も残します。もとの研究ではそれぞれ別に学習用と検証用を分けていました。",
))

add(13, (
    "10 · Make a claim someone else can check",
    "10 · 다른 사람이 확인할 수 있게 쓰기",
    "10 · 第三者が検証できる形で書く",
), (
    "Recalculate all published aggregates before making changes of your own. Then write three sentences. Name the rule, give a counterexample with a row number and state one limit.",
    "변수를 직접 바꾸기 전에 공개한 집계 전체를 다시 계산하세요. 그런 다음 세 문장으로 정리해 보세요. 첫 문장에는 판정 기준, 다음에는 반례의 행 번호, 마지막에는 해석의 한계를 적으세요.",
    "独自に条件を変える前に、公開した集計値をすべて再計算します。次に3文でまとめてください。判定基準、反例の行番号、解釈の限界を一つずつ記します。",
), """
    results = lab.results()
    require(results == read_json(Path("expected.json")), "published totals")
    print("OK", lab.manifest["report"], len(lab.files), "SHA-256")
""", (
    "All rows are simulated. The exact results apply to these initial conditions, models and numerical clocks. The Python checks recompute the summaries from saved measurements. To regenerate the trajectories, follow the report’s reproduction guide.",
    "모든 값은 시뮬레이션에서 얻었습니다. 결과는 사용한 초기 조건과 모델, 시간 간격에 한정됩니다. Python 검사는 저장한 값에서 집계를 다시 계산합니다. 궤적 자체를 다시 생성하는 방법은 보고서의 재현 안내서에 있습니다.",
    "すべてシミュレーションで得た値です。結果は使用した初期条件、モデル、時間刻みに限られます。Pythonでは保存した測定値から集計を再計算します。軌道を再生成するには、レポートの再現手順を参照してください。",
))


def document(lang):
    loc = LANGS.index(lang)
    cells = []
    source = f"{EDITION['site']}reports/{EDITION['edition']}/?lang={lang}#p"
    label = ("Open chapter", "웹 보고서", "ウェブ版")[loc]
    for count, (page, titles, body, code, notes, figure) in enumerate(STEPS, 1):
        title = titles[loc]
        heading = "#" if count == 1 else "##"
        sub = f"{heading} {title}\n\n{body[loc]}\n\n[{label} {page:02d}]({source}{page})"
        if figure:
            code = code.replace("TITLE", repr(figure[loc]))
        base = f"{lang}-{count:02d}"
        cells.extend([
            nbformat.v4.new_markdown_cell(sub, id=base + "-intro"),
            nbformat.v4.new_code_cell(code, id=base + "-source"),
            nbformat.v4.new_markdown_cell(notes[loc], id=base + "-discussion"),
        ])
    info = {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}}
    nb = nbformat.v4.new_notebook(cells=cells, metadata=info.copy())
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        copy_inputs(folder)
        for f in ("verify.py", "plots.py", "expected.json"):
            shutil.copyfile(PRACTICE / f, folder / f)
        config = Config()
        if os.name == "posix":
            config.KernelManager.transport = "ipc"
            config.KernelManager.ip = str(folder / "kernel")
        kernel = NotebookClient(nb, timeout=60, kernel_name="python3", config=config,
                                resources={"metadata": {"path": tmp}}, record_timing=False, coalesce_streams=True)
        kernel.execute()
    nb.metadata = nbformat.from_dict({**info, "language_info": {"name": "python"}})
    plots = 0
    for cell in nb.cells:
        cell.metadata = {}
        for item in cell.get("outputs", []):
            require(item.output_type in ("stream", "display_data"), item.output_type)
            if item.output_type == "stream":
                require(item.name == "stdout", "unexpected message")
            else:
                ElementTree.fromstring(item.data["image/svg+xml"])
                plots += 1
    require(plots == 5, "figures")
    nbformat.validate(nb)
    return json.loads(nbformat.writes(nb, version=4))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Save the freshly executed outputs")
    args = parser.parse_args()
    os.environ["JUPYTER_PATH"] = str(Path(sys.prefix) / "share" / "jupyter")
    for lang, name in zip(LANGS, NAMES):
        book = document(lang)
        file = PRACTICE / name
        if args.write:
            file.write_text(json.dumps(book, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        require(read_json(file) == book, name)
        print(lang, len(book["cells"]), "cells matched")


if __name__ == "__main__":
    main()
