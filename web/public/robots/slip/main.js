import {fetchAsset,mountReplay} from "../replay.js";
import {createSlip,duration} from "./model.js";
import {assetName,cases,reference,validateEntry,lateFall} from "./challenge.js";

import {courseTimeline} from "./timeline.js";
import {showBoard,showConditions} from "./results.js";
import {slipStage} from "./studio.js";
const seconds=value=>value===null?"—":value.toFixed(3)+" s";
const byId=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const course=cases.find(item=>item.id===query.get("course"))??cases[0];
let entry=query.get("case")==="after"?lateFall:reference;
try {if(query.has("entry")) entry=validateEntry(JSON.parse(query.get("entry")));} catch {byId("entry-note").textContent="Invalid controller. Loaded the reference.";}
function destination(id,settings,ms){
  const {lang,dataset}=document.documentElement;
  const params=new URLSearchParams({course:id,lang,theme:dataset.theme});
  if(settings===lateFall)params.set("case","after");
  else if(settings!==reference)params.set("entry",JSON.stringify(settings));
  if(ms!==undefined)params.set("ms",ms);
  return "?"+params;
}
function exampleLink(){byId("after-example").href=destination("reference",lateFall,4320);}
exampleLink();window.addEventListener("moss:display",exampleLink);
const timelines=courseTimeline(course,entry,destination);
for(const item of cases) byId("course").add(new Option(item.title,item.id));
showConditions(course);
byId("course").value=course.id;
byId("course").addEventListener("change",()=>location.assign(destination(byId("course").value,entry)));
byId("challenger").textContent=entry.name;
byId("entry-name").value=entry.name;
const keys=["slow","scale","trigger"];
for(const key of keys) byId(key).value=entry[key];
const readEntry=()=>validateEntry({name:byId("entry-name").value,...Object.fromEntries(keys.map(key=>[key,byId(key).valueAsNumber]))});
byId("entry").addEventListener("submit",event=>{
  event.preventDefault();
  try {location.assign(destination(course.id,readEntry()));} catch(error){byId("entry-note").textContent=error.message;}
});
byId("download").addEventListener("click",()=>{
  try {
    const url=URL.createObjectURL(new Blob([JSON.stringify(readEntry(),null,2)+"\n"],{type:"application/json"}));
    const link=document.createElement("a");link.href=url;link.download="g1-slip-entry.json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  } catch(error){byId("entry-note").textContent=error.message;}
});
async function board() {
  try {
    const response=await fetch("./leaderboard.json",{cache:"no-cache"});
    if (!response.ok) throw new Error("Unavailable");
    const {results,example}=await response.json();
    timelines.load(results,example);
    showBoard(results,destination);
    byId("board-note").textContent="Select a trial to load its side-by-side 3D replay.";
  } catch {byId("progress-courses").textContent="Four-course comparison unavailable. Reload to try again.";byId("board-note").textContent="The public results are unavailable.";}
}
board();

const stage=slipStage();
await mountReplay({
  decorate:stage.decorate,
  duration,timeStep:.002,onTime(t){
    timelines.mark(t);
    byId("back-step").disabled=t<=0;
    byId("next-step").disabled=t>=duration;
  },
  async load(){
    const [model,policy]=await Promise.all([fetchAsset(`../g1/${assetName(course)}`,{gzip:true}),fetchAsset("../g1/policy.f32"),stage.ready]);
    return Promise.all([false,true].map(adaptive=>createSlip(new Uint8Array(model),new Float32Array(policy),adaptive,{...course,...entry})));
  },
  labels:["Low-grip entry","Low-grip exit while upright","Max lateral deviation","Fall time","Forward distance"],
  describe({enter,exit,maxDrift,fallTime,distance,unstable},done){
    // A tipping body can still be above the height threshold. We do not score its angle.
    const state=unstable?"Unstable":fallTime!==null?"Fell":exit!==null?(done?"Clear":"No fall"):
      enter!==null?"On patch":done?"Did not reach patch":"Approach";
    return {state,
      values:[seconds(enter),seconds(exit),`${maxDrift.toFixed(2)} m`,seconds(fallTime),`${distance.toFixed(2)} m`]};
  },
});

function step(delta){
  const target=Math.round(1000*Number(byId("time").value))+delta;
  if(target<0||target>duration*1000||byId("time").disabled)return;
  timelines.jump(target);
  rememberSample(target);
}
function rememberSample(ms){
  history.replaceState(null,"",destination(course.id,entry,ms)+"#replay");
}
// Commit a slider selection on release, avoiding a history update for every pointer move.
byId("time").addEventListener("change",()=>rememberSample(Math.round(1000*byId("time").valueAsNumber)));
byId("reset").addEventListener("click",()=>rememberSample(0));
byId("back-step").onclick=()=>step(-2);
byId("next-step").onclick=()=>step(2);
const ms=Number(query.get("ms"));
if(query.has("ms")&&Number.isInteger(ms)&&ms>=0&&ms<=1000*duration&&ms%2===0)timelines.jump(ms);
else if(query.get("replay")==="1")byId("play").click();
if(["#courses","#leaderboard","#replay"].includes(location.hash))byId(location.hash.slice(1)).scrollIntoView({block:"start"});
