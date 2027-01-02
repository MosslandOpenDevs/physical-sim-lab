// Render saved kernel outputs for learners without a notebook installation.
// No uploaded code, client-side Python runtime or network dependency.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
const edition=JSON.parse(read("edition.json"));
const words=JSON.parse(read("copy.json"));
const escape=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const locale=["en","ko","ja"],languages=["English","한국어","日本語"];
const release=edition.repository+"/releases/download/"+edition.tag+"/";
const text={
  heading:["Reproduce the figures","그래프 다시 계산하기","グラフを再計算する"],
  card:["Question","질문","問い"],
  open:["Open notebook","노트북 열기","ノートブックを開く"],
  save:["Get the code and 19 inputs","코드와 원본 파일 19개 받기","コードと元データ19件を入手"],
  review:["Read chapter","보고서에서 보기","レポートで読む"],
  lesson:["Choose an exercise","실습 선택","実習を選ぶ"],
  next:["Next","다음","次へ"],
  previous:["Previous","이전","前へ"],
  reveal:["Show output and explanation","실행 결과와 해설 보기","実行結果と解説を見る"],
  visible:["Saved output","저장된 실행 결과","保存された実行結果"],
  run:[
    "Predict the result, then reveal the saved Jupyter output. To try a new value, open the notebook in the extracted kit.",
    "먼저 결과를 예측하고 저장된 Jupyter 실행 결과를 열어 보세요. 값을 바꿔 실험하려면 검산 자료의 압축을 풀고 노트북을 실행하세요.",
    "結果を予想してから保存済みのJupyter出力を開きましょう。値を変えて試すには、検算用ファイルを展開してノートブックを実行します。"
  ],
  local:[
    "These are saved Jupyter outputs. To try a new value, open the matching notebook in this folder. See README.md for instructions.",
    "Jupyter에서 실행한 결과입니다. 값을 바꿔 보려면 이 폴더에 있는 한국어 노트북을 여세요. 실행 방법은 README.md에 있습니다.",
    "保存済みのJupyter出力です。値を変えて試すには、このフォルダー内の日本語版ノートブックを開きます。手順はREADME.mdにあります。"
  ],
  setup:["Setup","실행 준비","準備"],
  total:["10 exercises · 5 figures","실습 10개 · 그래프 5개","実習10問 · グラフ5点"],
};

