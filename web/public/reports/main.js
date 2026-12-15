import {publication} from "./publication.js";

const {contents, frames, repository, site, tag, edition, releaseName, kit, commit, date} = publication;
const $ = id => document.getElementById(id);
const root = document.documentElement;
const base = new URL(edition+"/",location.href);
const assets = repository+"/releases/download/"+tag+"/";
let selected = frames.length-1;
const t = (en,ko,ja) => ({en,ko,ja})[root.lang];
function route(path,values={}) {
  const url = new URL(path,location.href);
  url.search = new URLSearchParams({lang:root.lang,theme:root.dataset.theme,...values});
  return url.href;
}
function line(id,text,href) {
  $(id).textContent = text;
  if (href) $(id).href = href;
}
function element(tag,text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}
function link(href,text) {
  const a = element("a",text);
  a.href = href;
  return a;
}
const page = (n,params) => route(base,params)+"#p"+n;
const number = n => String(n).padStart(2,"0");

for (const [i,[ms]] of frames.entries()) {
  const button = element("button",ms+" ms");
  button.type="button";
  button.addEventListener("click",()=>{selected=i;compare()});
  $("frames").append(button);
}

function compare() {
  const [ms,a,b] = frames[selected];
  $("preview").src = new URL("assets/balance-"+ms+".webp",base);
  $("preview").alt = t(`G1 at ${ms} ms after each push began. A on the left, B on the right.`,
    `밀기 시작한 지 ${ms} ms 뒤 두 G1의 자세. 왼쪽이 A, 오른쪽이 B입니다.`,
    `押し始めから${ms} ms後のG1。左がA、右がBです。`);
  line("first","A　2.400 s");
  line("later","B　2.450 s");
  line("a","A　"+a);
  line("b","B　"+b);
  line("measure",t("Pelvis height","골반 높이","骨盤の高さ"));
  const after = t("Time since push onset","밀기 시작한 뒤 경과 시간","押し始めてからの時間");
  line("after",after);
  $("frames").setAttribute("aria-label",after);
  [...$("frames").children].forEach((button,i)=>button.setAttribute("aria-pressed",String(i===selected)));
  line("replay",t("Open in 3D","3D로 열기","3Dで見る")+" ↗",route("../robots/balance/",{ms}));
}

