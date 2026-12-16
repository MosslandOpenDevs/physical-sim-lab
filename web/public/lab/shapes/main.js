import {aperture} from "./geometry.js";
import {preset,selection,sceneURL,selectPair,forRow,modeOf} from "./records.js";
import {createStage,resetView} from "./stage.js";
import {tables,verified} from "./source.js";
import {traces,sensor,inset,shapeIcon} from "./charts.js";
import {$,tr,fmt,signed,node,copy,setupControls,renderMap,findings,explainInputs,wrist} from "./study.js";
import {save,receipt,traceCSV} from "./download.js";
import {bindLens} from "./substeps.js";
import {bindInspector} from "./inspector.js";
import {writeComparison} from "./comparison.js";
import {retryStart} from "./clock.js";

const {state,repaired}=selection(location.search);
const controls=["a","b","c","freeze","block","seed"];
const dependent=["play","time","first","withdraw","retry-at","highest","finish","csv-a","csv-b","receipt","regular","compare-peaks","peak-example"];
const panel=$("pair"),time=$("time");
const lens=bindLens(()=>frame?frame.us/1000:state.ms,()=>currentURL(),
  (us,jump=true)=>requestFrame(us,jump),()=>inspector.followClock());
let frame=null,pending=null,ticket=0;
const selectedParams=new URL(location.href).searchParams;
const preferredKey=location.hash==="#sampling"&&!selectedParams.has("frame")?"us":"frame";
const frameQuery=selectedParams.getAll(preferredKey);
let restoreFrame=frameQuery.length===1&&/^\d{1,7}$/.test(frameQuery[0])?+frameQuery[0]:null;
let restoredInstant=new URL(location.href).searchParams.get("us");
let dataset,pair=[],shape,runs,packet,worker,sequence=0,stages=[],flat=false,orbit=resetView(state.view);
let playing=false,fromApproach=state.ms>=3000,startTime,startMs,frameId;
const lanes=[0,1].map(()=>{
  const el=$("scope").content.firstElementChild.cloneNode(true);
  panel.append(el);return el;
});
setupControls(lanes);
const inspector=bindInspector(lanes,lens,{
  request:plan=>requestPoses(plan.instants,plan),
  standard:()=>seek(state.ms),
  exportPair:saveComparison,persist,
});
if(inspector.selection()){restoreFrame=null;restoredInstant=null;}
const displays=lanes.map(el=>{
  const cells={};
  for(const name of ["result","viewport","depth","load","gap","shift","peak","held"])cells[name]=el.querySelector("."+name);
  return cells;
});

function notice(s){
  $("notice").hidden=!s;$("notice").textContent=s;
}
const currentURL=()=>{
  const url=sceneURL(location.href,state);
  url.searchParams.delete("us");
  if(frame)url.searchParams.set("frame",frame.us);else url.searchParams.delete("frame");
  url.searchParams.set("lang",document.documentElement.lang);
  url.searchParams.set("theme",document.documentElement.dataset.theme);
  if(orbit.zoom===1)url.searchParams.delete("magnify");else url.searchParams.set("magnify",orbit.zoom);
  const home=resetView(state.view);
  for(const k of ["yaw","pitch"]){
    if(Math.abs(orbit[k]-home[k])<.0000005)url.searchParams.delete(k);
    else url.searchParams.set(k,orbit[k].toFixed(6));
  }
  return writeComparison(lens.write(url),inspector.selection());
};
function persist(){
  const u=currentURL();u.hash=location.hash;
  if(!inspector.selection()&&u.hash==="#sampling"&&lens.instant()!=null)u.searchParams.set("us",lens.instant());
  history.replaceState(null,"",u);
  $("url").hidden=true;
}
function stageFallback(){
  if(flat)return;
  flat=true;$("magnify").hidden=true;
  for(const s of stages)s?.dispose();
  stages=[];panel.classList.add("flat");
  $("guide").textContent="3D is unavailable. The top views, readings and controls still follow the simulation.";
  $("views").hidden=true;$("reset").hidden=true;
}
function rotate(dx,dy){
  const angle=orbit.yaw+dx*.009;
  orbit.yaw=Math.atan2(Math.sin(angle),Math.cos(angle));
  orbit.pitch=Math.min(1.4,Math.max(-.22,orbit.pitch+dy*.008));
  drawStages();
}
function setupStages(){
  for(const [i,d] of displays.entries()){
    try{
      const renderer=createStage(d.viewport,i,rotate,stageFallback,persist);
      if(!renderer){stageFallback();break;}
      stages.push(renderer);
    }catch{stageFallback();break;}
  }
}
function drawStages(){
  if(!runs||flat)return;
  try{
    const points=frame?.plan?frame.views.flatMap(view=>view?.trace[0].point?[view.trace[0].point]:[]):null;
    for(let i=0;i<2;i++){
      const view=frame?frame.views[i]:runs[i];
      if(view)stages[i].draw(view,frame?0:state.ms/2,shape,state.view,orbit,points);
    }
  }catch(e){
    console.warn("Falling back to plan view",e);
    stageFallback();
  }
}