function unpack(lang){
  const name="Between"+(lang==="en"?"":"."+lang)+".ipynb";
  const nb=JSON.parse(read("practice/"+name));
  assert.equal(nb.cells.length,33);
  let figures=0;
  const steps=[];
  for(let i=0;i<33;i+=3){
    const [intro,code,notes]=nb.cells.slice(i,i+3);
    assert.equal(code.execution_count,i/3+1);
    const [title,prompt,where]=intro.source.join("").split("\n\n");
    const page=Number(where.match(/#p(\d+)\)$/)[1]);
    assert.ok(page>=1&&page<=13);
    const result=code.outputs.map(output=>{
      if(output.output_type==="stream")return "<pre>"+escape(output.text.join("").trimEnd())+"</pre>";
      const drawing=output.data["image/svg+xml"].join("");
      const label=drawing.match(/<title>(.+?)<\/title>/)[1];
      figures++;
      return '<img alt="'+escape(label)+'" src="data:image/svg+xml;base64,'+Buffer.from(drawing).toString("base64")+'">';
    }).join("");
    steps.push({page,title:title.replace(/^#+ /,""),question:prompt,code:code.source.join(""),result,note:notes.source.join("")});
  }
  assert.equal(figures,5);
  return {steps,name};
}
function controls(){
  const $=id=>document.getElementById(id),root=document.documentElement;
  const {text,offline}=JSON.parse($("messages").textContent);
  const language=()=>["en","ko","ja"].indexOf(root.lang),str=k=>text[k][language()];
  let step=/^#e(?:[0-9]|10)$/.test(location.hash)?+location.hash.slice(2):0;
  const open=new Set([0]);
  function refresh(){
    const lang=root.lang,color=root.dataset.theme;
    $("lab-language").value=lang;
    $("lab-language").setAttribute("aria-label",str("lang"));
    $("lab-theme").textContent=str(color==="dark"?"light":"dark");
    $("steps").setAttribute("aria-label",str("lesson"));
    $("back").textContent="← "+str("title");
    const use=(link,page)=>{
      const params=new URLSearchParams({lang,theme:color});
      if(offline)params.set("kit",1);
      link.href=(offline?"report.html":"../")+"?"+params+"#p"+page;
    };
    use($("back"),1);
    $("heading").textContent=str("heading");
    document.title=str("heading")+" · "+str("title")+" · Mossland";
    $("total").textContent=str("total");
    $("run").textContent=str(offline?"local":"run");
    $("prev").textContent="← "+str("previous");$("prev").disabled=!step;
    $("next").textContent=str("next")+" →";$("next").disabled=step===10;
    const all=[...document.querySelectorAll('article[lang="'+lang+'"]')];
    $("steps").replaceChildren(...all.map((el,i)=>new Option(i?el.querySelector("h2").textContent:str("setup"),i)));
    $("steps").value=String(step);
    for(const el of document.querySelectorAll("article"))el.hidden=all[step]!==el;
    const item=all[step],show=item.querySelector("details");
    show.open=open.has(step);
    show.ontoggle=()=>{if(!item.hidden)show.open?open.add(step):open.delete(step)};
    use(item.querySelector("a"),item.dataset.page);
    $("get").textContent=offline?item.dataset.file:str("save")+" ↓";
    if(offline)$("get").href=item.dataset.file;
    document.querySelectorAll("#marks button").forEach((btn,i)=>{
      btn.textContent=i?String(i).padStart(2,"0"):"00";
      btn.title=i?all[i].querySelector("h2").textContent:str("setup");
      btn.setAttribute("aria-label",btn.textContent+" · "+btn.title);
      btn.setAttribute("aria-pressed",String(i===step));
    });
    if(location.protocol!=="file:"){
      const url=new URL(location.href);url.search=new URLSearchParams({lang,theme:color});url.hash="e"+step;
      try{history.replaceState(null,"",url);}catch{/* A local reader can disallow updates. */}
    }
  }
  function go(n){
    if(n<0||n>10)return;
    step=n;refresh();
    $("step-nav").scrollIntoView({block:"start"});
  }
  for(let j=0;j<=10;j++){
    const b=document.createElement("button");b.type="button";b.onclick=()=>go(j);
    $("marks").append(b);
  }
  $("prev").onclick=()=>go(step-1);$("next").onclick=()=>go(step+1);
  $("steps").onchange=e=>go(+e.target.value);
  const set=(k,v)=>{try{localStorage.setItem("moss."+k,v)}catch{/* private browsing */}};
  $("lab-language").onchange=e=>{root.lang=e.target.value;set("lang",root.lang);refresh();};
  $("lab-theme").onclick=()=>{root.dataset.theme=root.dataset.theme==="dark"?"light":"dark";set("theme",root.dataset.theme);refresh();};
  refresh();
}
// The downloaded kit opens from a folder, so only the hosted page names its address.
function sharing(){
  const live=edition.site+"reports/"+edition.edition+"/";
  return '<link rel="canonical" href="'+live+'checks/">'+
    '<meta property="og:type" content="article"><meta property="og:site_name" content="Physical Simulation Lab">'+
    '<meta property="og:title" content="Reproduce the figures · Between samples">'+
    '<meta property="og:description" content="Try ten exercises from the Go2, G1 and FR3 report. Compare your prediction with actual Jupyter results.">'+
    '<meta property="og:url" content="'+live+'checks/"><meta property="og:image" content="'+live+'assets/peak.webp">'+
    '<meta name="twitter:card" content="summary_large_image">';
}
export function companion(offline=false){
  const pages=locale.map((lang,i)=>{
    const {steps,name}=unpack(lang);
    return steps.map(({page,title,question,code,result,note},n)=>
      '<article lang="'+lang+'" data-file="'+name+'" data-page="'+page+'" hidden>'+
      '<div class="rule"><span>In ['+(n+1)+'] · Python</span><a href="'+(offline?'report.html':'../')+'?lang='+lang+'#p'+page+'">'+text.review[i]+' '+String(page).padStart(2,"0")+' ↗</a></div>'+
      '<h2>'+escape(title)+'</h2><p class="prompt">'+escape(question)+'</p>'+
      '<pre class="code"><code>'+escape(code)+'</code></pre>'+
      '<details><summary>'+text.reveal[i]+'</summary><div class="answer"><b>'+text.visible[i]+'</b>'+result+'<p>'+escape(note)+'</p></div></details></article>'
    ).join("\n");
  }).join("\n");
  const msg={text:{...text,...Object.fromEntries(["title","dark","light","lang"].map(k=>[k,words[k]]))},offline};
  return '<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Reproduce the figures · Between samples</title>'+
    '<meta name="description" content="Try ten exercises from the Go2, G1 and FR3 report. Compare your prediction with actual Jupyter results.">'+
    (offline?'':sharing())+
    '<script>'+read("../../web/public/ui/boot.js")+'</script><style>'+read("companion.css")+'</style></head>'+
    '<body><header><a id="back" href="'+(offline?'report.html':'../')+'">Between samples</a><select id="lab-language">'+
    locale.map((lang,i)=>'<option value="'+lang+'" lang="'+lang+'">'+languages[i]+'</option>').join("")+
    '</select><button id="lab-theme" type="button"></button></header><main translate="no">'+
    '<div class="intro"><div><strong>Mossland　/　02</strong><span id="total"></span></div><h1 id="heading"></h1>'+
    '<p id="run"></p><a href="'+(offline?"Between.ipynb":release+edition.kit)+'" id="get"></a></div>'+
    '<div id="step-nav"><select id="steps"></select><div id="marks"></div></div>'+
    pages+'<div class="move"><button id="prev" type="button"></button><button id="next" type="button"></button></div>'+
    '</main><noscript>Open a notebook from the verification kit.</noscript>'+
    '<script id="messages" type="application/json">'+JSON.stringify(msg).replaceAll("<","\\u003c")+'</script>'+
    '<script>('+controls.toString()+')();</script></body></html>\n';
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)process.stdout.write(companion(true));
