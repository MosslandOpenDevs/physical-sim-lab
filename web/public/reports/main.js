import {publication as first} from "./publication.js";
import {publication as second} from "./publication2.js";

const current=new URL(location.href).searchParams.get("issue")!=="1";
const publication=current?second:first;
const issue=current?"02":"01";
document.documentElement.dataset.issue=issue;

const frames=current?second.moments:first.frames;
const {contents, repository, site, tag, edition, releaseName, kit, commit, date} = publication;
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
  const button = element("button",current?"":ms+" ms");
  button.type="button";
  button.addEventListener("click",()=>{selected=i;compare()});
  $("frames").append(button);
}

function plotSignal(us,n){
  const x=stamp=>15+(stamp-3000000)*.00057, y=value=>64-value*.21;
  const pixel=value=>value.toFixed(2);
  const path=second.envelope.map(([lo,hi],i)=>{
    const mid=x(3002000+4000*i);
    return pixel(mid)+" "+pixel(y(lo))+"L"+pixel(mid)+" "+pixel(y(hi));
  }).join("L");
  const marker=pixel(x(us));
  // These paths contain only the committed finite numeric samples.
  $("signal").hidden=false;
  $("signal").innerHTML='<svg viewBox="0 0 600 83" aria-hidden="true">'+
    '<path d="M15 64H585" fill="none" stroke="var(--line)"/>'+
    '<path d="M'+path+'" fill="none" stroke="var(--shaded)" stroke-width="2"/>'+
    '<path d="M'+marker+' 6V64" stroke="var(--reference)" stroke-width="1.6" stroke-dasharray="2 3"/>'+
    '<circle cx="'+marker+'" cy="'+pixel(y(n))+'" r="4" fill="var(--reference)" stroke="var(--panel)"/>'+
    '<g fill="var(--muted)" font-size="13"><text x="15" y="80">3 s</text><text text-anchor="middle" x="300" y="80">3.5 s</text><text text-anchor="end" x="585" y="80">4 s</text></g></svg>';
}
function contact(){
  const [us,n]=frames[selected];
  const label=t("Wall load","벽면 하중","壁面荷重");
  const segment=t("2 ms log peak","2 ms 간격 피크","2 ms 記録のピーク");
  const options=[segment,t("Before the rise","급등 직전","急上昇の直前"),t("250 µs later","250 µs 뒤","250 µs 後")];
  const u=new URL("assets/"+["control","before","peak"][selected]+".webp",base);
  $("preview").src=u;
  $("preview").alt=t("The strongest contact on a square opening","정사각형 소켓에서 하중이 가장 큰 접촉점","正方形の開口部で荷重が最大の接触点");
  const stamp=(us/1e6).toFixed(5)+" s";
  line("first","FR3　/　B");
  line("later","x = −3.2 mm");
  line("a",stamp);
  line("b",n.toFixed(3)+" N");
  line("measure",label);
  plotSignal(us,n);
  line("after",t("The final second","마지막 1초","最後の1秒"));
  $("frames").setAttribute("aria-label",t("Compare three instants","세 시점 비교","3時点を比較"));
  [...$("frames").children].forEach((button,i)=>{
    button.textContent=options[i];button.setAttribute("aria-pressed",String(i===selected));
  });
  const scene=route("../lab/shapes/",{family:"square",x:-3.2,c:.4,seed:17,a:"straight-joints",b:"straight-both",
    ms:Math.floor(us/2000)*2,frame:us,us,phase:selected===2?250:0,magnify:2.5});
  line("replay",t("Open in 3D","3D로 열기","3Dで見る")+" ↗",scene+"#replay");
}