function result(d,s){
  d.result.textContent=copy[s.outcome];d.result.classList.toggle("good",s.outcome==="held");
  d.shift.textContent=signed(s.shiftXmm,2)+" / "+signed(s.shiftYmm,2)+" mm";
  d.held.textContent=s.heldMs+" ms";
  d.peak.textContent=fmt(s.peakContactN,1)+" N";
}
const set=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
// Keep the 2 ms slider and score intact. Only the two viewports and their
// live readouts switch to integration steps. Worker replies may arrive after a seek.
function requestPoses(instants,plan=null){
  if(!runs||!worker)return;
  if(playing)setPlaying(false);
  pending={ticket:++ticket,instants,plan};fromApproach=false;
  $("replay").setAttribute("aria-busy","true");
  worker.postMessage({id:sequence,ticket,instants});
}
function requestFrame(us,jump=false){
  if(!runs||!worker||!Number.isInteger(us)||us<0||us>=4000000||us%runs[0].fine.us!==0)return;
  inspector.close();
  requestPoses([us,us]);
  if(jump){
    const u=new URL(location.href);u.hash="replay";history.replaceState(null,"",u);
    $("replay").focus({preventScroll:true});$("replay").scrollIntoView();
  }
}
function stepWindow(us){
  const dt=runs[0].fine.us,n=16000/dt,index=us/dt;
  const start=Math.max(0,Math.min(runs[0].fine.wall.length-1-n,index-n/2));
  const segments=runs.map(r=>r.fine.wall.subarray(start,start+1+n));
  const high=Math.max(1,...segments[0],...segments[1]);
  const x=k=>2+k*156/n;
  const paths=$("step-wave").querySelectorAll("path");
  for(const [lane,values] of segments.entries()){
    paths[lane].setAttribute("d",Array.from(values,(v,j)=>
      (j?"L":"M")+x(j)+" "+(34-30*v/high).toFixed(2)).join(""));
  }
  paths[2].setAttribute("d","M"+x(index-start)+" 0V38");
}
function receiveFrame({ticket,frames,error}){
  if(pending?.ticket!==ticket||!runs)return;
  const {instants,plan}=pending;
  pending=null;
  $("replay").setAttribute("aria-busy","false");
  if(error||frames?.length!==2||frames.some((item,i)=>{
    const instant=instants[i],s=item?.sample;
    if(instant===null)return item!==null;
    if(!s)return true;
    const fine=runs[i].fine;
    return s.us!==instant||!(Math.abs(s.load-fine.wall[instant/fine.us])<1e-6)
      ||!(Math.abs(s.wrist-fine.wrist[instant/fine.us])<1e-6);
  })){
    inspector.close();
    if(frame?.plan)render(state.ms);
    notice("The force did not match the saved sample. The replay stays at the last verified pose.");
    persist();return;
  }
  const instant=instants[lens.selection().side]??instants.find(t=>t!==null)??0;
  frame={us:instant,plan,views:frames.map((item,i)=>item&&({...runs[i],poses:item.poses,trace:[item.sample]}))};
  if(plan){
    render(state.ms,true);
    inspector.ready(frame.views);
    if(!plan.shiftUs&&instants.some(t=>t!==null))lens.focus(instant);
    if(!inspector.playing())persist();
    return;
  }
  stepWindow(instant);
  $("tick-size").textContent=runs[0].fine.us+" µs";
  $("tick-us").textContent=(instant/1e6).toFixed(5)+" s";
  $("step-back").disabled=instant===0;
  $("step-forward").disabled=instant+runs[0].fine.us===4000000;
  render(2*Math.floor(instant/2000),true);
  lens.focus(instant);persist();
}
function nudge(sign){
  if(!frame)return;
  requestFrame((pending?.instants[0]??frame.us)+sign*runs[0].fine.us);
}
$("step-back").onclick=()=>nudge(-1);
$("step-forward").onclick=()=>nudge(1);
$("exit-step").onclick=()=>seek(state.ms);
$("frame-json").onclick=()=>{
  if(!frame)return;
  const url=currentURL();url.hash="replay";
  const report={study:dataset.meta.study,modelSha256:dataset.meta.modelSha256,scene:url.href,
    integrationUs:runs[0].fine.us,controlUs:2000,instantUs:frame.us,
    coordinates:"Socket frame, mm. Wall is [face pair, sign]. Point identifies the strongest contact.",
    units:{q:"rad",vel:"rad/s",command:"rad",center:"mm",point:"mm",depth:"mm",gap:"mm",
      load:"N",wrist:"N",wrench:["N","N","N","N mm","N mm","N mm"]},
    pair:frame.views.map((r,i)=>({id:pair[i].id,weightSha256:r.weight,sample:r.trace[0]}))};
  save("fr3-"+frame.us+"us.json","application/json",JSON.stringify(report,null,2)+"\n");
};