function render() {
  const chapters = contents[root.lang];
  const label = t("Research reports","연구 보고서","研究レポート");
  document.title = label+" · Mossland Physical Simulation Lab";
  line("issue",label+"　/　01");
  document.querySelector("time").dateTime=date;
  document.querySelector("time").textContent=date.replaceAll("-",".");
  line("title",chapters[0][1]);
  line("question",t(
    "Two identical pushes, 50 ms apart in the walking cycle. Why did only one G1 fall? Follow the forces from foot contact to the first loss of balance.",
    "보행 중인 G1에 같은 힘을 가했습니다. 밀기 시작한 시점은 50 ms 차이인데, 왜 한쪽만 넘어졌을까요? 발에 실린 힘부터 균형을 잃는 순간까지 따라가 봅니다.",
    "歩行中のG1を同じ力で押しました。タイミングが50 msずれただけで、なぜ片方だけが転んだのでしょう。足にかかる力から、バランスを崩す瞬間までを追います。"));
  line("read",t("Read the report","보고서 읽기","レポートを読む")+" →",route(base));
  line("pdf","PDF ↓",assets+releaseName+"-"+root.lang+".pdf");
  $("pdf").setAttribute("aria-label",t("Download PDF in English","한국어 PDF 다운로드","日本語版PDFをダウンロード"));
  line("tools",t("13 pages · Offline edition and notebooks","13쪽 · 오프라인 보고서와 실습 노트북","全13ページ・オフライン版と実習ノートブック")+" ↓");
  compare();
  line("jump",t("Try a comparison","직접 비교해 보기","条件を変えて比べる"));
  updateList();
  const picks=[
    [3,"insert-2000",t("Move the plug by 0.1 mm","플러그를 0.1 mm 옮기면","プラグを0.1 mmずらすと"),{}],
    [8,"go2-pair",t("Change the landing angle","착지 각도를 바꾸면","着地角度を変えると"),{height:48,roll:31}],
    [11,"ankle-510",t("Leave out one load","하중 하나를 제외하면","荷重を一つ除くと"),{omit:45}]
  ];
  $("picks").replaceChildren(...picks.map(([n,pic,question,params])=>{
    const a=link(page(n,params)), img=element("img"), caption=element("div");
    img.alt="";img.src=new URL("assets/"+pic+".webp",base);
    caption.append(element("small",number(n)+"　/　"+chapters[n-1][0]),element("strong",question+" →"));
    if (n===8) {
      // The wide side-by-side still needs two focal points on narrow cards.
      const pair=element("div");
      pair.className="pair";
      pair.append(img,img.cloneNode());
      a.append(pair,caption);
    } else a.append(img,caption);
    return a;
  }));
  $("chapters").replaceChildren(...chapters.map(([,headline],i)=>{
    const li = element("li"),a=link(page(i+1));
    a.append(element("span",number(i+1)),element("span",headline));
    li.append(a);
    return li;
  }));
  line("get",t("Downloads","자료 내려받기","ダウンロード"));
  line("scope",t(
    "Recompute six comparisons from saved simulation records. The ZIP includes Python scripts, data and notebooks in all three languages. No hardware measurements are included.",
    "실습 ZIP에는 데이터와 파이썬 코드, 세 언어로 된 주피터 노트북이 들어 있습니다. 저장된 시뮬레이션 기록으로 여섯 가지 비교 결과를 다시 계산해 보세요. 실물 로봇 측정값은 포함하지 않았습니다.",
    "実習用ZIPにはデータ、Pythonコード、3言語のJupyterノートブックを収録しました。保存済みのシミュレーション記録から、6つの比較結果を再計算できます。実機の測定値は含んでいません。"));
  line("release",t("View release","릴리스 보기","リリースを見る")+" ↗",repository+"/releases/tag/"+tag);
  const files = [
    ["PDF",t("Printable report","인쇄용 보고서","印刷用レポート"),
      [["English",releaseName+"-en.pdf","en"],["한국어",releaseName+"-ko.pdf","ko"],["日本語",releaseName+"-ja.pdf","ja"]]],
    ["HTML",t("Interactive offline edition","오프라인에서 읽고 조작하기","オフラインで操作できるレポート"),[[t("Save HTML","HTML 저장","HTMLを保存"),releaseName+".html"]]],
    ["ZIP",t("Jupyter exercises and data","주피터 실습과 데이터","Jupyter実習とデータ"),[[t("Save ZIP","ZIP 저장","ZIPを保存"),kit]]],
    ["SHA-256",t("Check file integrity","파일 무결성 확인","ファイルの整合性を確認"),[["SHA256SUMS","SHA256SUMS"]]],
  ];
  $("files").replaceChildren(...files.map(([ext,title,items])=>{
    const row = element("div"),group=element("div");
    for (const [name,path,lang] of items) {
      const a=link(assets+path,name+" ↓");
      if (lang) a.lang=lang;
      group.append(a);
    }
    row.append(element("small",ext),element("span",title),group);
    return row;
  }));
  line("cite",t("Cite this report","인용 정보","引用情報"));
  line("bib","BibTeX ↓",assets+releaseName+".bib");
  line("reference",`Mossland Physical Simulation Lab (2026). ${contents.en[0][1]}. Research report 01. ${site}reports/${edition}/`);
  line("sources",t("Report source","보고서 소스","レポートのソース")+" ↗",repository+"/tree/"+tag+"/reports/"+edition);
  line("revision",t("Experiment revision","실험 기준 커밋","実験時のコミット")+" "+commit.slice(0,7)+" ↗",repository+"/tree/"+commit);
}
function updateList() {
  line("all",$("chapters").hidden?t("All 13 pages","전체 목차 13쪽","全13ページの目次")+" ＋":t("Hide contents","목차 접기","目次を閉じる")+" −");
  $("all").setAttribute("aria-expanded",String(!$("chapters").hidden));
}
$("all").addEventListener("click",e=>{
  e.preventDefault();
  $("chapters").hidden=!$("chapters").hidden;
  updateList();
});
window.addEventListener("moss:display",render);
render();
