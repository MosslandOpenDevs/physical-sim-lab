import {contents, words} from "./copy.mjs";
import {attr, n, edition, data, qr, legend, mapColors, duos, outageGraph, go2map, trial, clockPlot} from "./figures.mjs";

const {site, repository, commit, tag} = edition;
const source = repository + "/blob/" + commit + "/";
const doc = name => source + "docs/" + name + ".md";
const release = repository + "/releases/tag/" + tag;
const FR = "lab/", probe = FR+"probe/", transfer = FR+"transfer/", step = FR+"step/", wrist = FR+"wrist/";
const ankle = "robots/foothold/", clocks = ankle+"clocks/", balance = "robots/balance/", go2 = "robots/recovery/";
const catalog = "explore/", library = "lab/data/";
const peak = FR+"?a=3.2&b=3.2&bc=Search&sync=peak&span=40&speed=0.1";
const restored = wrist+"?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1";
const exception = clocks+"?site=1947&d=4&a=4&b=3&auditMs=515.5#exception";
const omitted = clocks+"?site=2584&d=45&omitDraw=45#stage";
const two = k => String(k).padStart(2,"0");
const num = (value,cls="a",size="large") => `<span class="num ${cls} ${size}">${value}</span>`;
const table = (heading,rows,cls="",id="") => `<table class="table ${cls}"${id?' id="'+id+'"':""}>
  <thead><tr>${heading.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead>
  <tbody>${rows.map(([key,...values])=>`<tr><th scope="row">${key}</th>${values.map(v=>`<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const subsection = (k,h,p) => `<div><div class="eyebrow">${k}</div><h3>${h}</h3><p>${p}</p></div>`;
const instruction = (i,h,p) => `<div class="listStep"><span class="id">${two(i)}</span><div><h3>${h}</h3><p>${p}</p></div></div>`;

export function render(lang, image) {
  const text = words(lang);
  const t = (en,ko,ja) => ({en,ko,ja})[lang];
  const guide = source + t("README.md","README.ko.md","README.ja.md");
  const url = path => {
    if (path.startsWith("https://") || path.startsWith("#")) return path;
    const u = new URL(path,site);
    if (!/\.[a-z0-9]+$/i.test(u.pathname)) u.searchParams.set("lang",lang);
    return u.href;
  };
  const link = (label,path,cls="") => `<a href="${attr(url(path))}"${cls?' class="'+cls+'"':""}>${label}</a>`;
  const ref = (label,path) => link(label+" ↗",path);
  const action = (label,path) => link(label+" ↗",path,"chip");
  const photo = (file,alt,path) => link(image(file,alt),path,"live");
  const figure = (file,alt,path,caption) => `<figure>${photo(file,alt,path)}<figcaption>${caption}</figcaption></figure>`;
  const chapter = contents(lang);
  const pages = [];
  function page(subject, body, refs, style="") {
    const i = pages.length + 1;
    const [,title,deck] = chapter[i-1];
    const description = i===1?"":`<div class="lede"><h2 id="h${i}">${title}</h2><p>${deck}</p></div>`;
    pages.push(`<section id="p${i}" class="page ${style}" aria-labelledby="h${i}">
      <header class="mast"><div class="meta"><span class="sig"></span><b>MOSSLAND</b><span class="sub">　 /　 PHYSICAL SIMULATION LAB　 2.0</span></div><span class="id">${subject}</span></header>
      ${description}${body}
      <footer class="folio"><div class="links">${refs.map(([s,u])=>ref(s,u)).join("")}</div>
      <a href="#p2" class="pgno" aria-label="${two(i)} / ${chapter.length} · ${text.contents}"><span class="pgr"><i style="width:${100*i/chapter.length}%"></i></span><span class="n">${two(i)} / ${chapter.length}</span></a></footer>
      </section>`);
  }

  page("2026.12.15　 /　 "+text.pageName,`
    <div class="headingQR"><div><h1 id="h1">${chapter[0][1]}</h1><p>${chapter[0][2]}</p></div>
    ${qr(url(catalog),text.catalog,99)}</div>
    ${link(image("balance-862",t("The same push tips G1 over on the left. On the right it stays upright.",
      "같은 크기의 힘을 받은 두 G1. 왼쪽은 넘어지는 중이고 오른쪽은 두 발로 서 있습니다.",
      "同じ力で押された2台のG1。左は倒れかけ、右は立っています。"))+
      `<span class="cap">A　${t("Reference onset","기준 시점","基準時刻")}</span>
      <span class="cap b">B　${t("50 ms later","50 ms 뒤","50 ms後")}</span>`,balance+"?ms=862","feature")}
    <div class="labels"><div><b class="a">A</b>　${t("Falls 862 ms after the push begins.","밀기 시작한 지 862 ms 만에 낙상","押し始めから862 ms後に転倒")}</div>
    <div><b class="b">B</b>　${t("Stays up, 2.29 m to the left at 8 s.","넘어지지 않았지만 8초 시점에 왼쪽으로 2.29 m 이탈","転倒を免れるも、8秒時点で左に2.29 m移動")}</div></div>`,
    [[t("Replay this moment","같은 순간을 3D로 열기","この瞬間を3Dで再生"),balance+"?ms=862"],
     [text.catalog,catalog],[text.readme,guide]],"cover ink");

  const previews = [
    ["insert",t("Plug contact","플러그 접촉","プラグの接触"),"?sample=932"],
    ["balance",t("G1 fall","G1 낙상","G1の転倒"),"?feature=balance"],
    ["ankle",t("Foot support","발목 지지","足場の安定性"),"?feature=ankle"],
    ["wrist",t("Wrist signal","손목 신호","手首の信号"),"?feature=wrist&sample=1055"],
    ["sun",t("Daylight","실내 일사","室内の日射"),"?feature=sun"],
  ];
  page("01　 /　 "+chapter[1][0],`
    <div class="catalog">
    <figure class="mob">${photo("directory-"+lang,t("Catalog on a phone in light mode","라이트 테마의 모바일 실험 목록","ライトテーマのスマートフォン版実験一覧"),catalog+"?theme=light")}</figure>
    <div class="stack">
    <div class="row spread"><h3>${t("Start with five scenes","다섯 장면에서 시작하기","5つの場面から選ぶ")}</h3>
    <span class="tag">${t("213 frames · 426 readings","실행 화면 213장 · 측정값 426개","213フレーム・426個の計測値")}</span></div>
    <div class="rail">${previews.map(([file,label,q])=>link(image("reel-"+file,"")+label+" ↗",catalog+q)).join("")}</div>
    <p class="detail">${t("Use the bookmarks on the experiment cards to prepare a class. Send the list link to your students. They can open it without changing their own bookmarks.",
      "카드의 책갈피로 수업에 쓸 실험을 모을 수 있습니다. 저장 목록 링크를 보내면 상대방은 자신의 책갈피를 그대로 두고 이 목록을 열어 볼 수 있습니다.",
      "各実験のしおりを押して、授業で使う実験をまとめましょう。リストのリンクを受け取った人は、自分のしおりを変えずに一覧を開けます。")}</p>
    <div class="cards">${chapter.slice(2,12).map(([label],i)=>link(`<b class="n">${two(3+i)}</b>${label}`,"#p"+(3+i))).join("")}</div>
    <div class="row spread"><span class="fine">${t("The lab opens in English and dark mode on first visit.",
      "실험 링크는 한국어로 열립니다. 첫 방문의 기본 테마는 다크입니다.",
      "実験のリンクは日本語で開きます。初期設定はダークテーマです。")}</span>${link("13　"+chapter[12][0]+" →","#p13")}</div>
    </div></div>`,
    [[t("Contact and sensors","접촉과 센서","接触とセンサー"),catalog+"?list=microscope,probe,transfer,fr3-step,fr3-wrist#catalog"],
     [t("Walking and footing","보행과 지지","歩行と足場"),catalog+"?list=g1-foothold,g1-clocks,g1-balance,g1-feedback,g1-low-grip-recovery#catalog"],
     [t("Buildings and HVAC","건물과 공조","建物と空調"),catalog+"?list=building-self-shadow,overhang-daylight,hvac-smoke-control,vestibule-door#catalog"]],"tone");

  page("FR3　 /　 01　 "+t("Insertion","삽입 단면","挿入断面"),`
    <div class="pair" style="grid-template-columns:1.49fr 1fr">
    <div class="stack">
    ${photo("insert-2000",t("Socket cutaways. A is deep inside. B is caught at the opening.",
      "소켓 단면에서 A는 플러그가 깊이 들어갔고 B는 입구에 걸렸습니다.",
      "ソケットの断面。Aは奥まで入り、Bは入口で引っかかっています。"),FR+"?a=3.2&b=3.3")}
    <div class="labelPair"><p><strong class="a">A　+3.2 mm</strong>${t("24.80 mm deep, but 2.329 mm off center.",
      "24.80 mm 들어갔지만 중심에서 2.329 mm 벗어났습니다.",
      "深さ24.80 mmまで入っても、中心から2.329 mmずれています。")}</p>
    <p><strong class="b">B　+3.3 mm</strong>${t("Stuck at 0.54 mm depth and 3.186 mm off center.",
      "입구에 걸려 깊이는 0.54 mm, 중심 오차는 3.186 mm입니다.",
      "入口で止まり、深さは0.54 mm。中心からのずれは3.186 mmです。")}</p></div>
    <div class="cut"><p class="detail">${t("A seat requires at least 24 mm depth and at most 2 mm of lateral error. The red dot marks the strongest current contact.",
      "안착하려면 깊이가 24 mm 이상이고 중심 오차가 2 mm 이하여야 합니다. 빨간 점은 해당 순간에 누르는 힘이 가장 큰 접촉점입니다.",
      "挿入完了の条件は、深さ24 mm以上で中心からのずれが2 mm以内であることです。赤い点はその瞬間に最も強い力がかかる接触点です。")}</p></div>
    <div class="row">${action(t("Compare the failures","두 실패 장면 비교","2つの失敗を比較"),FR+"?a=3.2&b=3.3")}
    ${ref(t("Reverse the offset","좌우 대칭 오차로 바꾸기","左右のずれを比べる"),FR+"?pair=3.2")}</div>
    </div><div class="stack">
    ${subsection(t("LOAD　 /　 SECOND PAIR","LOAD　 /　 별도 비교","LOAD　 /　 別の比較"),
      t("Align the load peaks","최대 하중 시점을 맞추면","ピーク荷重の時刻をそろえる"),
      t("Here both offsets are +3.2 mm. Each controller’s peak defines its own 0 ms.",
        "오차를 +3.2 mm로 맞추고 두 제어기의 최대 하중 시각을 각각 0 ms로 잡았습니다.",
        "位置ずれを両方とも+3.2 mmにし、荷重が最大になる時刻をそれぞれ0 msとしました。"))}
    ${table(t(["Method","Time","Peak normal load"],["제어 방식","해당 시각","최대 법선 하중"],["制御方式","時刻","最大法線荷重"]),
      [[t("Direct","직선 삽입","直進挿入"),"2.416 s",'<b class="a">146.5 N</b>'],
       [t("Search","접촉 후 탐색","接触後に探索"),"1.866 s",'<b class="b">67.0 N</b>']])}
    ${figure("fr3-figure-"+lang,t("Two insertion sections aligned to the corresponding peak loads",
      "최대 하중 시점을 맞춰 비교한 삽입 단면과 곡선","ピーク荷重に合わせた挿入断面とグラフ"),peak,
      t("The load sums normal forces at plug and wall contacts.",
        "하중은 플러그와 벽 사이의 법선력을 합한 값입니다.",
        "荷重はプラグと壁の接触点での法線力の合計です。"))}
    </div></div>`,
    [[t("Replay ±40 ms around each peak","최대 하중 전후 40 ms 재생","ピーク前後40 msを再生"),peak],
     [t("20 ms contact model","접촉 시정수 20 ms · 실험 방법","接触時定数20 msの設定"),doc("insertion")],
     [t("Insertion data","삽입 데이터","挿入データ"),library+"?set=insertion"]]);

  const training = t(["Fixed step","Mixed steps"],["고정 학습","혼합 학습"],["刻みを固定","複数の刻みを併用"]);
  page("FR3　 /　 02　 "+t("Contact search","접촉 탐색","接触探索"),`
    <div class="pair"><div class="stack">
    <h3>${t("Which signals helped?","어떤 입력이 도움이 됐을까?","どの信号が役に立ったか")}</h3>
    <p class="detail">${t("Training used either 2 ms alone or a mix of 2, 1 and 0.5 ms. Each bar counts how often the plug stayed seated for the final 200 ms across the same 1,024 settings.",
      "고정 학습에는 2 ms만, 혼합 학습에는 2, 1, 0.5 ms를 썼습니다. 막대는 같은 1,024개 조건에서 마지막 200 ms 내내 안착을 유지한 횟수입니다.",
      "積分刻みを2 msに固定した学習と、2、1、0.5 msを組み合わせた学習を比べました。棒は同じ1,024条件で最後の200 msを通して挿入を維持できた回数です。")}</p>
    ${legend(training)}
    <div>${duos([
      [t("Joint position errors and velocities","관절 각도 오차와 속도","関節角の誤差と速度"),24,245,t("14 signals","14개 신호","14信号")],
      [t("Joints and wrist","관절과 손목을 함께 사용","関節と手首"),6,512,t("20 signals","20개 신호","20信号")],
      [t("Wrist force and torque","손목의 힘과 토크","手首の力とトルク"),58,592,t("6 signals","6개 신호","6信号")],
    ],training)}</div>
    <p class="summary detail">${t("At 2 ms, fixed-step training leads for all three input sets. With both sensors, it wins 566 to 530.",
      "평가 간격을 2 ms로 되돌리면 세 입력 모두 고정 학습이 앞섭니다. 관절과 손목을 함께 쓴 경우에는 566회 대 530회였습니다.",
      "評価の刻みを2 msに戻すと、どの入力でも固定した学習が上回りました。関節と手首を合わせた場合は566回対530回でした。")}</p>
    </div><div class="stack">
    ${figure("probe-figure-"+lang,t("Magnified clearances after a stationary measurement and a lateral probe",
      "고정 측정과 옆으로 탐색한 뒤 벽과의 간격을 확대한 화면","静止計測と横方向の探索後に、壁とのすき間を拡大した図"),
      probe+"?x=1&y=2&c=0.5&t=25&view=gap",
      t("Separate probe study. A overlaps by 9 µm. B clears by 69 µm.",
        "별도 실험에서 A는 벽과 약 9 µm 겹치고 B는 약 69 µm 떨어집니다.",
        "別の実験では、Aは約9 µm食い込み、Bは約69 µmのすき間が残ります。"))}
    ${subsection(t("CONTACT　 /　 SIX AXES","CONTACT　 /　 6축 탐색","CONTACT　 /　 6軸の探索"),
      t("When did the result reverse?","어떤 조건에서 결과가 뒤집혔을까?","結果が逆転した条件は？"),
      t("Only the stationary probe held at 15 ms. Only the lateral probe held at 25 ms. Just one of 867 pairs flipped this way.",
        "접촉 시정수가 15 ms일 때는 제자리에서 측정한 쪽만, 25 ms일 때는 옆으로 탐색한 쪽만 성공했습니다. 867쌍 중 이렇게 뒤바뀐 경우는 한 쌍이었습니다.",
        "接触時定数15 msでは静止計測だけ、25 msでは横方向の探索だけが成功。この逆転は867組中1組でした。"))}
    <div class="notes">${ref("15 ms",probe+"?x=1&y=2&c=0.5&t=15")}${ref("25 ms",probe+"?x=1&y=2&c=0.5&t=25&view=gap")}
    ${ref(t("Sensor comparison","관절 감각 비교","センサー比較"),transfer+"#generalization")}</div>
    </div></div>`,
    [["Zhang et al. · FINEST","https://arxiv.org/abs/2612.04960"],
     ["Bronars et al. · Blind Precise Assembly","https://arxiv.org/abs/2610.23849"],
     [t("Probe study","탐색 방법","探索方法"),doc("fr3-probe")],[t("Training setup","학습 조건","学習条件"),doc("fr3-transfer")]],"tone");

  const signals = t(["Full signal","Final 50 ms frozen"],["신호 정상","마지막 50 ms 신호 정지"],["通常の信号","最後の50 msは値を固定"]);
  const call = t("1 call","1회","1回");
  const flow = t("Flow matching","플로 매칭","フローマッチング");
  page("FR3　 /　 03　 "+chapter[4][0],`
    <div class="pair" style="grid-template-columns:1.1fr 1fr"><div>
    <div class="chartHeading">${t("Holds","안착 유지 횟수","挿入を維持できた回数")}
    <span class="fine">${t("1,024 settings · 0.25 ms · Seed 1731","1,024개 조건 · 0.25 ms · 시드 1731","1,024条件・0.25 ms・シード1731")}</span></div>
    <div style="margin:10px 0 13px">${legend(signals)}</div>
    ${duos([[t("Direct regression","직접 회귀","直接回帰"),638,248,call],
      [flow,433,95,call],[flow,547,101,t("16 calls","16회","16回")],
      ["MeanFlow",514,82,call],[t("MeanFlow with direction loss","MeanFlow + 방향 손실","MeanFlow＋方向損失"),355,96,call]],signals)}
    <p class="fine">${t("Calls count network evaluations for a single position correction.",
      "추론 횟수는 한 번의 위치 보정에 필요한 신경망 호출 횟수입니다.",
      "推論回数は、位置を1度補正するためにネットワークを呼び出す回数です。")}</p>
    </div><div class="stack">
    <div class="block"><div class="eyebrow">FLOW MATCHING　 /　 ${signals[0]}</div>
    <h3 style="margin-top:8px">${t("Where the two settings disagreed","같은 위치에서 달라진 판정","同じ位置で判定が分かれた例")}</h3>
    <div class="metrics after"><div>${num("144","a")}<small>${t("Held only with 16 calls","16회에서만 유지","16回のときだけ成功")}</small></div>
    <div>${num("30","b")}<small>${t("Held only with one call","1회에서만 유지","1回のときだけ成功")}</small></div></div>
    <p class="detail after">${t("Both held at 403 positions and both failed at 447. We used 16 calls to select the training checkpoint, which may favor that setting.",
      "403곳은 양쪽 모두 유지했고, 447곳은 모두 실패했습니다. 학습 도중 16회 추론 성적을 기준으로 모델을 골랐으므로 이 조건에 유리할 수 있습니다.",
      "403か所は両方成功、447か所は両方失敗でした。学習中は16回推論した成績でモデルを選んだため、16回の条件に有利な可能性があります。")}</p></div>
    ${subsection(t("BASELINE","BASELINE　 /　 비교 기준","BASELINE　 /　 比較の基準"),
      t("A strong result for direct regression","직접 회귀도 함께 시험했습니다","直接回帰と比べると"),
      t("With a clean signal, direct regression led the learned models for all three seeds. A 50 ms freeze cut its holds from 638 to 248 at seed 1731.",
        "정상 신호에서는 세 학습 시드 모두 직접 회귀가 가장 많은 안착을 유지했습니다. 마지막 50 ms에 센서 값이 멈추면 시드 1731에서는 638회에서 248회로 줄었습니다.",
        "通常の信号では、学習シード3種類すべてで直接回帰が最も多く挿入を維持しました。最後の50 msで値が止まると、シード1731では638回から248回に減りました。"))}
    <p class="fine">${t("Browser and Python hold verdicts differed in 7 of 50,176 pairs. We adapted mean velocity and direction loss to a single position correction.",
      "브라우저와 Python에서 각각 50,176건을 실행해 보니 안착 유지 판정 7건이 달랐습니다. 논문의 평균 속도와 방향 손실을 한 번의 위치 보정에 맞춰 구현했습니다.",
      "ブラウザとPythonの維持判定は50,176組中7組で異なりました。論文の平均速度と方向損失を、1度の位置補正に合わせて実装しました。")}</p></div></div>`,
    [[t("One vs. sixteen","1회와 16회 비교","1回と16回を比較"),step],[t("Seven disagreements","판정이 다른 7건","判定が分かれた7件"),step+"#boundary"],
     ["Geng et al. · MeanFlow","https://arxiv.org/abs/2505.13447"],["Fang et al. · OMP","https://proceedings.mlr.press/v306/fang26h.html"],
     [text.reproduce,doc("fr3-step")]]);

  page("FR3　 /　 04　 "+t("Wrist sensing","손목 센서","手首センサー"),`
    <div class="pair"><div class="stack">
    ${photo("wrist-2000",t("A stalls. B holds with one restored measurement.",
      "신호가 멈춘 채 끝난 A와 한 번의 측정값으로 안착을 유지한 B의 최종 단면",
      "信号が止まったAと、1点の復元で挿入を維持できたBの最終断面"),restored)}
    <div class="labelPair"><p><strong class="a">A　0.32 mm</strong>${t("Stops at the rim","입구에서 멈춤","入口で停止")}</p>
    <p><strong class="b">B　25.98 mm</strong>${t("Stays seated","안착 유지","挿入状態を維持")}</p></div>
    <p class="detail">${t("We restored this sample at 1,024 matched positions with seed 1731. B <b>gained 168 holds and lost 10</b>. The image shows position 206, chosen to illustrate the split.",
      "시드 1731의 같은 1,024개 위치에서 이 측정값을 복원하니 <b>168곳은 새로 안착을 유지했고 10곳은 오히려 실패</b>했습니다. 그림은 차이가 뚜렷한 206번 위치입니다.",
      "シード1731で同じ1,024か所を比較すると、復元により<b>168か所で新たに成功し、10か所では逆に失敗</b>しました。図は差が大きい206番の例です。")}</p>
    <div class="notes">${ref(t("Restore a sample","한 번 복원하기","1点だけ復元"),restored)}
    ${ref(t("Find a loss","실패로 바뀐 위치 찾기","失敗に変わった位置を見る"),wrist+"#repair")}</div>
    </div><div class="stack tight">
    <div class="chartHeading">${t("What if the freeze lasts longer?","신호가 더 오래 멈춘다면?","信号の停止が長引くと？")}
    <span class="fine">${t("Holds · 1,024 positions","안착 유지 횟수 · 1,024곳","維持回数・1,024か所")}</span></div>
    ${legend(t(["Multilayer perceptron (MLP)","Transformer"],["다층 퍼셉트론(MLP)","트랜스포머"],["多層パーセプトロン（MLP）","トランスフォーマー"]))}
    ${outageGraph(t)}
    <p class="detail">${t("In a separate test both models trained on brief outages. The MLP led for all three seeds at 50 ms. Seeds split at 60 ms. At 70 ms the transformer led for all three.",
      "짧은 신호 정지를 학습한 두 모델의 별도 비교입니다. 50 ms에서는 세 학습 시드 모두 MLP가 앞섰고, 60 ms에는 순위가 갈렸습니다. 70 ms에서는 트랜스포머가 모두 앞섰습니다.",
      "短い停止を学習した別の2モデルの比較です。50 msでは全シードでMLPが上回り、60 msでは順位が分かれ、70 msでは全シードでトランスフォーマーが上回りました。")}</p>
    <small>${t("The lines connect 13 measured values per model at seed 1731.",
      "곡선은 시드 1731의 실제 13개 비교 지점을 이었습니다.",
      "折れ線はシード1731で各モデルの計測値13点を結んでいます。")}</small>
    </div></div><div class="cut after"><p class="detail">${t("<b>Does the highest weight identify the most useful reading?</b> Restoring the highest-weight sample of five yielded fewer holds than a uniform random choice in expectation, across both training methods and all three seeds.",
      "<b>큰 가중치가 곧 큰 효과일까?</b>　다섯 후보 중 가중치가 가장 큰 시점을 복원한 결과는 두 학습 방식과 세 시드의 여섯 비교 모두에서 무작위 선택의 기댓값보다 낮았습니다.",
      "<b>重みが大きいほど効果も大きい？</b>　5点のうち重みが最大の値を復元したところ、学習方法2種類とシード3種類の全6条件で、維持回数は無作為に1点選んだ場合の期待値を下回りました。")}</p></div>`,
    [[t("Change outage length","신호 정지 시간 바꾸기","停止時間を変更"),wrist+"?scanMs=60#duration"],
     [t("Test your model","직접 채점하기","自分のモデルを採点"),wrist+"#practice"],
     ["Vogt-Lowell et al. · When Sensors Fail","https://arxiv.org/html/2603.04648v1#S4"],[text.experiment,doc("fr3-wrist")]],"tone");

  const frames = [
    [0, t("Just before the push","힘을 가하기 직전","押す直前"),
      t("In A, the right foot carries 270 N at 2.400 s. In B, the left foot carries 358 N at 2.450 s.",
        "보행 시작 후 2.400초인 A는 오른발에 270 N, 2.450초인 B는 왼발에 358 N이 실렸습니다.",
        "歩行開始から2.400秒のAは右足に270 N、2.450秒のBは左足に358 Nの荷重がかかっています。")],
    [400, t("Heights diverge","골반 높이가 벌어지기 시작","骨盤の高さに差が出る"),
      t("Pelvis height is 0.695 m in A and 0.714 m in B, measured 400 ms after each onset.",
        "밀기 시작한 지 400 ms 뒤 골반의 높이는 A가 0.695 m, B가 0.714 m였습니다.",
        "力を加え始めてから400 ms後の骨盤の高さは、Aが0.695 m、Bが0.714 mでした。")],
    [862, t("A falls below 0.50 m","A의 골반이 0.5 m 아래로","Aの骨盤が0.50 mを下回る"),
      t("A reaches 0.498 m and B reaches 0.767 m. Only A crosses the fall threshold.",
        "골반 높이가 A는 0.498 m, B는 0.767 m였습니다. 시뮬레이터는 A만 낙상으로 판정했습니다.",
        "骨盤の高さはAが0.498 m、Bが0.767 mでした。転倒と判定されたのはAだけです。")],
  ];
  page("G1　 /　 01　 "+t("Walking under load","보행과 외력","歩行と外力"),`
    <div class="flow">${frames.map(([ms,h,p])=>figure("balance-"+ms,"G1 · "+ms+" ms · "+h,
      balance+"?ms="+ms,`<strong>${ms} ms　${h}</strong>${p}`)).join("")}</div>
    <div class="pair cut after"><div class="stack tight">
    <h3>${t("Speed returned. The path still changed.","속도를 되찾아도 경로가 달라졌습니다","速度は戻っても、歩く経路は変わる")}</h3>
    <div class="row">${num("898","a","med")}<b>${t("of 1,818 finished over 1 m away","/ 1,818건에서 1 m 넘게 벗어남","/ 1,818件で終点が1 mを超えてずれた")}</b></div>
    <p class="detail">${t("These walks stayed upright and recovered speed after a 100 ms push. We compared their endpoints after 8 s with a walk without a push. We chose the 1 m cutoff after the sweep.",
      "100 ms 동안 힘을 받은 뒤 넘어지지 않고 속도까지 회복한 경우입니다. 8초 시점의 위치를 밀지 않았을 때의 종점과 비교했습니다. 1 m 기준은 실험 후 정했습니다.",
      "100 ms押されても転ばず、速度を取り戻した試行です。8秒時点で、押さなかった場合の終点と比べました。1 mという目安は実験後に決めました。")}</p>
    </div><div class="stack tight"><h3>${t("What if we replay only the torques?","기록한 토크만 재생하면 어떻게 될까?","記録したトルクだけを再生すると？")}</h3>
    <p class="detail">${t("Replaying browser torques in native MuJoCo led to falls in all 129 tests. Even the unpushed control fell at 4.398 s.",
      "별도 실험에서 브라우저의 토크를 네이티브 실행에 그대로 넣자 129건 모두 낙상했습니다. 외력을 주지 않아도 4.398초에 넘어졌습니다.",
      "ブラウザでのトルクをネイティブ版で再生すると129件すべてで転倒しました。外力を加えなくても4.398秒で倒れました。")}</p>
    <p class="detail">${t("Recomputing torques from saved joint targets and current joint states matched all 129 verdicts, including the 10 original falls. The paths still differed.",
      "저장한 목표 각도와 현재 관절 상태로 토크를 다시 계산하면 원본의 낙상 10건을 포함해 129건 모두 판정이 일치했습니다. 이동 경로에는 차이가 남았습니다.",
      "記録した目標角と現在の関節状態からトルクを計算し直すと、元の転倒10件を含め全129件で判定が一致しました。経路には差が残りました。")}</p>
    </div></div>`,
    [[t("Push and foot loads","힘과 발 하중","外力と足の荷重"),balance+"?window=push&ms=40&rate=0.1#signals"],
     [t("4,096 pushes","4,096개 외력 조건","外力4,096条件"),library+"?set=balance&file=sweep.csv&metric=drift#viewer"],
     [t("Replay feedback","피드백 재생","フィードバックの再生"),balance+"feedback/"],[text.reproduce,doc("g1-balance")]]);

  const mapLabels = t(["A faster 114","B faster 628","Tied 4","A only 6","Both failed 28"],
    ["A 기준형 114","B 감쇠형 628","동시 4","A만 성공 6","모두 실패 28"],
    ["Aが早い 114","Bが早い 628","同時 4","Aのみ成功 6","両方失敗 28"]);
  page("GO2　 /　 "+t("Landing and recovery","착지와 회복","着地と姿勢回復"),`
    <div class="row spread"><b>${t("Which controller settled sooner?","안정화가 더 빠른 제어기","先に安定した制御器")}</b>
    ${legend(mapLabels,mapColors,"go2key")}</div>
    ${go2map(t)}
    <div class="interactive">
    <button type="button" id="poseZoom" aria-pressed="false" aria-controls="poses">${text.zoom}</button>
    <label>${t("Height","높이","高さ")} <select id="ph"></select></label>
    <label>${t("Roll","기울기","傾き")} <select id="pd"></select></label>
    <output id="ans" aria-live="polite"></output>
    <a href="${attr(url(go2))}" id="runPose">${t("Open this pose in 3D","선택한 자세를 3D로 열기","この姿勢を3Dで見る")} ↗</a>
    </div>
    <div class="pair cut after" style="grid-template-columns:1.15fr 1fr">
    <div class="stack tight">
    ${figure("go2-pair",t("A stands on four feet. B is upside down.","기준 PD는 네 발로 서 있고 감쇠형 PD는 뒤집힌 장면",
      "Aは四つ足で立ち、Bは仰向けに倒れています。"),go2+"?height=48&roll=31&frame=900",
      t("Starting at 48 cm and 31°, shown 1.8 s after release.","높이 48 cm, 기울기 31°에서 1.8초가 지난 모습입니다.",
        "高さ48 cm、傾き31°から落として1.8秒後の様子です。"))}
    ${table(t(["Release","A · Reference","B · Damped"],["시작 조건","A 기준형","B 감쇠형"],["初期条件","A 基準","B 減衰強化"]),
      [[40,8,83],[40,28,221],[48,31,803]].map(([h,r,f])=>[ref(h+" cm · "+r+"°",go2+`?height=${h}&roll=${r}&frame=${f}`),
        ...trial(h,r).map(v=>v===null?`<b class="hot">${text.fail}</b>`:n(v)+" ms")]),"compact")}
    </div><div class="stack tight">
    <h3>${t("Both PD gains changed","감쇠와 강성을 함께 바꿨습니다","剛性と減衰を同時に変えた")}</h3>
    <p class="detail">${t("At 40 cm, B was 20 ms faster at 8° and A was 38 ms faster at 28°. We timed the start of the last stable interval. It had to last at least 0.4 s through the end of the 3 s trial.",
      "40 cm에서 출발할 때 8°에서는 B가 20 ms, 28°에서는 A가 38 ms 빨랐습니다. 3초 실험이 끝날 때까지 0.4초 이상 안정적으로 버틴 경우, 마지막 안정 구간이 시작된 시각을 쟀습니다.",
      "高さ40 cmでは、8°でBが20 ms早く、28°でAが38 ms早く安定しました。3秒の試行終了まで0.4秒以上安定が続いた場合に、最後の安定区間の開始時刻を測りました。")}</p>
    <p class="detail">${t("The challenge fixes the pose at 40 cm and 8°. Tune the joint gains, score locally and download the JSON entry.",
      "공개 챌린지는 40 cm와 8°로 고정됩니다. 관절 설정을 바꿔 브라우저에서 채점한 뒤 제출용 JSON을 내려받을 수 있습니다.",
      "公開チャレンジは40 cm、8°で統一しています。関節のゲインを変えてブラウザで採点し、提出用のJSONをダウンロードできます。")}</p>
    <div class="notes">${ref(t("Go2 leaderboard","Go2 공개 리더보드","Go2のランキング"),"robots/landing/")}
    ${ref(t("How to enter","참가 방법","参加方法"),source+"web/landing-entries/README.md")}</div>
    </div></div>`,
    [[chapter[7][0],go2],[t("1,560 trials · CSV","1,560회 CSV","1,560試行のCSV"),site+"robots/landing/recovery.csv"],
     [t("Stability criteria","안정화 기준","安定の判定基準"),doc("go2-recovery")],
     [t("G1 walking challenge","G1 보행 챌린지","G1歩行チャレンジ"),"robots/g1/#leaderboard"]],"tone");

  page("G1　 /　 02　 "+t("Terrain sensing","지형을 읽는 센서","足場の計測"),`
    <div class="pair"><div class="stack">
    ${photo("ankle-510",t("The ankle slides at site 489 but holds at 505.","489번 위치에서 미끄러져 내려간 발목과 505번 위치에서 버틴 발목",
      "489番で滑り落ちた足首と505番で踏みとどまった足首"),ankle+"?ms=510&d=29")}
    <div class="labelPair"><p><strong class="a">A　3 / 48</strong>${t("Passes at site 489","489번 위치에서 지지","489番での成功回数")}</p>
    <p><strong class="b">B　48 / 48</strong>${t("Passes at site 505","505번 위치에서 지지","505番での成功回数")}</p></div>
    <p class="detail">${t("At 510 ms with load 29, the sole centers have moved horizontally by 143.8 mm and 0.3 mm since first contact.",
      "하중 29번을 적용하고 510 ms가 지난 모습입니다. 첫 접촉 때부터 발바닥 중심이 이동한 수평 거리는 각각 143.8 mm와 0.3 mm입니다.",
      "荷重29番で510 ms後の様子です。初めて接触してから、足裏の中心が水平方向にそれぞれ143.8 mm、0.3 mm移動しました。")}</p>
    <div class="row">${action(t("Replay both drops","같은 낙하 재생","落下を再生"),ankle+"?ms=510&d=29")}
    ${ref(t("See the scan","센서 격자 보기","測定点を見る"),ankle+"?pitch=10#scan")}</div></div>
    <div class="stack"><h3>${t("A 10 mm grid reveals the gap","센서 간격을 10 mm로 줄이면","測定間隔を10 mmに狭めると")}</h3>
    <p class="detail">${t("Now 36 of 325 locations differ in height. Each model learned to predict the probability of support from a scan at its own spacing.",
      "325곳 중 36곳에서 높이 차이가 드러납니다. 각 간격에 맞춰 학습한 모델이 하중을 지탱할 확률을 어떻게 예측하는지 확인했습니다.",
      "325点のうち36点で高さが異なります。それぞれの間隔で学習したモデルが、荷重を支えられる確率をどう予測するか比べました。")}</p>
    ${table(t(["Height scan","Estimate A","Estimate B"],["높이 측정","A의 예측","B의 예측"],["高さの測定","Aの予測","Bの予測"]),
      [[t("40 mm · 28 points","40 mm · 28곳","40 mm・28点"),"24.7%","24.7%"],
       [t("10 mm · 325 points","10 mm · 325곳","10 mm・325点"),'<b class="a">6.0%</b>','<b class="b">95.4%</b>']])}
    <div class="block"><div class="eyebrow">${t("SENSOR OFFSET　 /　 SITE B","센서 위치 오차　 /　 B 위치","センサーの位置ずれ　 /　 B地点")}</div>
    <div class="row" style="margin:13px 0">${num("95.4%","a","med")} <span>→</span> ${num("49.0%","b","med")}</div>
    <p class="detail">${t("Shifting only the 10 mm scan by 20 mm on each axis changes the estimate. The simulated drop stays the same.",
      "10 mm 격자의 센서만 두 축으로 20 mm씩 옮겨도 예측이 바뀝니다. 계산해 둔 낙하 궤적은 그대로입니다.",
      "10 mm間隔のセンサーだけを両軸に20 mmずつずらすと予測が変わります。計算済みの落下軌道は同じです。")}</p></div>
    <p class="fine">${t("Inspired by SOLE, this test isolates one ankle and a virtual load. Page 7 covers whole-body walking.",
      "SOLE의 발 단위 평가 방식을 참고했습니다. 이 실험에서는 발목 하나와 가상 하중만 모델링했습니다. 전신 보행은 7쪽에서 따로 다뤘습니다.",
      "SOLEの足単位の評価を参考に、足首ひとつと仮想荷重だけをモデル化しました。全身の歩行は7ページで扱っています。")}</p>
    </div></div>`,
    [[t("Move the sensor","센서 위치 바꾸기","センサーを移動"),ankle+"?pitch=10&dx=20&dy=20#alignment"],
     [t("48 loads at site 489","489번의 48가지 하중","489番の48通りの荷重"),library+"?set=foothold&file=support.csv&site=489#viewer"],
     ["Sood et al. · SOLE","https://arxiv.org/html/2612.01397v1#S3.SS1"],[text.experiment,doc("g1-foothold")]]);

  const clockTime = (ms) => clocks+"?site=1879&d=13&value="+ms;
  page("G1　 /　 03　 "+t("Control and observation","제어와 관측","制御と観測"),`
    <div class="row spread"><h3>${t("Difference in support counts","지지 조건을 충족한 횟수의 차이","荷重を支えた回数の差")}
    <span class="fine">B − A · ${text.pairs.replace("{n}","124,224")}</span></h3>
    ${legend(t(["A leads at 9 times","B leads at 12"],["A 우세 9회","B 우세 12회"],["Aが優勢な時点 9","Bが優勢な時点 12"]))}</div>
    ${clockPlot(t,text,url)}
    <div id="timeGrid" role="group" aria-label="${t("Pass differences by time","판정 시점별 지지 횟수 차이","判定時刻別の成功回数の差")}"></div>
    <div class="row spread fine"><span class="bigNote">${t("Select a bar to inspect that instant.","막대를 누르면 해당 시점으로 이동합니다.","棒を押すと、その時点を確認できます。")}</span>
    <span class="smallNote">${t("Select a time. Its count difference appears below it.","위는 시점, 아래는 두 설정 간 지지 횟수의 차이입니다.","上段は時刻、下段は成功回数の差です。")}</span>
    <span>${t("Time from release (ms)","착지 실험 시작 후 경과 시간 (ms)","落下開始からの時間（ms）")}</span></div>
    <div class="interactive scrubBox">
    <div class="timePicker"><label for="instant">${t("Check at","판정 시점","判定時刻")}</label>
    <output id="instantLabel" for="instant">600 ms</output><input id="instant" type="range" min="560" max="600" value="600" step="2"></div>
    <output id="timeCounts" for="instant"></output>
    <a id="openTime" href="${attr(url(clocks+"?value=600#effect"))}">${t("View in the lab","이 시점에서 열기","実験画面で見る")} ↗</a></div>
    <div class="pair cut after" style="grid-template-columns:1fr 1.15fr">
    <div><h3>${t("One pair at two instants","같은 발목을 언제 판정할까?","同じ足首をいつ判定するか")}</h3>
    <p style="margin-top:12px" class="detail">${t("At placement 1879 with load 13, both pass at 598 ms. At 600 ms, A has one contact and B has five. A lacks the three points needed for a support triangle.",
      "1879번 위치와 하중 13번에서 598 ms에는 두 쪽이 모두 버텼습니다. 600 ms에는 접촉점이 A에 한 개, B에 다섯 개 남았습니다. A는 접촉점 세 개로 지지 삼각형을 만들 수 없었습니다.",
      "配置1879番、荷重13番では598 msの時点で両方とも成功です。600 msではAの接触点は1点、Bは5点です。Aは三角形を作るのに必要な3点を確保できませんでした。")}</p>
    <div class="row after">${action(t("Open 598 ms","598 ms 열기","598 msを見る"),clockTime(598))}
    ${action(t("Open 600 ms","600 ms 열기","600 msを見る"),clockTime(600))}</div></div>
    <div>${table(t(["Rule","A only","B only","Disagree"],["판정 기준","A만 지지","B만 지지","판정 불일치"],["判定基準","Aのみ成功","Bのみ成功","不一致"]),[
      ...data.timing.slice(-2).map(([ms,a,b])=>[ref(ms+" ms",clocks+"?value="+ms+"#grid"),n(a),n(b),n(a+b)]),
      [ref(t("At least 11 of 21","21회 중 11회 이상","21回中11回以上"),clocks+"?rule=votes&value=11#grid"),"145","156","301"],
      [ref(t("All 21","21회 모두","21回すべて"),clocks+"?rule=votes&value=21#grid"),"2,199","2,355","4,554"]],"compact")}
    <p class="fine">${t("Only the observation time and rule changed. The same trajectories cannot tell us which rule best predicts physical support.",
      "같은 궤적에서 시점과 통과 기준만 바꿨습니다. 과반수 규칙이 실제로 더 적절한지는 별도 검증이 필요합니다.",
      "同じ軌道で観測時刻と判定基準だけを変えました。過半数の基準が実際の支持に適しているかは別途検証が必要です。")}</p></div></div>`,
    [[t("3D contacts","3D 접촉점","3Dの接触点"),clocks+"?view=contact#stage"],
     [t("1,740 disagreements","판정이 갈린 1,740쌍","判定が分かれた1,740組"),library+"?set=clocks&file=switches.csv&a=6#viewer"],
     [t("All scoring rules","시간과 기준별 결과","判定基準別の結果"),library+"?set=clocks&file=horizons.csv#viewer"],[text.experiment,doc("g1-clocks")]],"ink");

  const final = data.timing.at(-1);
  const difference = v => `<b class="${v>0?"b":"a"}">${v>0?"+":"−"}${Math.abs(v).toFixed(4)}${t(" pp","%p","")}</b>`;
  const perSite = t("Equal placements","배치별 같은 비중","配置ごとに均等");
  const perTerrain = t("Equal terrains","지형별 같은 비중","地形ごとに均等");
  page("G1　 /　 04　 "+t("Sample weights","표본 구성","標本の重み"),`
    <div class="pair" style="grid-template-columns:1.49fr 1fr"><div class="stack">
    ${figure("g1-weights-"+lang,t("Seven terrain differences and a sensitivity chart with load 45 omitted.",
      "일곱 지형별로 성공률의 차이를 표시한 막대그래프와 하중 45번을 제외한 비교 화면",
      "7地形ごとの成功率の差と荷重45番を除いた比較画面"),clocks+"?omitDraw=45#weights",
      t("◇ marks a reversal. At 600 ms, only load 45 flips the terrain ranking.",
        "◇는 하중을 하나씩 뺐을 때 순위가 뒤집힌 곳입니다. 600 ms에서는 45번이 유일합니다.",
        "◇は順位が逆転した箇所です。600 msでは荷重45番だけです。"))}
    ${table([t("Pass rate (B − A)","성공률 차이 (B − A)","成功率の差 B − A（ポイント）"),perSite,perTerrain],[
      [t("All 124,224 pairs","전체 124,224쌍","全124,224組"),...final[3].map(difference)],
      [t("Omit 45 · 121,636 pairs","45번 제외 121,636쌍","45番を除く121,636組"),...final[4][45].map(difference)]],"compact")}
    </div><div class="stack">
    ${instruction(1,t("Choose a weighting","비중을 정합니다","重みを決める"),
      t("A placement combines position and yaw. The ramp has four orientations at one point. The offset slabs have 1,140 placements. Equal terrain weights give these groups the same influence.",
        "배치는 발의 위치와 방향을 합친 조건입니다. 경사면은 한 지점의 방향 4개, 엇갈린 발판은 1,140개 배치입니다. 지형별로 똑같이 세면 두 집단이 같은 비중을 갖습니다.",
        "配置は足の位置と向きの組み合わせです。斜面は1地点で向きが4通り、段違いの足場は1,140通りです。地形ごとに均等にすると両者の重みが同じになります。"))}
    ${instruction(2,t("Omit load 45","하중 45번을 뺍니다","荷重45番を除く"),
      t("On the ramp, two of four A-only passes disappear. The one B-only pass remains. Remove that load on every terrain and B leads under both weightings.",
        "경사면에서 A만 버틴 4건 중 2건이 빠집니다. B만 버틴 1건은 남습니다. 다른 지형에서도 같은 하중을 빼고 집계하면 두 방식 모두 B가 앞섭니다.",
        "斜面ではAのみ成功した4件のうち2件が外れます。Bのみ成功した1件は残ります。他の地形でも同じ荷重を除くと、どちらの集計でもBが上回ります。"))}
    ${instruction(3,t("Inspect the omitted trial","빠진 조건을 확인합니다","除いた試行を確かめる"),
      t("On the ramp at site 2584, A passes. B’s contact triangle is too small.",
        "경사면 2584번에서 A는 지지 조건을 충족합니다. B는 접촉점이 만든 삼각형의 면적이 기준에 미치지 못합니다.",
        "斜面の2584番でAは成功。Bは接触点が作る三角形の面積が基準に届きません。"))}
    <div class="row">${action(t("Omit 45","45번을 뺀 결과","45番を除いた結果"),clocks+"?omitDraw=45#weights")}
    ${ref(t("Replay the pair","빠진 장면 열기","除いた場面を見る"),omitted)}</div></div></div>
    <div class="interactive summaryGrid">
    <div class="row spread"><h3>${t("Change the load or scoring time","하중과 시점을 직접 바꿔 보세요","荷重と判定時刻を変えてみる")}</h3>
    <div class="row"><label>${t("Time","시점","時刻")} <select id="testTime"></select></label>
    <label>${t("Omit","뺄 하중","除く荷重")} <select id="skipLoad"></select></label>
    <button type="button" id="restoreLoad">${t("All loads","전체 복원","すべて戻す")}</button></div></div>
    <div class="weightOutputs"><div>${perSite}<output id="placements"></output></div>
    <div>${perTerrain}<output id="terrains"></output></div>
    <div>${t("Loads that reverse the terrain result","지형별 순위가 바뀌는 하중","地形別の順位が逆転する荷重")}<output id="flipped"></output></div></div>
    <div class="row spread"><span id="kept" aria-live="polite"></span><a id="weightLive" href="${attr(url(clocks+"#weights"))}">${t("Inspect this comparison","이 조건으로 비교 화면 열기","この条件で比較画面を開く")} ↗</a></div></div>
    <div class="cut after"><p class="fine">${t("The 48 subsets overlap extensively because each excludes just one load. We did not measure how often a real robot encounters each terrain.",
      "한 번에 한 조건만 빼므로 48번의 계산에 쓰인 표본은 대부분 겹칩니다. 실제로 어떤 지형을 얼마나 자주 밟는지는 측정하지 않았습니다.",
      "一度に除く荷重はひとつなので、48回の集計には同じ試行が多く含まれます。実際のロボットが各地形を歩く頻度は測定していません。")}</p></div>`,
    [[t("All loads","전체 하중으로 비교","全荷重で比較"),clocks+"#weights"],
     [t("Load 43 under majority voting","과반 기준에서 바뀌는 43번","過半数の基準で逆転する43番"),clocks+"?rule=votes&value=11&omitDraw=43#weights"],
     [t("Check with Python","Python으로 검산","Pythonで検算"),doc("g1-clocks")+"#what-happens-if-every-terrain-has-the-same-influence"]],"tone");

  page("G1　 /　 05　 "+t("Numerical reproducibility","수치 재현성","数値の再現性"),`
    <div class="pair"><div class="stack tight">
    ${figure("g1-exception-"+lang,t("Contact footprints and the timeline of differences. Only one footprint forms a triangle.",
      "같은 발목에서 한쪽만 삼각형을 만드는 접촉면과 시간에 따른 차이를 표시한 그래프",
      "一方だけで三角形を作れる接触面と、時刻ごとのずれを示すグラフ"),exception,
      t("Contact counts differed at 38 of 1,201 frames. The maximum separation between computed sole centers was 0.695 µm.",
        "1,201개 시점 중 38곳에서 접촉점 수가 달랐습니다. 발바닥 중심의 위치 차이는 최대 0.695 µm였습니다.",
        "1,201時点中38時点で接触点の数が異なり、足裏の中心位置の差は最大0.695 µmでした。"))}
    ${table(["600 ms",t("Native MuJoCo","네이티브 MuJoCo","ネイティブ版MuJoCo"),"Node.js"],[
      [t("Contacts","접촉점 수","接触点数"),"2","4"],
      [t("Largest triangle","가장 큰 삼각형","最大の三角形"),"0 mm²","5,228.39 mm²"],
      [t("Support","지지 판정","支持判定"),`<b class="hot">${text.fail}</b>`,`<b class="a">${t("Passed","통과","成功")}</b>`]],"compact")}
    </div><div class="stack">
    <h3>${t("Change a single number once","계산 중 숫자 하나를 바꿔 보니","数値をひとつだけ変えてみる")}</h3>
    <p class="detail">${t("At one torque update, we replaced one intermediate value with the next representable number above or below it. We tested both directions at each of 283 instants, for 566 replays per browser.",
      "토크를 구할 때 쓰는 값 하나를 컴퓨터가 저장할 수 있는 바로 위나 아래 숫자로 한 번만 바꿨습니다. 283개 시점을 양방향으로 바꿔 각 환경에서 566번씩 다시 실행했습니다.",
      "トルク計算中の値を1回だけ、浮動小数点で表現できる隣の値に置き換えました。283時点で上と下の両方向を試し、ブラウザごとに566回再生しました。")}</p>
    <div class="block">
    <div class="eyebrow">${t("VERDICTS CHANGED FROM EACH BROWSER’S BASELINE","해당 환경의 기존 판정이 바뀐 횟수","各ブラウザで元の判定が変わった回数")}</div>
    <dl class="metrics after"><div><dt>Chrome 158</dt><dd class="a">86 / 566</dd></div><div><dt>WebKit 27.2</dt><dd class="b">120 / 566</dd></div></dl>
    </div>
    <p class="detail">${t("Across the full replay, Chrome and Node.js disagreed with native MuJoCo on the same single final outcome. WebKit matched every native verdict at all 21 scoring times.",
      "전체 재계산에서 Chrome과 Node.js는 동일한 한 사례에서만 네이티브와 최종 판정이 달랐습니다. WebKit의 판정은 21개 시점 모두 네이티브 실행과 일치했습니다.",
      "全件の再計算では、ChromeとNode.jsで同じ1件の最終判定がネイティブ版と異なりました。WebKitでは全21時点の判定がネイティブ版と一致しました。")}</p>
    <p class="fine">${t("These 1,132 rounding probes concern a single case. They cannot estimate sensor precision or hardware failure rates.",
      "반올림 실험 1,132건은 이 한 사례의 민감도를 살펴본 결과입니다. 수치 차이로 실제 센서 정밀도나 장비 고장률을 추정할 수 없습니다.",
      "丸めの影響を調べた1,132試行はすべて同じ1件が対象です。センサーの精度や実機の故障率は推定できません。")}</p>
    </div></div>`,
    [[t("First difference at 515.5 ms","첫 차이 515.5 ms","最初の差 515.5 ms"),exception],
     [t("One step down at 34 ms","34 ms에서 한 단계 바꾸기","34 msで1段階下げる"),clocks+"?probeMs=34&neighbour=-1#precision"],
     [t("Replay audit","검증 기록과 절차","検証記録と手順"),doc("g1-clocks")+"#native-and-web-replay"]]);

  const archiveNames = {
    insertion: t("FR3 insertion and retries","FR3 삽입과 재시도","FR3の挿入と再試行"),
    probe: t("Six-axis contact probe","6축 접촉 탐색","6軸での接触探索"),
    transfer: t("Joint and wrist sensing","관절과 손목 센서","関節と手首のセンサー"),
    step: t("Inference budget","추론 횟수 비교","推論回数の比較"),
    wrist: t("Wrist signal recovery","손목 신호 복원","手首の信号の復元"),
    balance: t("G1 balance under a push","G1 보행과 외력","G1の歩行と外力"),
    foothold: t("Ankle support and terrain","발목 지지와 지형","足首の支持と地形"),
    clocks: t("G1 control timing","G1 제어 주기","G1の制御周期"),
  };
  const rows = Object.entries(edition.archives).map(([key,file])=>[
    ref(archiveNames[key],library+"?set="+key),
    data.archiveMB[key]+" MB",
    `<a href="${site+file}" aria-label="ZIP · ${archiveNames[key]}">ZIP ↓</a>`,
  ]);
  const example=ref(t("a split verdict","판정이 갈린 행","判定が分かれた行"),library+"?set=clocks&file=switches.csv&a=6&site=1879&draw=13#viewer");
  const kit=ref(t("wrist exercise","손목 센서 실습 자료","手首センサーの実習資料"),site+wrist+"data/fr3-wrist-kit.zip");
  const score=ref(t("local scorer","채점 화면","採点画面"),wrist+"#practice");
  page("OPEN DATA　 /　 "+t("Verification","검증과 활용","検証と活用"),`
    <div class="pair" style="grid-template-columns:.94fr 1.19fr">
    <div class="stack tight">
    ${table(t(["Study","Size","Get"],["연구 자료 열기","파일 용량","받기"],["研究データ","容量","入手"]),rows,"compact","packs")}
    <div class="row cut" style="display:grid;grid-template-columns:92px 1fr">${qr(url(library),text.archive,92)}
    <p class="detail">${t("Select a title to inspect the data. Check your file against the published SHA-256 in the browser.",
      "표에서 제목을 누르면 데이터를 살펴볼 수 있습니다. 파일 무결성은 브라우저에서 공개된 SHA-256과 대조합니다.",
      "表のタイトルからデータを開けます。ブラウザでファイルのSHA-256を公開値と照合できます。")}</p></div>
    </div><div class="stack">
    ${instruction(1,t("Choose a matched pair","비교할 조건을 고릅니다","条件をそろえる"),
      t(`Select a row number to match the physical conditions. Start with ${example} and open the 3D view to inspect the contacts.`,
        `결과표의 행 번호를 누르면 물리 조건을 맞춰 볼 수 있습니다. ${example}에서 3D를 눌러 접촉점을 확인하세요.`,
        `表の行番号を押すと物理条件をそろえられます。${example}から3D画面を開き、接触点を確かめましょう。`))}
    ${instruction(2,t("Try your own algorithm","내 알고리즘으로 시험합니다","自分のアルゴリズムを試す"),
      t(`Change the correction function in the ${kit}. Load the JSON into the ${score}. Test 64 positions before all 1,024. Results stay in the current tab.`,
        `${kit}의 예제에서 보정량을 구하는 함수를 바꾸고 JSON을 ${score}에 넣습니다. 64곳에서 먼저 확인한 뒤 전체 1,024곳을 채점하세요. 결과는 현재 탭에만 남습니다.`,
        `${kit}で補正量を求める関数を変え、JSONを${score}で開きます。まず64か所、続いて全1,024か所を採点します。結果はこのタブだけに残ります。`))}
    <div class="cut"><h3>${t("What we verified","검증 범위","検証の範囲")}</h3>
    <p class="lastline">${t("We reran 120,560 FR3 sensor trials in MuJoCo 4.1.0 and compared six measurements and seating labels. The timing study reuses 248,448 of 993,792 G1 ankle drops.",
      "MuJoCo 4.1.0에서 FR3의 두 센서 실험 120,560건을 다시 계산해 여섯 수치와 안착 판정을 대조했습니다. G1 발목 실험 993,792건 중 248,448건은 시간 설정 연구에 다시 쓰였습니다.",
      "MuJoCo 4.1.0でFR3のセンサー実験120,560件を再計算し、6つの値と挿入判定を照合しました。G1の足首の落下993,792件中248,448件を制御周期の研究でも使いました。")}</p>
    <p class="fine" style="margin-top:10px">${t("CSV rows include summaries and repeated conditions. We independently adapted selected methods. Hardware performance and tolerances remain unverified.",
      "CSV 행에는 집계와 반복 측정이 섞여 있습니다. 논문에서 일부 방법을 골라 독립적으로 시험했으며, 실제 로봇의 성능과 물리적 공차는 검증하지 않았습니다.",
      "CSVには集計や同じ条件の繰り返しを含みます。論文の手法を一部取り入れ、独自に検証しました。実機の性能と公差は未検証です。")}</p></div>
    <div class="notes">${link(text.code+" "+commit.slice(0,7),repository+"/commit/"+commit,"code")}
    ${ref(t("Six Python exercises","파이썬 실습 6개","Python実習6題"),release)}${ref(t("Display tests","화면 검사 방법","画面の検証"),doc("display"))}</div>
    </div></div>`,
    [[text.catalog,catalog],[text.index,"reports/"],[text.readme,guide],[t("Repository","공식 저장소","リポジトリ"),repository]],"tone");

  if (pages.length!==chapter.length) throw new Error("Check chapter count");
  return pages.map(page=>page.replace(/(?<=\d) (?=(?:ms|mm²|mm|cm|m²|m|kg|MB|µm|N|s)(?:[^a-zA-Z]|$))/gu,"\u00a0")).join("\n");
}