function saveComparison(report,plan){
  if(!frame?.plan||pending)return;
  const url=currentURL();url.hash="replay";
  const {meta}=dataset;
  const data={study:meta.study,modelSha256:meta.modelSha256,protocolSha256:meta.protocolSha256,
    scene:url.href,integrationUs:report.us,controlUs:2000,periodUs:report.every,
    phaseUs:report.selected.phase,endExclusiveUs:report.end,samples:report.count,retryStartUs:retryStart,
    deltaN:report.selected.deltaN,alignment:plan,
    coordinates:"Socket frame in mm. Wall is [face pair, sign]. Point marks the strongest contact.",
    units:{time:"µs",load:"N",wrist:"N",q:"rad",vel:"rad/s",command:"rad",wrench:["N","N","N","N mm","N mm","N mm"]},
    pair:runs.map((run,i)=>({id:pair[i].id,weightSha256:run.weight,outcome:run.summary.outcome,
      recorded:report.selected.sides[i],sample:frame.views[i]?.trace[0]??null}))};
  save("fr3-contacts.json","application/json",JSON.stringify(data,null,2)+"\n");
}
function render(ms,keepFrame=false){
  if(!keepFrame){frame=pending=null;$("replay").setAttribute("aria-busy","false");}
  $("exact").hidden=!frame||!!frame.plan;
  state.ms=Math.max(0,Math.min(4000,2*Math.round(ms/2)));
  time.value=state.ms;
  $("clock").textContent=frame?(frame.us/1e6).toFixed(5)+" s":(state.ms/1000).toFixed(3)+" s";
  time.setAttribute("aria-valuetext",(state.ms/1000).toFixed(3)+" s");
  document.querySelector(".cursor").style.left=((frame?frame.us/1000:state.ms)/40)+"%";
  const phase=state.ms<1880?"Approach":state.ms<2120?(state.block==="axial"?"Dwell":"Explore"):
    state.ms<2300?"Withdraw":state.ms<2460?"Shift":state.ms<3800?"Retry":"Hold test";
  set($("phase"),tr(phase));
  if(!runs)return;
  for(const [i,d] of displays.entries()){
    const s=frame?frame.views[i]?.trace[0]:runs[i].trace[state.ms/2];
    if(!s){
      d.depth.textContent=d.load.textContent=d.gap.textContent="—";
      continue;
    }
    d.depth.textContent=fmt(s.depth,2)+" mm";
    d.load.textContent=s.load==null?"—":fmt(s.load,frame?3:1)+" N";
    d.gap.textContent=s.gap==null?"—":Math.abs(s.gap)<.0005&&s.gap!==0?
      signed(s.gap*1000,2)+" µm":signed(s.gap,3)+" mm";
    d.gap.classList.toggle("negative",s.gap!==null&&s.gap<0);d.inset(s);
  }
  drawStages();
}

