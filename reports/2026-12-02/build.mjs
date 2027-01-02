// Node + standard-library Python only. Chromium and Jupyter are needed
// separately for the publication checks, never for a static site build.
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from "node:fs";
import {resolve,dirname,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {analysis} from "./analysis.mjs";
import {drawings} from "./drawing.mjs";
import {chapters} from "./chapters.mjs";
import {reader} from "./reader.mjs";
import {companion} from "./companion.mjs";

const here=dirname(fileURLToPath(import.meta.url));
const read=path=>readFileSync(join(here,path),"utf8");
export const edition=JSON.parse(read("edition.json"));
export const labels=JSON.parse(read("copy.json"));
const {site,repository,tag,releaseName}=edition;
const qr=JSON.parse(read("qr.json"));
const boot=read("../../web/public/ui/boot.js");
const favicon="data:image/svg+xml;base64,"+Buffer.from(read("../../web/public/explore/mark.svg")).toString("base64");
const css=read("paper.css");
const live=site+"reports/"+edition.edition+"/";
const pub=repository+"/releases/download/"+tag+"/";
const locale=["en","ko","ja"];
const toJSON=o=>JSON.stringify(o).replaceAll("<","\\u003c");
let measured;
export function records(){
  if(!measured)measured=JSON.parse(execFileSync("python3",[join(here,"snapshot.py"),"--reader"],
    {maxBuffer:8*1024*1024,encoding:"utf8"}));
  return measured;
}
export function pictures(){
  const art={};
  const from=dir=>readdirSync(join(here,dir)).filter(v=>v.endsWith(".webp")).sort().map(v=>[v.slice(0,-5),join(here,dir,v)]);
  for(const [name,file] of [...from("art"),...from("../../web/public/classroom").filter(([id])=>/^pair-(en|ja|ko)$/.test(id))]){
    const bytes=readFileSync(file);
    assert.equal(bytes.toString("ascii",8,16),"WEBPVP8 ",name);
    assert.equal(bytes.toString("hex",23,26),"9d012a",name);
    art[name]={bytes,w:bytes.readUInt16LE(26)&0x3fff,h:bytes.readUInt16LE(28)&0x3fff};
  }
  return art;
}
const icon=(content)=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+content+'</svg>';
const prev=icon('<path d="M15 5l-7 7 7 7"/>');
const next=icon('<path d="M9 5l7 7-7 7"/>');
const copy=icon('<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>');
const reset=icon('<path d="M4 9a8 8 0 1 1 0 6M4 3v6h6"/>');
const sun=icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>');
const moon=icon('<path d="M10.5 3a9 9 0 0 0 10.4 11A9.1 9.1 0 1 1 10.5 3Z"/>');
export function menu(){
  const contents=Object.fromEntries(locale.map((k,i)=>[k,Array.from({length:edition.pages},(_,j)=>[
    labels["a"+(j+1)][i],labels[j?"title"+(j+1):"title"][i]
  ])]));
  const d=records(),lab=analysis(d);
  const frames=lab.signal(lab.defaults).map(({us,n,phase})=>({us,n,phase}));
  const {us:first,n:force}=frames[0],{us:last,n:peak}=frames[1];
  assert.equal(last-first,758250);
  const moments=[[first,force],[last-250,d.trace[last/250-1]],[last,peak]];
  const envelope=[];
  // Preserve both extremes in each 4 ms bin of the final second.
  for(let j=12000;j<16000;j+=16){
    const range=d.trace.slice(j,j+16);
    envelope.push([Math.min(...range),Math.max(...range)]);
  }
  return {...edition,contents,frames,moments,envelope};
}
export function buildReader(offline=false,images=pictures()){
  for(const [k,values] of Object.entries(labels)){
    assert.equal(values.length,locale.length,k);
    assert.ok(values.every(v=>v&&v.trim()===v&&!/[<>]/.test(v)),k);
  }
  const art=Object.fromEntries(Object.entries(images).map(([k,{bytes,w,h}])=>[
    k,{w,h,url:offline?"data:image/webp;base64,"+bytes.toString("base64"):"assets/"+k+".webp"}
  ]));
  const bundle={d:records(),edition,qr,labels,art,offline};
  const back=offline?site+"reports/":"../";
  const script="("+reader.toString()+")("+[analysis,drawings,chapters].map(fn=>fn.toString()).join(",\n")+");";
  const html=`<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Between samples · 02 · Mossland Physical Simulation Lab</title>
<meta name="description" content="Replay the instant that changed a landing, test the wrist signal on a new socket and recover a contact peak missed by a 2 ms recording clock.">
<meta property="og:title" content="Between samples · Mossland Physical Simulation Lab">
<meta property="og:image" content="`+live+`assets/peak.webp">
<link rel="canonical" href="`+live+`">`+(offline?"":`
<meta property="og:type" content="article">
<meta property="og:site_name" content="Physical Simulation Lab">
<meta property="og:description" content="Replay the instant that changed a landing, test the wrist signal on a new socket and recover a contact peak missed by a 2 ms recording clock.">
<meta property="og:url" content="`+live+`">
<meta name="twitter:card" content="summary_large_image">`)+`
`+locale.map(lang=>'<link rel="alternate" hreflang="'+lang+'" href="'+live+'?lang='+lang+'">').join("\n")+`
<link rel="icon" type="image/svg+xml" href="`+favicon+`">
<script>`+boot+`</script>
<style>`+css+`</style>
</head>
<body>
<a class="skip" id="skip" href="#p1">Skip to the report</a>
<header id="bar">
  <div class="top">
    <a id="reportHome" href="`+back+`">`+prev+`<img width="30" height="30" alt="" src="`+favicon+`"><span id="back">All reports</span></a>
    <span class="crumb">Mossland <i>/</i> Physical Simulation Lab <i>/</i> 02</span>
    <div class="actions">
      <button id="share" type="button">`+copy+`<span id="shareText"></span></button>
      <a id="pdf">PDF</a>
      <select id="lab-language" aria-label="Language"><option value="en" lang="en">English</option><option value="ko" lang="ko">한국어</option><option value="ja" lang="ja">日本語</option></select>
      <button id="lab-theme" type="button">`+sun+moon+`</button>
    </div>
  </div>
  <nav id="tape">
    <button id="previous" type="button">`+prev+`</button>
    <select id="steps"></select><span id="number"></span>
    <button id="following" type="button">`+next+`</button>
    <button id="reset" type="button">`+reset+`</button>
  </nav>
  <div class="stripe"><div id="progress"></div></div>
  <div id="copyStatus"><span role="status" id="copyNote"></span><input id="fallback" readonly hidden></div>
</header>
<div class="layout">
  <nav id="nav">
    <h2 id="navTitle"></h2>
    <div id="index"></div>
    <div class="extras"><a id="files"></a><a id="lab"></a></div>
    <p id="edition-note"></p>
  </nav>
  <main id="reader" translate="no"></main>
</div>
<noscript><p>PDF · `+locale.map((lang,i)=>'<a href="'+pub+releaseName+'-'+lang+'.pdf">'+["English","한국어","日本語"][i]+'</a>').join(" / ")+`</p></noscript>
<script type="application/json" id="issue">`+toJSON(bundle)+`</script>
<script>`+script+`</script>
</body></html>
`;
  return {html,images};
}
export function build(root,releaseFolder){
  const hub=join(root,"reports"),folder=join(hub,edition.edition);
  const {html,images}=buildReader();
  mkdirSync(join(folder,"assets"),{recursive:true});
  for(const [k,{bytes}] of Object.entries(images))writeFileSync(join(folder,"assets",k+".webp"),bytes);
  writeFileSync(join(folder,"index.html"),html);
  mkdirSync(join(folder,"checks"),{recursive:true});
  writeFileSync(join(folder,"checks/index.html"),companion());
  writeFileSync(join(hub,"publication2.js"),"export const publication = "+toJSON(menu())+";\n");
  if(releaseFolder){
    mkdirSync(releaseFolder,{recursive:true});
    writeFileSync(join(releaseFolder,releaseName+".html"),buildReader(true,images).html);
  }
  console.log("Research report",edition.edition,locale.join("/"),edition.pages,"chapters",Object.keys(images).length,"frames");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  assert.ok(process.argv[2],"Pass a build destination");
  build(process.argv[2],process.argv[3]);
}
