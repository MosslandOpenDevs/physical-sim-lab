import {asset,hash} from "../g1/assets.js";
import {angles,category,compareReplay,durations,endpointGap,impulses,key,parse,phases,settings,support} from "./protocol.js";
import {bound,examples,fallMs,fixtures,forceN,initial,limits,msText,parseSelection,pick,query,signed,tick} from "./selection.js";
import {drawMap,drawRail} from "./map.js";
import {createChart,figure,plotSpec} from "./plot.js";
import {createRunner} from "./runner.js";
import {record,toCSV} from "./exports.js";
import {fillChecks,loadChecks} from "./checks.js";
import {createRoute} from "./route.js";

const $=id=>document.getElementById(id);
const t=s=>window.MossI18n.t(s);
const split=(...parts)=>parts.join(" · ");
const set=(node,s)=>{if(node.textContent!==s)node.textContent=s;};
const tag=(name,cls,s)=>{
  const item=document.createElement(name);
  item.className=cls;
  if(s!==undefined)item.textContent=s;
  return item;
};
const view=parseSelection(new URLSearchParams(location.search));
const outcomes={both:"Both upright",a:"Only A upright",b:"Only B upright",neither:"Both fell",invalid:"Unstable"};
let meta,records,checks,serial=0,playing=false,frame,epoch,loaded,runs,baseline,studio,attempt,trouble=false;
let rewind=true;
let savedPosition,toastTimer,modelFailed=false,graphicsFailed=false,matching;
const replay=createRunner(),stages=[],sensors=[],forceCharts=[];
const light=()=>document.documentElement.dataset.theme==="light";