function setPlaying(active){
  playing=active;
  $("play").querySelector("span").textContent=playing?"Pause":"Play";
  $("play").querySelector("path").setAttribute("d",playing?"M5 4h5v16H5zM14 4h5v16h-5z":"m6 4 14 8-14 8z");
  cancelAnimationFrame(frameId);
  if(active){
    if(state.ms===4000||fromApproach)render(0);
    fromApproach=false;
    startTime=performance.now();startMs=state.ms;
    const loop=now=>{
      if(!playing)return;
      render(startMs+(now-startTime)*Number($("rate").value));
      if(state.ms===4000)setPlaying(false);else frameId=requestAnimationFrame(loop);
    };
    frameId=requestAnimationFrame(loop);
  }else persist();
}
function seek(ms){if(!runs)return;fromApproach=false;if(playing)setPlaying(false);render(ms);persist();}
function changeView(view,zoom=1){
  state.view=view;orbit=resetView(view);
  orbit.zoom=zoom;$("magnify").value=String(zoom);
  for(const b of document.querySelectorAll("[data-view]"))b.setAttribute("aria-pressed",String(b.dataset.view===view));
  drawStages();persist();
}

function warnDifferences(){
  const box=$("warning");box.replaceChildren();
  for(const [i,run] of runs.entries()){
    if(!run.flagged.length)continue;
    const b=node("b");
    b.append(i?"B · ":"A · ",node("span","Native and browser measurements differ"));
    box.append(b);
    for(const key of run.flagged){
      const label=key==="contactImpulseNs"?"Integrated wall load":key;
      const a=pair[i][key],v=run.summary[key],unit=key==="contactImpulseNs"?" N·s":"";
      const read=x=>typeof x==="number"?fmt(x,6)+unit:String(x);
      const line=node("div");
      line.append(node("span",label)," · ",node("span","Native")," "+read(a)+" · ",
        node("span","Browser")," "+read(v));
      box.append(line);
    }
  }
  box.hidden=!box.childElementCount;
}