function compare() {
  if(current)return contact();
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
  $("fourth").href=route("04/");
  $("fourth").querySelector("span").textContent=t("Still upright. Did it get through?","넘어지지 않으면 통과일까?","転ばなければ通過なのか");
  $("third").href=route("03/");
  $("third").querySelector("span").textContent=t("What changes the verdict?","무엇이 판정을 바꿀까?","何が判定を変えるのか");
  const chapters = contents[root.lang];
  const label = t("Research reports","연구 보고서","研究レポート");
  document.title = label+" · Mossland Physical Simulation Lab";
  line("issue",label+"　/　"+issue);
  for(const [book,id,n] of [[second,"second",2],[first,"firstIssue",1]]){
    const tab=$(id);
    tab.querySelector("span").textContent=book.contents[root.lang][0][1];
    tab.href=route("./",{issue:n});
    if(book===publication)tab.setAttribute("aria-current","page");
  }
  document.querySelector("time").dateTime=date;
  document.querySelector("time").textContent=date.replaceAll("-",".");
  line("title",chapters[0][1]);
  line("question",current?t(
    "The plug barely moves, yet the wall load rises by 116.921 N in 250 µs. Compare three instants, then change the recording interval to see which peak survives.",
    "플러그는 거의 움직이지 않았는데 벽면 하중은 250 µs 만에 116.921 N 늘었습니다. 세 순간을 비교하고 기록 간격을 바꿔 어느 피크가 남는지 살펴보세요.",
    "プラグはほとんど動いていないのに、壁面荷重は250 µs で116.921 N 増えました。三つの瞬間を比べ、記録間隔を変えるとどのピークが残るか確かめてください。"):t(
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
  const picks=current?[
    [3,"flag-a",t("Find two exceptions in 780 poses","780개 자세에서 예외 두 개 찾기","780姿勢から二つの例外を探す"),{deadline:686}],
    [5,"fall",t("Rewind the last 182 ms","넘어지기 182 ms 전으로","転倒の182 ms 前に戻る"),{}],
    [8,"edge-a",t("Reverse a 1.6 mm offset","1.6 mm 오차의 방향을 바꾸면","1.6 mmのずれを反対向きにする"),{flip:-1.6}]
  ]:[
    [3,"insert-2000",t("Move the plug by 0.1 mm","플러그를 0.1 mm 옮기면","プラグを0.1 mmずらすと"),{}],
    [8,"go2-pair",t("Change the landing angle","착지 각도를 바꾸면","着地角度を変えると"),{height:48,roll:31}],
    [11,"ankle-510",t("Leave out one load","하중 하나를 제외하면","荷重を一つ除くと"),{omit:45}]
  ];
  $("picks").replaceChildren(...picks.map(([n,pic,question,params])=>{
    const a=link(page(n,params)), img=element("img"), caption=element("div");
    img.alt="";img.src=new URL("assets/"+pic+".webp",base);
    caption.append(element("small",number(n)+"　/　"+chapters[n-1][0]),element("strong",question+" →"));
    if (!current&&n===8) {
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
  const other=current?first:second;
  line("evidence",t("Research & reproducibility","연구와 재현성","研究と再現性")+" →",route("../research/"));
  line("also",(current?"01":"02")+"　/　"+other.contents[root.lang][0][1]+" →",route(other.edition+"/"));
  line("extra",current?t("Go2 · Teach the 45-minute landing lab","Go2 · 45분 착지 실습 수업 열기","Go2 · 45分の着地実習を開く")+" →":
    t("Go2 · Compare two controllers at 1,742 ms","Go2 · 1,742 ms에서 두 제어기 비교","Go2 · 1,742 msの制御器を比較")+" →",
    route(current?"../classroom/":"../robots/landing-grid/"));
  line("get",t("Downloads","자료 내려받기","ダウンロード"));
  line("scope",current?t(
    "Verify 19 input files and recalculate the charts with Python. The separate Go2 kit runs a 45-minute class offline. All results come from simulation.",
    "원본 파일 19개를 확인하고 Python으로 차트를 다시 계산해 보세요. 별도의 Go2 수업 자료를 받으면 인터넷 없이도 45분 실습을 진행할 수 있습니다. 모든 측정값은 시뮬레이션에서 얻었습니다.",
    "19件の元ファイルを検証し、Pythonで図表を再計算できます。別のGo2実習一式を使えば、オフラインで45分の授業を行えます。測定値はすべてシミュレーションで得たものです。"):t(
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
  if(current)files.splice(3,0,["ZIP",t("45-minute Go2 lab","45분 Go2 수업 자료","Go2の45分実習"),[[t("Save class kit","수업 자료 저장","実習一式を保存"),second.course]]]);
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
  line("reference",`Mossland Physical Simulation Lab (2026). ${contents.en[0][1]}. Research report ${issue}. ${site}reports/${edition}/`);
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