function status(value,state="pending"){
  $("state").textContent=value;
  $("state").dataset.state=state;
}
function toast(s){
  clearTimeout(toastTimer);
  $("toast").textContent=t(s);
  $("toast").hidden=false;
  toastTimer=setTimeout(()=>{$("toast").hidden=true;},3600);
}
function download(filename,content,type){
  const blob=content instanceof Blob?content:new Blob([content],{type});
  const a=tag("a","");
  a.href=URL.createObjectURL(blob);a.download=filename;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function link(){
  const url=new URL(location.href);
  const params=query(view);
  params.set("lang",document.documentElement.lang);
  params.set("theme",document.documentElement.dataset.theme);
  url.search=params.toString();
  url.hash="";
  return String(url);
}
function remember(){
  const uri=new URL(link());
  uri.hash=location.hash;
  if(uri.href!==location.href)history.replaceState(null,"",uri.href);
}
$("link").onclick=async()=>{
  pause();
  try{await navigator.clipboard.writeText(link());toast("Link copied");}
  catch{window.prompt(t("Copy view link"),link());}
};
$("reload").onclick=()=>location.reload();
const options=(id,values,unit)=>{
  for(const n of values)$(id).add(new Option(n+unit,n));
};
options("direction",angles,"°");
options("impulse",impulses," N·s");
options("width",durations," ms");
for(const id of ["phaseA","phaseB","phase"])options(id,phases," ms");
for(let i=0;i<2;i++){
  const side=i?"B":"A";
  const card=$("trial").content.firstElementChild.cloneNode(true);
  card.querySelector(".tag").textContent=side;
  $("twins").append(card);
  const fields=["robot","when","verdict","foot","force","height","tilt","side"];
  const ui=Object.fromEntries(fields.map(k=>[k,card.querySelector("."+k)]));
  ui.clock=card.querySelector("time");
  ui.placeholder=tag("div","placeholder");
  ui.robot.append(ui.placeholder);
  ui.verdict.onclick=()=>{
    const delta=fallMs(runs[i].summary);
    if(delta!==null)move(delta,true);
  };
  stages.push(ui);
  const sensor=tag("article","sensor");
  const title=tag("h3","");
  const plot=tag("canvas","forcePlot");
  plot.setAttribute("role","img");
  plot.setAttribute("aria-label",side+" · Force estimate");
  const metrics=tag("dl","");
  sensor.append(title,plot,metrics);
  $("forces").append(sensor);
  sensors.push({title,metrics});
  forceCharts.push(createChart(plot,ms=>move(ms,true)));
}
const historyPlot=createChart($("history"),ms=>move(ms,true));
const pathPlot=createRoute(move);

function stats(list,rows){
  list.replaceChildren(...rows.map(([name,value])=>{
    const item=tag("div","");
    item.append(tag("dt","",t(name)),tag("dd","",value));
    return item;
  }));
}
function preFoot(row){
  return t(support(row.leftN,row.rightN));
}
function applySettings(){
  const timing=view.mode==="timing";
  const controls={direction:view.angle,impulse:view.j,mode:view.mode,width:view.width,phaseA:view.a,phaseB:view.b,
    phase:view.a,camera:view.camera,window:view.window,metric:view.metric,estimate:view.estimate,rate:view.rate};
  for(const [id,value] of Object.entries(controls))$(id).value=String(value);
  $("length").hidden=!timing;
  $("shared").hidden=timing;
  for(const id of ["ghost","geoms"])$(id).setAttribute("aria-pressed",String(view[id]));
  for(const [id,shape] of Object.entries(examples)){
    const example={...initial,...shape};
    const selected=fixtures(example).every((row,i)=>key(row)===key(fixtures(view)[i]))&&view.mode===example.mode;
    $(id).setAttribute("aria-pressed",String(selected));
  }
  const [lo,hi]=limits(view);
  $("scrub").min=lo;$("scrub").max=hi;
  $("scrub").value=view.ms;
  $("clock").textContent=msText(view.ms);
  $("scrub").setAttribute("aria-valuetext",msText(view.ms));
}
function showResults(rows){
  const cards=[];
  for(const [i,row] of rows.entries()){
    const ui=stages[i],side=i?"B":"A",timing=view.mode==="timing";
    const mode=timing?t("Phase"):t("Duration");
    set(ui.when,mode+" "+(timing?row.phaseMs:row.durationMs)+" ms");
    set(ui.foot,split(t("Before push"),preFoot(row),Math.round(Math.max(row.leftN,row.rightN))+" N"));
    ui.foot.title=t("Support just before the push");
    set(ui.force,forceN(row)+" N");
    const fell=fallMs(row);
    ui.verdict.dataset.fall=String(fell!==null);
    set(ui.verdict,fell===null?t("No fall"):t("Fall")+" "+msText(fell));
    ui.verdict.disabled=!runs||fell===null;
    ui.verdict.title=t(fell===null?"Above the threshold for 8 s":"Jump to the first fall");
    const card=tag("article","");
    const title=tag("h3","",split(side,preFoot(row),forceN(row)+" N × "+row.durationMs+" ms"));
    const list=tag("dl","");
    stats(list,[
      ["Speed RMSE",row.rmse.toFixed(3)+" m/s"],
      ["Speed return",row.speedReturn===null?"—":row.speedReturn.toFixed(3)+" s"],
      ["Final sideways drift",signed(row.drift,2)+" m"],
      ["Gap to no-push finish",endpointGap(row,baseline?.summary??meta.baseline).toFixed(2)+" m"],
    ]);
    card.append(title,list);cards.push(card);
    const sensor=sensors[i];
    set(sensor.title,split(side,forceN(row)+" N × "+row.durationMs+" ms"));
    const err=view.estimate==="estimate"?"err":view.estimate+"Err";
    const quiet=view.estimate==="estimate"?"quietRms":view.estimate+"QuietRms";
    stats(sensor.metrics,[["Impulse error",row[err].toFixed(3)+" N·s"],["Quiet RMS",row[quiet].toFixed(2)+" N"]]);
  }
  $("summary").replaceChildren(...cards);
}
function showRecords(){
  const rows=pick(view,records);
  $("brief").textContent=split("1.00 m/s",view.angle+"°",view.j+" N·s",view.mode==="timing"?
    forceN(rows[0])+" N × "+view.width+" ms":forceN(rows[0])+" N ↔ "+forceN(rows[1])+" N",t(outcomes[category(...rows)]));
  drawMap(view,records,choose);
  drawRail(view,records,choose);
  showResults(runs?runs.map(run=>run.summary):rows);
  if(checks)fillChecks(checks,rows,records);
}
function traces(){
  if(!runs)return;
  historyPlot.set(plotSpec(runs,view));
  pathPlot.set(runs,baseline,view);
  for(let i=0;i<2;i++)forceCharts[i].set(plotSpec(runs,view,i));
}
function showTime(){
  if(!runs)return;
  const elapsed=view.ms;
  $("scrub").value=elapsed;
  set($("clock"),msText(elapsed));
  $("scrub").setAttribute("aria-valuetext",msText(elapsed));
  historyPlot.show(elapsed);
  pathPlot.show(elapsed);
  set($("force-clock"),elapsed<-100||elapsed>300?"":msText(elapsed));
  for(let i=0;i<2;i++){
    const ui=stages[i],run=runs[i],j=tick(run,elapsed),s=run.series;
    set(ui.clock,(j*settings.step).toFixed(3)+" s");
    set(ui.height,s.pelvisZ[j].toFixed(3)+" m");
    set(ui.tilt,s.tiltDeg[j].toFixed(1)+"°");
    set(ui.side,signed(s.pelvisY[j]-s.pelvisY[0],2)+" m");
    ui.force.hidden=!(elapsed>=0&&elapsed<run.summary.durationMs);
    forceCharts[i].show(elapsed);
    if(studio&&!graphicsFailed)studio.panels[i].draw(run,baseline,j,view);
  }
}
function enable(active){
  for(const id of ["play","scrub","start","csv","json","focus"])$(id).disabled=!active;
  for(const id of ["camera","home","figure"])$(id).disabled=!active||!studio||graphicsFailed;
  for(const id of ["ghost","geoms"])$(id).disabled=!active||!studio?.surface||graphicsFailed;
}
function labelState(){
  $("reload").hidden=!(graphicsFailed||modelFailed||trouble);
  if(modelFailed)status("Recorded outcomes only. Could not run the model.","issue");
  else if(graphicsFailed)status("3D unavailable. Measured traces are ready.","issue");
  else if(!matching)status("Replay differs from the saved sweep. The map shows the saved results.","issue");
  else if(!studio.surface)status("Shell unavailable. Showing model geometry.","issue");
  else status("Replay matches the sweep","match");
  for(const item of stages){
    item.robot.classList.remove("preview");
    item.placeholder.hidden=!!studio&&!graphicsFailed;
    item.placeholder.textContent=graphicsFailed?"3D unavailable":modelFailed?"Recorded results below":"";
  }
}
function orient(){
  if(!studio)return;
  for(const panel of studio.panels)panel.orient(view.orbit??studio.views[view.camera]);
}
function onLoss(){
  graphicsFailed=true;
  pause();enable(!!runs);labelState();
}
async function graphics(geometry){
  if(!attempt)attempt=import("./studio.js").then(async module=>{
    const device=await module.studios(stages.map(item=>item.robot),geometry,position=>{
      view.orbit=position;
      clearTimeout(savedPosition);
      savedPosition=setTimeout(remember,200);
    },onLoss);
    studio={...device,views:module.views};
    for(const panel of studio.panels)panel.theme(light());
  }).catch(()=>{graphicsFailed=true;});
  await attempt;
}
function clear(){
  enable(false);
  $("twins").classList.add("pending");
  historyPlot.clear();
  pathPlot.clear();
  for(const chart of forceCharts)chart.clear();
  set($("force-clock"),"");
  const preview=["a","b","ms","mode","angle","j","width","camera","ghost","geoms","orbit"].every(k=>initial[k]===view[k]);
  for(const item of stages){
    for(const name of ["side","height","tilt"])set(item[name],"—");
    item.placeholder.hidden=false;
    item.robot.classList.toggle("preview",preview);
    item.placeholder.textContent=preview?"Saved frame · Loading 3D…":"Running the walking model…";
    item.force.hidden=true;
  }
}
function currentExample(changes){return Object.hasOwn(changes,"metric")&&Object.hasOwn(changes,"ms");}
async function choose(changes,focus,keyboard=false){
  if(!records)return;
  pause(false);
  Object.assign(view,changes);
  rewind=(currentExample(changes)||serial===0&&!new URLSearchParams(location.search).has("ms"));
  set($("play"),rewind?"Replay push":"Play");
  view.ms=bound(view);
  const current=++serial;
  const requested=fixtures(view);
  const compare=runs&&loaded&&requested.every((row,i)=>key(row)===key(loaded[i]));
  if(!compare){loaded=null;runs=null;baseline=null;modelFailed=false;clear();}
  applySettings();
  showRecords();
  if(focus&&keyboard)document.querySelector("#"+focus+' [aria-pressed="true"]')?.focus({preventScroll:true});
  if(current!==1)remember();
  if(!compare){
    status("Map ready · Calculating both walks…");
    let result;
    try{result=await replay(...requested);}
    catch{
      if(serial!==current)return;
      modelFailed=true;loaded=null;labelState();return;
    }
    if(serial!==current||!result)return;
    await graphics(result.geometry);
    if(serial!==current)return;
    loaded=requested;
    runs=[result.a,result.b];
    baseline=result.reference;
    const inspected=pick(view,records);
    matching=runs.every(({summary},i)=>compareReplay(summary,inspected[i]))&&
      compareReplay(baseline.summary,meta.baseline);
    showResults(runs.map(r=>r.summary));
  }
  orient();
  $("twins").classList.remove("pending");
  enable(true);traces();showTime();labelState();
}

function pause(save=true){
  if(!playing)return;
  cancelAnimationFrame(frame);
  playing=false;set($("play"),"Play");
  if(save)remember();
}
function move(ms,save=false){
  pause(false);
  rewind=false;set($("play"),"Play");
  const [lo,hi]=limits(view);
  if(ms<lo||ms>hi){
    view.window="all";applySettings();traces();
  }
  view.ms=bound(view,ms);
  showTime();
  if(save){
    clearTimeout(savedPosition);
    savedPosition=setTimeout(remember,160);
  }
}
function play(){
  if(!runs)return;
  if(playing){pause();return;}
  const [lo,hi]=limits(view);
  if(rewind||view.ms>=hi)view.ms=lo;
  rewind=false;
  const start=view.ms;
  epoch=performance.now();
  playing=true;set($("play"),"Pause");
  function animate(time){
    if(!playing)return;
    view.ms=bound(view,start+(time-epoch)*view.rate);
    showTime();
    if(view.ms===hi)pause();
    else frame=requestAnimationFrame(animate);
  }
  frame=requestAnimationFrame(animate);
}
$("play").onclick=play;
$("scrub").oninput=e=>move(Number(e.target.value),true);
$("start").onclick=()=>move(0,true);
$("focus").onclick=()=>{
  pause(false);
  rewind=false;set($("play"),"Play");
  view.window="push";view.rate=.1;view.ms=40;
  applySettings();traces();showTime();remember();
  $("compare").scrollIntoView({block:"start"});
};
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
const controls={direction:"angle",impulse:"j",width:"width",phaseA:"a",phaseB:"b",phase:"a",mode:"mode"};
for(const [id,field] of Object.entries(controls))$(id).onchange=e=>choose({[field]:id==="mode"?e.target.value:Number(e.target.value)});
for(const [id,example] of Object.entries(examples))$(id).onclick=()=>choose({...initial,...example});
for(const id of ["camera","window","metric","rate","estimate"])$(id).onchange=e=>{
  pause(false);
  view[id]=id==="rate"?Number(e.target.value):e.target.value;
  if(id==="camera"){view.orbit=null;orient();}
  if(id==="estimate"&&records)showResults(runs?runs.map(r=>r.summary):pick(view,records));
  if(id==="window"){view.ms=bound(view,view.window==="push"?0:view.ms);rewind=false;set($("play"),"Play");}
  applySettings();traces();showTime();remember();
};
for(const id of ["ghost","geoms","home"])$(id).onclick=()=>{
  if(id==="home"){view.orbit=null;view.camera="oblique";orient();}
  else view[id]=!view[id];
  applySettings();showTime();remember();
};
$("csv").onclick=()=>download("g1-traces.csv",toCSV(record(runs,view,meta.sha256)),"text/csv");
$("json").onclick=()=>{pause();download("g1-pair.json",JSON.stringify(record(runs,view,meta.sha256)),"application/json");};
$("figure").onclick=async()=>{
  pause();
  try{
    const label=$("metric").selectedOptions[0].text;
    const png=await figure(studio.panels,runs,view,label,link());
    download("g1-figure.png",png);
  }catch{toast("Could not save the figure");}
};
window.addEventListener("moss:display",()=>{
  if(!records)return;
  showRecords();
  if(studio)for(const panel of studio.panels)panel.theme(light());
  traces();showTime();
  if(runs)labelState();
});

async function start(){
  applySettings();
  clear();
  for(const id of [...Object.keys(controls),...Object.keys(examples)])$(id).disabled=true;
  try{
    const [data,protocol]=await Promise.all([asset("../balance/sweep.csv"),asset("../balance/protocol.json")]);
    meta=JSON.parse(new TextDecoder().decode(protocol));
    const sha=await hash(data);
    if(sha&&sha!==meta.sha256||meta.settings.protocol!==settings.protocol)throw new Error("Unmatched records");
    records=parse(new TextDecoder().decode(data));
  }catch{
    status("Could not verify the saved trials.","issue");$("reload").hidden=false;
    for(const item of stages){
      item.robot.classList.remove("preview");
      item.placeholder.textContent="Trial records unavailable";
    }
    return;
  }
  for(const id of [...Object.keys(controls),...Object.keys(examples)])$(id).disabled=false;
  choose({});
  try{
    checks=await loadChecks(meta,records);
    fillChecks(checks,pick(view,records),records);
  }catch{
    trouble=true;$("reload").hidden=false;
    $("resolution-note").textContent="Native comparison unavailable";
  }
}
start();
