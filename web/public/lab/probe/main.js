import {initial,link,controls,renderTables} from "./controls.js";
import {parseResults,groupResults,keyOf,verify} from "./results.js";
import {createRunner} from "./runner.js";
import {aperture,graph,spanFor,reading,gapSpan,unit,precision} from "./charts.js";
import {download,traceCsv,runJson,saveFigure} from "./export.js";
import {timed,policies,mapSize,downloadName} from "./profile.js";

const el=name=>document.getElementById(name);
const state=initial(new URLSearchParams(location.search));
const {cards,sync}=controls(state,refresh);
const simulate=createRunner(timed);
const slices=new Map();
const phaseLabels={Dwell:"Dwell",Explore:"Probing",Approach:"Approach",Withdraw:"Withdrawing",
  Shift:"Correcting",Reinsert:"Inserting again"};
const outcomeLabels={Held:"Held",Shallow:"Too shallow",Late:"Late fit",Interference:"Wall overlap"};
const actions=["play","scrub","inspect","trigger","end","csv","json","figure"];
const peaks=Array.from(document.querySelectorAll(".peak"));
const stamp=frame=>(frame*.002).toFixed(3)+" s";
const sign=value=>(value>0?"+":"")+value.toFixed(2);
let generation=0,runs=[],animation=null,ready=false,stages=null,loadGraphics;
let startFrame=0,started=0;
const span=()=>spanFor(runs,state.inspect);
const analysis=timed?(await import("../transfer/analysis.js")).setup(state,refresh,seek):null;

