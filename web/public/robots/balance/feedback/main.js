import {asset} from "../../g1/assets.js";
import {createChart} from "../plot.js";
import {cameras} from "../selection.js";
import {decode,frames,selectedCSV} from "./motion.js";
import {distance,figure,modes,names,presets,range,specFor} from "./trace.js";

const t=s=>window.MossI18n.t(s);
const $=id=>document.getElementById(id);
const set=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
const params=new URLSearchParams(location.search);
const allowed=(name,values,fallback)=>values.find(v=>String(v)===params.get(name))??fallback;
const rawOrbit=params.get("orbit")??"";
const position=rawOrbit.split(",").map(Number),magnitude=Math.hypot(...position);
const view={
  window:allowed("window",Object.keys(range),"all"),camera:allowed("camera",cameras,"oblique"),
  sides:[allowed("a",modes,"torque"),allowed("b",modes,"target")],
  rate:allowed("rate",[.1,.25,.5,1],.5),ghost:params.get("ghost")==="1",
  metric:allowed("metric",["pelvisZ","tiltDeg","deltaM","commandRmseNm"],"deltaM"),
  orbit:position.length===3&&rawOrbit.length<=64&&magnitude>.54&&magnitude<8.01&&position[2]/magnitude>-.036?position:null,
  ms:0,
};
const clamp=value=>Math.max(range[view.window][0],Math.min(range[view.window][1],Math.round(value/2)*2));
view.ms=clamp(/^\d{1,5}$/.test(params.get("ms")??"")?Number(params.get("ms")):4398);
let metadata,runs,studio,comparison,spec,frame,playing,saveTimer,noticeTimer,failed=false;
let rewind=!params.has("ms");
const panels=[];
const chart=createChart($("history"),point=>seek(point));
const events=Array.from(document.querySelectorAll(".events button"));
for(let i=0;i<2;i++){
  const card=$("trial").content.firstElementChild.cloneNode(true);
  $("twins").append(card);
  const fields=["method","height","error","torque","runtime","placeholder","robot","badge"];
  const ui=Object.fromEntries(fields.map(name=>[name,card.querySelector("."+name)]));
  const letter=i?"B":"A";
  set(card.querySelector(".tag"),letter);
  ui.clock=card.querySelector("time");
  ui.method.setAttribute("aria-label",letter+" · Control input");
  ui.method.onchange=()=>{
    view.sides[i]=ui.method.value;
    refresh();
  };
  panels.push(ui);
}
const problem=text=>{$("state").dataset.state="issue";set($("state"),text);$("reload").hidden=false;};
const notice=text=>{
  $("toast").hidden=false;set($("toast"),text);
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>{$("toast").hidden=true;},2700);
};
function address(){
  const url=new URL(location.href);
  url.search="";url.hash="";
  const params=url.searchParams;
  for(const name of ["ms","window","rate","metric","camera"])params.set(name,String(view[name]));
  params.set("a",view.sides[0]);params.set("b",view.sides[1]);
  if(view.ghost)params.set("ghost","1");
  if(view.orbit)params.set("orbit",view.orbit.map(v=>v.toFixed(6)).join(","));
  params.set("lang",document.documentElement.lang);
  params.set("theme",document.documentElement.dataset.theme);
  return url;
}
function save(){
  clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>{
    const url=address();url.hash=location.hash;
    if(url.href!==location.href)history.replaceState(null,"",url.href);
  },170);
}
function download(blob,file){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download=file;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function table(){
  const result=document.createElement("table");
  const head=result.createTHead().insertRow();
  for(const item of ["Control input","Target angles","Motor torques","Largest position error","Fall"]){
    const th=document.createElement("th");
    th.textContent=t(item);head.append(th);
  }
  const body=result.createTBody();
  for(const mode of modes){
    const row=body.insertRow(),th=document.createElement("th");
    th.textContent=t(names[mode]);
    row.append(th);
    const {maxM,fallTime}=runs[mode].summary;
    row.insertCell().textContent=t(mode==="browser"?"Browser policy":mode==="torque"?"Unused":
      mode==="target"?"Saved angles":"NumPy policy");
    row.insertCell().textContent=t(mode==="torque"?"Saved commands":"Joint feedback");
    row.insertCell().textContent=distance(maxM);
    const cell=row.insertCell();
    cell.textContent=fallTime===null?t("No fall"):fallTime.toFixed(3)+" s";
    cell.dataset.fall=String(fallTime!==null);
  }
  // On phones group each replay's four readouts under its method name.
  // Read the same translated values so the two layouts always agree.
  const compact=document.createElement("div");
  compact.className="compact";
  for(const row of body.rows){
    const title=document.createElement("h3"),list=document.createElement("dl");
    title.textContent=row.cells[0].textContent;
    for(const cell of Array.from(row.cells).slice(1)){
      const term=document.createElement("dt"),value=document.createElement("dd");
      term.textContent=head.cells[cell.cellIndex].textContent;
      value.textContent=cell.textContent;
      if(cell.hasAttribute("data-fall"))value.dataset.fall=cell.dataset.fall;
      list.append(term,value);
    }
    compact.append(title,list);
  }
  $("report").replaceChildren(result,compact);
}
function controls(on){
  for(const id of ["link","window","play","scrub","metric","rate","csv",...Object.keys(presets)])$(id).disabled=!on;
  for(const id of ["figure","camera","ghost","home"])$(id).disabled=!on||!studio||failed;
  for(const item of panels)item.method.disabled=!on;
  for(const node of events)node.disabled=!on;
}
function label(){
  set($("play"),playing?"Pause":rewind?"Replay":"Play");
}
function draw(){
  if(!comparison)return;
  const j=view.ms/2;
  const stamp=(view.ms/1000).toFixed(3)+" s";
  set($("clock"),stamp);
  $("scrub").value=view.ms;
  $("scrub").setAttribute("aria-valuetext",stamp);
  chart.show(view.ms);
  for(let i=0;i<2;i++){
    const item=panels[i],run=comparison[i],s=run.series;
    set(item.clock,stamp);
    set(item.height,s.pelvisZ[j].toFixed(3)+" m");
    item.error.dataset.critical=String(s.deltaM[j]>.001);
    set(item.error,distance(s.deltaM[j]));
    const torque=s.commandRmseNm[j];
    set(item.torque,Number.isFinite(torque)?(torque<.001&&torque>0?"<0.001":torque.toFixed(3))+" N·m":"—");
    if(studio&&!failed)studio.panels[i].draw(run,runs.browser,j,view);
  }
  for(const button of events)button.setAttribute("aria-pressed",button.dataset.ms===String(view.ms));
}
function pause(){
  if(playing){
    cancelAnimationFrame(frame);playing=false;label();save();
  }
}
function seek(ms){
  pause();rewind=false;label();
  if(clamp(ms)!==ms){view.window="all";view.ms=ms;refresh();return;}
  view.ms=ms;draw();save();
}
function orient(){
  if(studio&&!failed)for(const item of studio.panels)item.orient(view.orbit??studio.views[view.camera]);
}
function refresh(write=true){
  if(!runs)return;
  pause();
  for(const key of ["window","rate","metric","camera"])$(key).value=String(view[key]);
  $("ghost").setAttribute("aria-pressed",String(view.ghost));
  for(const [name,sides] of Object.entries(presets))$(name).setAttribute("aria-pressed",sides.join()===view.sides.join());
  const [lo,hi]=range[view.window];
  $("scrub").min=lo;$("scrub").max=hi;
  view.ms=clamp(view.ms);
  comparison=view.sides.map((mode,i)=>{
    const item=panels[i],run=runs[mode];
    item.method.value=mode;
    run.poses??=frames(run.fields,metadata.geometry);
    set(item.runtime,mode==="browser"?"WASM":t("Native"));
    const fell=run.summary.fallTime!==null;
    item.badge.dataset.fall=String(fell);
    set(item.badge,fell?"Fall":"No fall");
    return run;
  });
  runs.browser.poses??=frames(runs.browser.fields,metadata.geometry);
  spec=specFor(comparison,view);
  chart.set(spec);
  set($("scale"),view.metric==="deltaM"?
    "The logarithmic plot shows errors down to 1 pm. Zero and smaller values share the bottom line. The dotted horizontal line marks 1 mm.":
    "Vertical markers flag the first 1 mm deviation and the first fall in the torque replay.");
  orient();draw();label();
  if(write)save();
}
$("play").onclick=()=>{
  if(playing){pause();return;}
  const [lo,hi]=range[view.window];
  const begin=rewind||view.ms===hi?lo:view.ms,epoch=performance.now();
  rewind=false;playing=true;label();
  function animate(now){
    if(!playing)return;
    view.ms=clamp(begin+Math.max(0,now-epoch)*view.rate);
    draw();
    if(view.ms===hi)pause();
    else frame=requestAnimationFrame(animate);
  }
  frame=requestAnimationFrame(animate);
};
$("scrub").oninput=e=>seek(Number(e.target.value));
for(const id of ["metric","window","rate","camera"])$(id).onchange=e=>{
  view[id]=id==="rate"?Number(e.target.value):e.target.value;
  if(id==="camera")view.orbit=null;
  if(id==="window"&&clamp(view.ms)!==view.ms){
    view.ms=range[view.window][0];rewind=false;
  }
  refresh();
};
$("home").onclick=()=>{view.orbit=null;view.camera="oblique";refresh();};
$("ghost").onclick=()=>{view.ghost=!view.ghost;refresh();};
for(const [id,pair] of Object.entries(presets))$(id).onclick=()=>{
  view.sides=[...pair];refresh();
};
for(const item of events)item.onclick=()=>seek(Number(item.dataset.ms));
$("link").onclick=async()=>{
  pause();
  try{await navigator.clipboard.writeText(address().href);notice("Link copied");}
  catch{window.prompt(t("Copy view link"),address().href);}
};
$("csv").onclick=()=>{
  const text=selectedCSV(metadata,runs,view.sides);
  download(new Blob([text],{type:"text/csv"}),"g1-recordings.csv");
};
$("figure").onclick=async()=>{
  pause();
  try{
    const png=await figure(studio,comparison,view,$("metric").selectedOptions[0].text,spec);
    download(png,"g1-feedback.png");
  }catch{notice("Could not save the figure");}
};
$("reload").onclick=()=>location.reload();
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
window.addEventListener("moss:display",()=>{
  if(!runs)return;
  if(studio&&!failed)for(const item of studio.panels)item.theme(document.documentElement.dataset.theme==="light");
  table();
  spec=specFor(comparison,view);
  chart.set(spec);draw();
});
function loss(){
  failed=true;
  for(const ui of panels) {ui.placeholder.hidden=false;set(ui.placeholder,"3D unavailable");}
  controls(true);problem("3D unavailable. Measured traces are ready.");
}
async function start(){
  controls(false);
  const graphics=import("../studio.js").catch(()=>null);
  try{
    const bytes=await asset("../balance/feedback/motion.json");
    metadata=JSON.parse(new TextDecoder().decode(bytes));
    runs=decode(metadata,await asset("../balance/feedback/motion.bin.gz",metadata.sha256));
  }catch{
    problem("Could not verify the saved trials.");
    for(const ui of panels)set(ui.placeholder,"Trial records unavailable");
    return;
  }
  table();refresh(false);
  try{
    const module=await graphics;
    const output=await module.studios(panels.map(n=>n.robot),metadata.geometry,position=>{
      view.orbit=position;save();
    },loss);
    studio={...output,views:{...module.views,oblique:[.91,2.93,.45]}};
    for(const item of studio.panels)item.theme(document.documentElement.dataset.theme==="light");
    for(const item of panels)item.placeholder.hidden=true;
    orient();draw();controls(true);
    set($("state"),"Recorded simulation · 2 ms");
    $("state").dataset.state="match";
  }catch{loss();}
}
start();
