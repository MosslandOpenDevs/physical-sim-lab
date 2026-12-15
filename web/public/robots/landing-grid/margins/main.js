import {heights,rolls,presets,lastMs,stepMs,modelSha256} from "../protocol.js";
import {createLandingProbe} from "../../landing/challenge.js";
import {checked} from "../integrity.js";
import {el,t,node,ms,save,signed,message} from "../elements.js";
import {studio,ink} from "../studio.js";
import {crossSection,drawCut} from "../section.js";
import {defaults,margins,profiles,sideName,fromQuery,query,identity,parseNative,compareRecord} from "./conditions.js";
import {setPose,traceCSV} from "./trace.js";
import {plot} from "./chart.js";

const {state,repaired}=fromQuery(new URL(location.href).searchParams);
const checksum="a0e55c22221f047f0496e4bc4b0ae96d690081edad5bb18453846b32655f432a";
const panels=[],levels=[],cases={flip:{},opposite:{rollDeg:31,ms:1744,mode:"margin099"},twin:{rollDeg:31,ms:1750},same:{mode:"reference",ms:1740},foot:{rollDeg:8,ms:330}};
const transport=["play","back","next","scrub","link","trace"];
let original,record,result,table,worker,job=0,raf,ready=false,bytes;
const gapText=n=>n===null?"—":n.toFixed(6)+" mm";
const drawPlot=plot(seek);
const labels={FL:"Front left",FR:"Front right",RL:"Rear left",RR:"Rear right"};
function locationLabel(name){
  if(name==="base")return t("Trunk");
  const [leg,part]=name.split("_");
  return t(labels[leg]+" "+part);
}
function outcome(info){
  return info.failure?t("Failed"):t("Pass")+" · "+ms(info.stableMs);
}
function link(url){
  const u=new URL(url,location.href);
  u.searchParams.set("lang",document.documentElement.lang);
  u.searchParams.set("theme",document.documentElement.dataset.theme);
  return u;
}
function sync(){
  const u=link("./?"+query(state));
  history.replaceState(null,"",u);
  el("grid-link").href=link("../?"+new URLSearchParams({height:state.heightCm,roll:state.rollDeg,ms:state.ms,
    cutoff:margins[state.mode],preset:profiles[state.id]})+"#margin");
  if(record){
    el("source").href=link("../../../lab/data/?"+new URLSearchParams({set:"landing",file:"margins/native.csv",
      heightCm:state.heightCm,rollDeg:state.rollDeg,controller:profiles[state.id],mode:state.mode,row:record.number})+"#viewer");
  }
  return u.href;
}
function notify(text){
  el("warning").hidden=!text;
  el("warning").textContent=text;
}
function stop(){
  cancelAnimationFrame(raf);raf=undefined;
  el("play").textContent=state.ms===lastMs?"Replay":"Play";
}
function seek(time,update=true){
  if(!ready)return;
  state.ms=Math.min(lastMs,Math.max(0,Math.round(time/stepMs)*stepMs));
  stop();draw();if(update)sync();
}
function play(){
  if(!ready)return;
  if(raf!==undefined){stop();sync();return;}
  if(state.ms===lastMs)state.ms=0;
  let mark=performance.now(),cursor=state.ms;
  el("play").textContent="Pause";
  const tick=now=>{
    cursor+=Math.min(100,now-mark)*Number(el("speed").value);
    mark=now;state.ms=Math.min(lastMs,Math.round(cursor/stepMs)*stepMs);
    draw();
    if(state.ms===lastMs){stop();sync();}
    else raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);
}
function draw(){
  if(!ready)return;
  const i=state.ms/stepMs;
  el("scrub").value=state.ms;el("scrub").setAttribute("aria-valuetext",ms(state.ms));
  el("back").disabled=state.ms===0;el("next").disabled=state.ms===lastMs;
  for(const name of ["clock","clock2"])el(name).textContent=ms(state.ms);
  for(const b of el("events").children)b.setAttribute("aria-pressed",Number(b.dataset.time)===state.ms);
  const cuts=panels.map(({pose},j)=>{
    setPose(pose,result.pair[j].trace,i);
    return crossSection(pose,result.index);
  });
  const extent=Math.max(4.5,...cuts.map(c=>Math.max(c.gapMm*1.9,-c.gapMm*6)));
  panels.forEach(({get,view},j)=>{
    const {trace,row}=result.pair[j];
    const cut=cuts[j],contact=trace.contacts[i];
    const event=contact&&(j||Number(contact.gap.toFixed(8))<=margins[state.mode]);
    view?.frame(trace.feet[i],cut,contact?.geom===result.index,!!state.shapes,result.body);
    const text=gapText(cut.gapMm);
    const diff=cut.gapMm-margins[state.mode];
    const v=Math.abs(diff)<1?diff*1000:diff;
    el("delta"+j).textContent=(v>0?"+":"")+v.toFixed(3)+(Math.abs(diff)<1?" µm":" mm");
    get("distance").textContent=text;
    get("contact").textContent=event?"Flagged now":"";
    const canvas=get("section");
    drawCut(canvas,cut,extent,ink(j),{marginMm:margins[row.mode]});
    const caption=locationLabel(result.body)+" · "+text+" · "+ms(state.ms);
    canvas.setAttribute("aria-label",caption);
    get("scene").querySelector("canvas")?.setAttribute("aria-label",caption);
  });
  drawPlot(result,state);
}
function camera(){
  el("angle").value=state.view;
  for(const p of panels)p.view?.setCamera(state.view,state.heightCm);
}
function review(){
  const [base,newRun]=result.pair.map(p=>p.row);
  const identical=!!result.fixed.failure===!!newRun.failure;
  const changed=!!base.failure!==!!newRun.failure;
  const nativeMatch=!compareRecord(base,original).changes.length&&!compareRecord(newRun,record).changes.length;
  for(const [j,p] of panels.entries()){
    const info=j?newRun:result.fixed;
    p.get("side-title").textContent=j?"Rerun":"Rescore";
    p.get("outcome").textContent=outcome(info);
    p.get("outcome").dataset.fail=!!info.failure;
    p.get("body-label").textContent=locationLabel(result.body);
    p.get("band").textContent=t("Model")+" · "+margins[result.pair[j].row.mode].toFixed(3)+" mm";
  }
  el("original").textContent=ms(base.firstOtherMs);
  el("fixed-min").textContent=gapText(base.minOtherDistanceMm);
  el("new-min").textContent=gapText(newRun.minOtherDistanceMm);
  el("separation").textContent=ms(result.divergenceMs);
  el("status").dataset.error=!nativeMatch;
  el("status").textContent=nativeMatch?"Both runs match the published records":"Local and published results differ";
  el("section-note").textContent=result.hasContact?
    "The sections follow the first non-foot shape to register a contact. Both use the same vertical scale.":
    "Neither run registered a non-foot contact. The sections follow the lower rear thigh at first foot contact.";
  el("insight").textContent=state.mode==="reference"?"Both runs use the same margin. The curves overlap.":
    !identical?"The two tests disagree. The changed margin altered the motion enough to change the verdict.":
    changed?"Both tests change the original verdict. Check their gaps to see how the trajectories differ.":
    result.divergenceMs!==null?"The verdict is unchanged, but the paths have separated. Check the first difference.":
    "The verdict is unchanged. The marked gaps agree within the displayed precision.";
  const proof=el("verification");
  proof.replaceChildren(node("span","Native rows")," "+original.number.toLocaleString("en-US")+" / "+record.number.toLocaleString("en-US")+" · ",
    node("span",nativeMatch?"Verdicts and times match exactly. Both minimum gaps were checked to 0.000001 mm.":"Check the native CSV before citing this view."));
  const events=el("events");events.replaceChildren();
  function mark(title,time){
    if(time===null)return;
    const button=node("button");
    button.dataset.time=time;
    button.append(node("span",title),node("b",ms(time)));
    button.onclick=()=>seek(time);
    events.append(button);
  }
  mark("Release",0);mark("First foot",result.firstFootMs);mark("Original contact",base.firstOtherMs);
  mark("Paths separate",result.divergenceMs);mark("Rerun contact",newRun.firstOtherMs);
  mark("Final stable stretch",newRun.finalStableStartMs);
}
function reflect(){
  for(const [name,value] of [["height",state.heightCm],["roll",state.rollDeg],["controller",state.id],["angle",state.view]])el(name).value=value;
  for(const b of levels)b.setAttribute("aria-pressed",b.dataset.mode===state.mode);
  el("shapes").setAttribute("aria-pressed",!!state.shapes);
  for(const [id,values] of Object.entries(cases)){
    const pose={...defaults,...values};
    el(id).setAttribute("aria-pressed",identity(pose)===identity(state));
  }
}
function solve(){
  if(!worker)return;
  stop();ready=false;
  reflect();
  const token=++job;
  for(const name of transport)el(name).disabled=true;
  for(const b of el("events").children)b.disabled=true;
  el("compare").setAttribute("aria-busy","true");
  el("evidence").setAttribute("aria-busy","true");
  el("status").textContent="Checking the published runs…";
  message("");
  original=table.get(identity({...state,mode:"reference"}));
  record=table.get(identity(state));
  sync();
  worker.postMessage({token,setting:{...state},bytes:token===1?bytes:undefined});
}
function fail(){
  stop();ready=false;worker?.terminate();worker=null;
  for(const name of transport)el(name).disabled=true;
  el("status").textContent="Could not verify this pair. Use the native CSV.";
  el("status").dataset.error=true;notify("Could not verify this pair. Use the native CSV.");
  el("compare").setAttribute("aria-busy","false");
  el("evidence").setAttribute("aria-busy","false");
  el("pair").hidden=true;el("gaps").hidden=true;
  for(const id of ["delta0","delta1","original","fixed-min","new-min","separation","clock","clock2"])el(id).textContent="—";
  el("events").replaceChildren();
  el("source").hidden=true;
  for(const id of ["insight","verification","section-note"])el(id).textContent="";
  for(const control of document.querySelectorAll("main button, main select"))control.disabled=true;
}
function select(){
  for(const v of heights)el("height").add(new Option(v+" cm",v));
  for(const v of rolls)el("roll").add(new Option(signed(v),v));
  for(const id of Object.keys(profiles))el("controller").add(new Option(sideName[id],id));
  for(const [name,k] of [["height","heightCm"],["roll","rollDeg"],["controller","id"]]){
    el(name).onchange=e=>{state[k]=name==="controller"?e.target.value:+e.target.value;solve();};
  }
  for(const [mode,limit] of Object.entries(margins)){
    const b=node("button",limit.toFixed(3));b.dataset.mode=mode;
    b.onclick=()=>{state.mode=mode;solve();};
    el("levels").append(b);levels.push(b);
  }
  for(const [id,values] of Object.entries(cases))el(id).onclick=()=>{
    Object.assign(state,defaults,values);solve();
  };
  reflect();
  el("scrub").oninput=e=>seek(+e.target.value,false);
  el("scrub").onchange=()=>sync();
  el("play").onclick=play;
  el("back").onclick=()=>seek(state.ms-stepMs);
  el("next").onclick=()=>seek(state.ms+stepMs);
  el("angle").onchange=e=>{state.view=e.target.value;camera();draw();sync();};
  el("shapes").onclick=()=>{state.shapes=1-state.shapes;reflect();draw();sync();};
  el("trace").onclick=()=>save("go2-"+state.heightCm+"cm-"+state.rollDeg+"deg-"+state.id+"-"+state.mode+".csv",traceCSV(result));
  el("link").onclick=async()=>{
    stop();
    const url=sync();
    try{await navigator.clipboard.writeText(url);message("View link copied.");}
    catch{message("Copy the updated URL from the address bar.");}
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&ready){stop();sync();}});
  window.addEventListener("moss:display",()=>{if(ready){review();draw();sync();}});
}
async function start(){
  select();
  if(repaired)notify("Some settings were invalid. Check the selected values before sharing.");
  const [model,csv]=await Promise.all([checked("../../assets/go2.mjb",modelSha256),checked("native.csv",checksum)]);
  bytes=model;table=parseNative(new TextDecoder().decode(csv));
  for(const j of [0,1]){
    const card=el("side").content.firstElementChild.cloneNode(true);
    el("pair").append(card);
    const pose=await createLandingProbe(bytes,presets.reference,{height:.4,rollDeg:8});
    const get=key=>card.querySelector("."+key),p={pose,get};
    try{
      p.view=studio(get("scene"),j,(pos,at)=>panels[1-j]?.view?.mirror(pos,at),pose);
      get("scene").querySelector("canvas").setAttribute("role","img");
    }catch{
      get("scene").textContent="3D unavailable. The gap chart and sections still work.";
    }
    panels.push(p);
  }
  new ResizeObserver(()=>{camera();draw();}).observe(el("pair"));
  worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
  worker.onerror=fail;
  worker.onmessage=({data})=>{
    if(data.token!==job)return;
    if(data.error)return fail();
    result=data.result;
    ready=true;
    for(const name of transport)el(name).disabled=false;
    camera();review();draw();stop();
    el("compare").setAttribute("aria-busy","false");
    el("evidence").setAttribute("aria-busy","false");
  };
  solve();
}
start().catch(fail);