function charts(){
  if(!runs)return;
  traces($("traces"),runs,$("metric").value,state.freeze);
  sensor($("input-plot"),packet,Number($("channel").value),state.freeze&&pair.some(r=>r.signals==="both"));
}
function study(){
  if(!dataset)return;
  const {rows}=dataset;
  renderMap(rows,state,change=>apply(change,true));
  findings(rows,state,block=>{
    apply({block});
    $("findings").scrollIntoView({block:"start"});
    $("stratum").focus({preventScroll:true});
  },(a,b)=>apply({...forRow(a),a:modeOf(a),b:modeOf(b),ms:(a.outcome==="held"?b:a).peakContactMs??3800},true));
  explainInputs(pair,packet,state);
}
function useReference(){
  if(!pair.length)return;
  for(const [i,d] of displays.entries())result(d,pair[i]);
  $("ids").replaceChildren(...pair.map(r=>node("code",r.id)));
}
function busy(on){
  panel.classList.remove("failed");panel.setAttribute("aria-busy",String(on));
  for(const k of dependent)$(k).disabled=on;
}
function fail(message){
  busy(true);panel.classList.add("failed");panel.setAttribute("aria-busy","false");
  $("status").textContent=message;
  notice(message);
}
function received({data}){
  if(data.id!==sequence)return;
  if(data.ticket!==undefined){receiveFrame(data);return;}
  if(data.error){fail("Replay failed. The published results and downloads are still available.");return;}
  runs=data.runs;packet=data.packet;
  for(const [i,run] of runs.entries()){
    run.geometry=data.geometry;
    result(displays[i],run.summary);
  }
  const [a,b]=runs.map(r=>r.summary);
  busy(false);
  $("first").disabled=a.firstContactMs==null&&b.firstContactMs==null;
  $("highest").disabled=a.peakContactMs==null&&b.peakContactMs==null;
  $("status").textContent=verified?"Computed here with MuJoCo 4.1.0 · 2 ms controls":"Browser replay · File hashes unavailable on this connection";
  warnDifferences();lens.load(runs,restoredInstant,pair);restoredInstant=null;persist();
  explainInputs(pair,packet,state);
  render(state.ms);charts();
  inspector.load(runs,pair);
  if(restoreFrame!==null){requestFrame(restoreFrame);restoreFrame=null;}
}
function apply(change={},focus=false){
  if(!dataset)return;
  if(playing)setPlaying(false);
  const last={...state};
  Object.assign(state,change);
  if(state.a===state.b){
    if("a" in change)state.b=last.a;else state.a=last.b;
  }
  if(change.view)changeView(state.view);
  frame=pending=null;runs=null;packet=null;busy(true);lens.clear();inspector.clear();
  $("warning").hidden=true;
  if(Object.keys(change).length){notice("");restoredInstant=null;restoreFrame=null;}
  for(const k of controls)$(k).value=String(state[k]);
  for(const [i,id] of ["a","b"].entries())lanes[i].querySelector(".model-name").textContent=copy[state[id]];
  pair=selectPair(dataset.rows,state);
  shape=aperture(state.family,state.c);
  for(const [key,x] of [["gain",-1.6],["loss",1.6]]){
    const matches=["family","c","seed","block","freeze","a","b"].every(k=>state[k]===preset[k])&&state.x===x;
    $(key).setAttribute("aria-pressed",String(matches));
  }
  shapeIcon($("shape-icon"),shape);
  $("condition").textContent=copy[state.family];
  $("dimensions").textContent=offsetText();
  $("context").replaceChildren(node("span","Evaluation"),node("b",copy[state.block]),node("span","Seed "+state.seed),node("span",wrist(state.freeze)));
  fromApproach=state.ms>=3000;
  for(const d of displays){
    d.inset=inset(d.viewport.querySelector("svg"),shape);
    d.depth.textContent=d.gap.textContent=d.load.textContent="—";
  }
  useReference();
  $("status").textContent="Solving contact…";
  const id=++sequence;
  worker?.postMessage({id,pair,meta:dataset.meta});
  study();render(state.ms);persist();
  for(const canvas of [$("traces"),$("input-plot")])canvas.getContext("2d").clearRect(0,0,canvas.width,canvas.height);
  if(focus){
    const url=new URL(location.href);url.hash="replay";history.replaceState(null,"",url);
    $("replay").focus({preventScroll:true});$("replay").scrollIntoView();
  }
  if(!worker)fail("Replay failed. The published results and downloads are still available.");
}
function offsetText(){
  return "x "+signed(state.x)+" · c "+fmt(state.c)+" mm";
}