async function loadStages(){
  try{
    const {makeStage}=await import("./stage.js");
    stages=cards.map(({get},i)=>makeStage(get(".viewport"),(mode,position)=>{
      state.camera=position;
      stages[1-i].setCamera(mode,position);
      if(ready)draw();
    }));
    setCamera();
  }catch{
    stages=null;
    for(const button of el("modes").querySelectorAll('[data-mode="cut"],[data-mode="arm"],#home'))button.disabled=true;
    if(state.view==="arm"||state.view==="cut")state.view="top";
    sync();
  }
}
function setCamera(){
  if(stages&&["cut","arm"].includes(state.view))for(const stage of stages)stage.setCamera(state.view,state.camera);
}
function changeView(view){
  if(state.view!==view)state.camera=null;
  state.view=view;
  setCamera();
  sync();
  draw();
}
function rowInfo(card,row){
  const badge=card.get(".badge");
  badge.textContent="Final · "+outcomeLabels[row.outcome];
  badge.dataset.held=row.held;
  card.get(".action b").textContent=row.shiftX===null?row.controller==="Straight"?"—":"No trigger":
    sign(row.shiftX)+" / "+sign(row.shiftY)+" mm";
  values(card,row.depthMm,row.marginMm,null);
}
function values(card,depth,margin,force){
  const [a,b,c]=card.dd;
  a.textContent=depth.toFixed(2)+" mm";
  b.textContent=margin===null?"—":Math.abs(margin)<.0005&&margin!==0?
    (margin<0?"−":"+")+"<1 µm":margin.toFixed(3)+" mm";
  b.classList.toggle("negative",margin!==null&&margin<0);
  c.textContent=force===null?"—":force.toFixed(1)+" N";
}
function draw(){
  if(!ready)return;
  const {view,frame,fixture,channel}=state;
  const close=view==="gap"||view==="top";
  const lift=Math.max(0,...runs.map(run=>-run.trace[frame].depth));
  const [lo,hi]=span();
  el("clock").textContent=stamp(frame);
  el("scrub").min=lo;
  el("scrub").max=hi;
  el("scrub").value=frame;
  el("scrub").setAttribute("aria-valuetext",stamp(frame));
  el("inspect").setAttribute("aria-pressed",String(state.inspect));
  cards.forEach((card,i)=>{
    const {get,label}=card;
    const run=runs[i],sample=run.trace[frame];
    values(card,sample.depth,sample.margin,sample.forceN);
    get(".phase").hidden=close;
    get(".flag").hidden=!close;
    get(".phase").textContent=frame===2000?"End of trial":phaseLabels[sample.phase];
    get(".flag").textContent=sample.margin===null?"Tip projection":view==="gap"?"Closest wall":"Inserted segment";
    get(".viewport").hidden=close;
    get(".aperture").hidden=!close;
    get(".insert").hidden=view!=="cut";
    if(close)aperture(get(".aperture"),sample,fixture.clearanceMm,view,gapSpan(runs,frame));
    else stages?.[i].draw(run,frame,fixture.clearanceMm,lift);
    if(view==="cut")aperture(get(".insert canvas"),sample,fixture.clearanceMm,"inset");
    el("value"+label).textContent=label+" "+reading(sample,channel).toFixed(precision(channel))+" "+unit(channel);
  });
  graph(el("signal"),runs,channel,[lo,hi],frame);
  const trigger=runs[0].summary.triggerTime;
  const count=trigger===null?null:Math.max(0,Math.min(25,1+Math.floor((frame-Math.round(trigger*500))/5)));
  el("samples").textContent=count===null?"No trigger":"Samples · "+count+"/25";
  analysis?.track(frame,channel);
}
function pause(){
  cancelAnimationFrame(animation);
  animation=null;
  el("play").textContent=ready&&state.frame>=span()[1]?"Replay":"Play";
}
function seek(frame){
  if(!ready)return;
  const [lo,hi]=span();
  state.frame=Math.max(lo,Math.min(hi,Math.round(frame)));
  pause();
  draw();
}
function jump(frame){
  state.inspect=false;
  seek(frame);
}
function tick(now){
  state.frame=Math.min(span()[1],startFrame+Math.floor((now-started)*state.speed/2));
  draw();
  if(state.frame===span()[1])pause();
  else animation=requestAnimationFrame(tick);
}
function togglePlay(){
  if(!ready)return;
  if(animation!==null){pause();return;}
  const [lo,hi]=span();
  startFrame=state.frame===hi?lo:state.frame;
  started=performance.now();
  el("play").textContent="Pause";
  animation=requestAnimationFrame(tick);
}
function readSlice(fixture,step){
  const id=[Math.round(fixture.clearanceMm*(timed?1000:100)),fixture.timeMs,step].join("-");
  if(slices.has(id))return slices.get(id);
  const request=fetch("slices/"+id+".csv").then(async response=>{
    if(!response.ok)throw new Error("Missing matched trials");
    const groups=groupResults(parseResults(await response.text()),policies);
    if(groups.length!==mapSize)throw new Error("Incomplete offset map");
    return groups;
  }).catch(error=>{slices.delete(id);throw error;});
  slices.set(id,request);
  if(slices.size>4)slices.delete(slices.keys().next().value);
  return request;
}
async function refresh(){
  const token=++generation;
  ready=false;pause();sync();
  analysis?.clear();
  const fixture={...state.fixture},picked=[...state.policies];
  const step=state.step;
  el("comparison").classList.add("pending");
  el("comparison").setAttribute("aria-busy","true");
  el("note").textContent="Loading trial records…";
  for(const id of actions)el(id).disabled=true;
  peaks.forEach(button=>{button.disabled=true;button.textContent="—";});
  for(const card of cards){
    card.get(".badge").textContent="…";
    card.get(".action b").textContent="—";
    for(const cell of card.dd)cell.textContent="—";
  }
  el("cells").inert=true;
  el("signal").getContext("2d").clearRect(0,0,el("signal").width,el("signal").height);
  el("valueA").textContent=el("valueB").textContent=el("samples").textContent="";
  let group;
  try{
    const groups=await readSlice(fixture,step);
    if(token!==generation)return;
    group=groups.find(g=>keyOf(g[policies[0]])===keyOf(fixture));
    if(!group)throw new Error("Unknown fixture");
    renderTables(groups,group,state,refresh);
    el("cells").inert=false;
    cards.forEach((card,i)=>rowInfo(card,group[picked[i]]));
    el("note").textContent="Replaying both trials in MuJoCo…";
    loadGraphics??=loadStages();
    const [pair]=await Promise.all([Promise.all(picked.map(name=>simulate(fixture,name,2000/step))),loadGraphics]);
    if(token!==generation)return;
    pair.forEach((run,i)=>verify(group[picked[i]],run.summary));
    runs=pair;
    if(runs[0].summary.triggerTime===null)state.inspect=false;
    const [lo,hi]=span();
    if(state.frame<lo||state.frame>hi)state.frame=lo;
    el("comparison").classList.remove("pending");
    for(const id of actions)el(id).disabled=false;
    for(const id of ["trigger","inspect"])el(id).disabled=runs[0].summary.triggerTime===null;
    peaks.forEach((button,i)=>{
      button.disabled=false;
      button.textContent=cards[i].label+" · Peak · "+runs[i].summary.peakN.toFixed(1)+" N";
      button.onclick=()=>jump(Math.round(runs[i].summary.peakTime*500));
    });
    ready=true;
    analysis?.show(runs);
    pause();draw();
    el("note").textContent=!stages?"WebGL unavailable. The projections and sensor traces still work.":
      runs[0].summary.triggerTime===null?"Neither trace crossed 5 N. No correction was triggered.":
      "Replay verified. Select a peak or inspect the sensing window.";
  }catch(error){
    if(token!==generation)return;
    if(!group){
      for(const id of ["cells","key","board","resolutions","seedNote","countA","countB","readout"])el(id).replaceChildren();
      el("next").disabled=true;
    }
    el("note").textContent=group?"Replay unavailable. The panels show recorded endpoints.":"Trial table unavailable. Download the data ZIP below.";
    console.error(error);
  }finally{
    if(token===generation)el("comparison").setAttribute("aria-busy","false");
  }
}
el("play").onclick=togglePlay;
el("scrub").oninput=e=>seek(Number(e.target.value));
el("speed").onchange=e=>{pause();state.speed=Number(e.target.value);};
el("channel").onchange=e=>{state.channel=Number(e.target.value);draw();};
el("trigger").onclick=()=>jump(Math.round(runs[0].summary.triggerTime*500));
el("end").onclick=()=>jump(2000);
el("inspect").onclick=()=>{
  state.inspect=!state.inspect;
  seek(state.inspect?Math.round(runs[0].summary.triggerTime*500):state.frame);
};
for(const button of el("modes").querySelectorAll("[data-mode]")){
  button.onclick=()=>changeView(button.dataset.mode);
}
el("home").onclick=()=>{state.camera=null;setCamera();draw();};
for(const card of cards)card.get(".insert").onclick=()=>changeView("top");
const chart=el("signal");
function graphSeek(event){
  if(!ready)return;
  const [lo,hi]=span();
  const position=(event.clientX-chart.getBoundingClientRect().left-47)/(chart.clientWidth-78);
  seek(lo+position*(hi-lo));
}
chart.onpointerdown=event=>{chart.setPointerCapture(event.pointerId);graphSeek(event);};
chart.onpointermove=event=>{if(chart.hasPointerCapture(event.pointerId))graphSeek(event);};
document.addEventListener("keydown",event=>{
  if(!ready||event.altKey||event.metaKey||event.ctrlKey||event.target.matches("button,select,input,a"))return;
  if(event.code==="Space"){event.preventDefault();togglePlay();}
  if(["ArrowLeft","ArrowRight"].includes(event.key)){
    event.preventDefault();
    seek(state.frame+(event.key==="ArrowLeft"?-1:1)*(event.shiftKey?50:1));
  }
});
el("share").onclick=async()=>{
  const url=link(state);
  history.replaceState(null,"",url);
  try{await navigator.clipboard.writeText(url);el("note").textContent="View link copied.";}
  catch{el("note").textContent="Copy the updated URL from the address bar.";}
};
el("csv").onclick=()=>download(downloadName+".csv","text/csv",traceCsv(state,runs));
el("json").onclick=()=>download(downloadName+".json","application/json",runJson(state,runs));
el("figure").onclick=()=>{pause();draw();saveFigure(state,runs,cards);};
window.addEventListener("moss:display",draw);
const observer=new ResizeObserver(draw);
observer.observe(chart);
for(const {card} of cards)observer.observe(card);
refresh();