for(const k of controls)$(k).onchange=()=>apply({[k]:["seed","freeze","c"].includes(k)?Number($(k).value):$(k).value});
$("play").onclick=()=>setPlaying(!playing);
$("rate").onchange=()=>{if(playing)setPlaying(true);};
$("first").onclick=()=>seek(Math.min(...runs.map(r=>r.summary.firstContactMs??Infinity)));
$("withdraw").onclick=()=>seek(2120);
$("retry-at").onclick=()=>seek(2460);
$("highest").onclick=()=>seek(runs.reduce((a,b)=>a.summary.peakContactN>=b.summary.peakContactN?a:b).summary.peakContactMs);
$("finish").onclick=()=>seek(4000);
time.oninput=()=>{const at=Number(time.value);if(playing)setPlaying(false);fromApproach=false;render(at);};
time.onchange=()=>persist();
$("swap").onclick=()=>apply({a:state.b,b:state.a});
$("gain").onclick=()=>{inspector.close();apply(preset);};
$("loss").onclick=()=>{inspector.close();apply({...preset,x:1.6,ms:3146});};
$("peak-example").onclick=()=>{
  const example={...preset,family:"square",x:-1.6,c:.4,a:"straight-joints",b:"straight-both"};
  if(["family","x","c","seed","block","freeze","a","b"].every(k=>state[k]===example[k])){
    if(!inspector.selection())changeView("section",2);
    inspector.toggleExample();return;
  }
  inspector.example();lens.resetClock({phase:500});
  apply(example,true);
  changeView("section",2);
};
$("freeze-toggle").onclick=()=>apply({freeze:state.freeze?0:50});
$("missed").onclick=()=>{
  inspector.close();
  lens.resetClock();
  const url=new URL(location.href);url.hash="sampling";history.replaceState(null,"",url);
  apply({...preset,family:"square",x:-3.2,c:.4,a:"straight-joints",b:"straight-both",ms:3998});
  restoreFrame=3998250;
};
$("difference").onclick=()=>{
  const id=dataset.audit.maxAbs.contactImpulseNs.id;
  const r=dataset.rows.get(id);
  apply({...preset,...forRow(r),ms:r.peakContactMs},true);
};
$("metric").onchange=charts;
$("channel").onchange=()=>{if(pair.length)explainInputs(pair,packet,state);charts();};
$("stratum").onchange=study;
$("receipt").onclick=()=>save("fr3-pair.json","application/json",receipt(currentURL().href,state,pair,runs,dataset,packet));
for(const [i,id] of ["csv-a","csv-b"].entries())$(id).onclick=()=>
  save(pair[i].id+".csv","text/csv",traceCSV(pair[i],runs[i].trace));
for(const button of document.querySelectorAll("[data-view]"))button.onclick=()=>changeView(button.dataset.view);
$("reset").onclick=()=>changeView(state.view);
$("magnify").onchange=()=>{orbit.zoom=Number($("magnify").value);drawStages();persist();};
$("share").onclick=async()=>{
  inspector.stop();
  if(playing)setPlaying(false);
  const target=currentURL();if(frame)target.hash="replay";
  const url=target.href;
  try{
    await navigator.clipboard.writeText(url);
    $("status").textContent="Scene link copied";
  }catch{
    const field=$("url");field.value=url;field.hidden=false;field.focus();field.select();
    $("status").textContent="Copy the selected link";
  }
};
window.addEventListener("moss:display",()=>{persist();study();render(state.ms,true);charts();lens.draw();});
window.addEventListener("pagehide",()=>{inspector.stop();if(playing)setPlaying(false);});
document.addEventListener("visibilitychange",()=>{if(document.hidden){inspector.stop();if(playing)setPlaying(false);}});
const resize=new ResizeObserver(charts);
resize.observe($("plot"));resize.observe($("input-plot"));

if(repaired)notice("Some settings in this link were invalid. The controls show the corrected selection.");
const source=tables();
try{
  worker=new Worker(new URL("worker.js",import.meta.url),{type:"module"});
  worker.onmessage=received;
  worker.onerror=()=>{
    worker.terminate();worker=null;
    fail("Replay failed. The published results and downloads are still available.");
  };
}catch{worker=null;}
setupStages();
try{
  dataset=await source;
  for(const key of [...controls,"gain","loss","swap","freeze-toggle","share","difference","missed"])$(key).disabled=false;
  const scales=new URLSearchParams(location.search).getAll("magnify");
  const zoom=scales.length===1&&["1.5","2","2.5"].includes(scales[0])?Number(scales[0]):1;
  changeView(state.view,zoom);
  for(const [key,min,max] of [["yaw",-Math.PI,Math.PI],["pitch",-.22,1.4]]){
    const values=selectedParams.getAll(key);
    if(values.length===1&&/^-?\d(?:\.\d{1,6})?$/.test(values[0])){
      const value=Number(values[0]);
      if(value>=min&&value<=max)orbit[key]=value;
    }
  }
  apply();
}catch(e){
  console.error(e);
  fail("The study files could not be loaded. Reload the page or use the data links below.");
}
