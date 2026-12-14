import {$,text,dot,option} from "../step/panels.js";
import {tr,palette} from "../step/charts.js";
import {clock} from "../step/selection.js";
import {verify} from "../probe/results.js";
import {cases,signals,stale,seeds,extended,augmented} from "./protocol.js";
import {opening,parse,target,canRestore,comparable} from "./view.js";
import {load,rows,commands} from "./resources.js";
import {compare,identity} from "./runner.js";
import {player} from "./player.js";
import {maps,board,measurements} from "./panels.js";
import {practice} from "./practice.js";
import {scan} from "./duration.js";
import {intervention} from "./intervention.js";
import {record,download,figure} from "./exports.js";
import {wave,readingAt} from "./wave.js";

let v=parse(new URLSearchParams(location.search)),colors=palette();
let info,runs,refs,verified=false,version=0;
const read=()=>v;
const compute=compare();
const scene=player(read,choose,link,signal);
const map=maps(read,choose,reopen);
const scores=board(read,choose);
const exercise=practice(read,choose,updateLocal);
const curve=scan(read,choose,link);
const repair=intervention(read,choose);
function reopen(){
  $("compare").scrollIntoView({block:"start"});
}
function link(){
  try{
    const url=target(v);
    if(url.href!==location.href)history.replaceState(null,"",url);
  }catch{/* Frequent seeks can temporarily limit history changes. */}
}
function status(state,message){
  $("state").dataset.state=state;text($("state"),message);$("reload").hidden=state!=="error";
}
function updateLocal(){
  scene.allowLocal(Boolean(exercise.values()));
  map.update(info,exercise.complete,colors);
}
function signal(){
  const t=clock(940+v.at*5),when=clock(940+v.restore*5);
  text($("time"),t);
  $("sample").value=v.at;
  const place=dot(tr("Reading"),(v.at+1)+" / 25",t);
  text($("sampleName"),place);
  const missing=stale(v.s,v.at);
  const state=v.restore===v.at?"restored":missing?"frozen":"full";
  const label=state==="restored"?"Restored":state==="frozen"?"Value frozen":"Signal received";
  text($("availability"),label);$("availability").dataset.state=state;
  const input=wavesDescription(place,label);
  $("sample").setAttribute("aria-valuetext",input);
  $("wave").setAttribute("aria-label",input);
  const extra=v.restore>=0;
  text($("restore"),extra?"Undo replacement":"Restore one reading");
  $("restore").setAttribute("aria-pressed",String(extra));
  $("restore").disabled=!runs||!extra&&!canRestore(v);
  const explanation=v.pair?dot(when,tr("The graph shows B. The red dots mark the frozen values A received at this time.")):
    extra?dot(when,tr("One measurement was restored. The other missing readings are still frozen.")):
    v.s==="full"?"All 25 readings are current. Choose a signal outage to try a single replacement.":
    v.b==="Local"||v.a==="Ridge"||v.b==="Ridge"?"Choose two neural networks to recalculate commands after changing a reading.":
    !missing?"Move the slider to the shaded interval to restore a single reading.":
    "Replace just this reading on all six channels. The two controllers will make new predictions and try again.";
  text($("explain"),explanation);
  if(runs)wave($("wave"),v,runs,colors);
}
function wavesDescription(place,label){
  if(!runs)return dot(place,tr(label));
  const values=["Fx","Fy","Fz","Tx","Ty","Tz"].map((name,i)=>
    name+" "+runs[v.pair?1:0].input[6*v.at+i].toFixed(2)+(i<3?" N":" N·mm"));
  const pool=runs.map((r,i)=>r.pooling?dot(i?"B":"A",tr("Pooling weight"),(r.pooling[v.at]*100).toFixed(1)+"%"):"");
  return dot(place,tr(label),...values,...pool);
}
function changeSample(j){
  if(!runs)return;
  scene.stop();v.at=j;
  if(v.frame>=940&&v.frame<=1060)scene.jump(940+5*v.at);
  signal();link();
}
function addCase(key){
    const b=document.createElement("button"),icon=document.createElement("span");
    icon.setAttribute("aria-hidden","true");
    b.dataset.case=key;
    for(let j=0;j<25;j++){
      const mark=document.createElement("i");
      if(stale(key,j))mark.className="drop";
      icon.append(mark);
    }
    b.append(icon,signals[key].label);
    if(extended(key))b.className="extra";
    b.onclick=()=>choose({s:key,restore:-1},false);
    $("cases").append(b);
}
function init(){
  for(const key of Object.keys(cases))addCase(key);
  for(const k of ["seed","tableSeed"]){
    option($(k),seeds);
    $(k).onchange=()=>choose({seed:Number($(k).value)},false);
  }
  $("opening").onclick=()=>choose({...opening},false);
  $("sample").oninput=()=>changeSample(Number($("sample").value));
  $("wave").onclick=e=>changeSample(readingAt(e));
  $("wave").onpointermove=e=>{if(e.buttons===1)changeSample(readingAt(e));};
  $("show").onclick=()=>{scene.jump(940+5*v.at);reopen();};
  $("restore").onclick=()=>{
    const restore=v.restore>=0?-1:v.at;
    choose({restore,frame:2000,zoom:false},window.innerWidth<=1050);
  };
  $("reload").onclick=()=>location.reload();
  $("link").onclick=async()=>{
    if(v.b==="Local")return;
    scene.stop();link();
    const url=target(v).href;
    try{
      await navigator.clipboard.writeText(url);text($("link"),"Copied");
      setTimeout(()=>text($("link"),"Copy view link"),1600);
    }catch{window.prompt(tr("Copy view link"),url);}
  };
  for(const k of ["csv","json"])$(k).onclick=()=>{
    scene.stop();link();download(k,record(v,info,runs,refs,verified));
  };
  $("figure").onclick=()=>{
    scene.stop();scene.paint();link();figure(v,scene.sides,runs,colors,verified);
  };
  window.addEventListener("moss:display",()=>{
    colors=palette();scene.refresh();state();exercise.draw();measurements(v,runs,refs);link();
  });
  window.addEventListener("resize",()=>{scene.refresh();signal();map.draw();curve(info,colors);});
}
function state(){
  const extra=$("cases").querySelector(".extra");
  if(extra&&extra.dataset.case!==v.s)extra.remove();
  if(extended(v.s)&&!$("cases").querySelector(".extra"))addCase(v.s);
  for(const button of $("cases").children)button.setAttribute("aria-pressed",String(button.dataset.case===v.s));
  $("seed").value=$("tableSeed").value=v.seed;
  updateLocal();scores(info);signal();curve(info,colors);repair(info);
  for(const [i,side] of scene.sides.entries())text(side.condition,v.pair?i?"Restored":"Frozen":"");
  $("link").disabled=v.b==="Local";
  $("link").title=v.b==="Local"?tr("Local commands are excluded from share links."):"";
  text($("brief"),v.b==="Local"?"Local commands are excluded from share links.":
    v.pair?"Same model, same placement. Only B gets one fresh reading during the final 50 ms.":
    v.restore>=0?"Both robots received one original reading during the outage. The rankings below still use the frozen input.":
    extended(v.s)?"These two models trained with short outages. The duration scan keeps the same starting position.":
    v.s==="full"?"Start with intact readings. Then freeze a stretch of the wrist signal without moving the plug.":
    v.a==="Attention"&&v.b==="AttentionBurst"?
      "Both use transformers. Only B trained with simulated outages. Can it seat the plug when the signal freezes?":
      "Both robots feel the same contact. Which one can still seat the plug when the readings stop updating?");
}
async function choose(next={},show=false){
  if(next.s&&next.s!==v.s){
    if(!Object.hasOwn(next,"at"))next.at=Math.min(24,signals[next.s].start+3);
    if(!Object.hasOwn(next,"restore"))next.restore=-1;
    if(!Object.hasOwn(next,"scanMs")&&next.s!=="middle")next.scanMs=signals[next.s].length*10;
    exercise.sync(extended(next.s)?"tail":next.s);
  }
  v={...v,...next};
  v.pair=v.pair&&comparable(v);
  if(extended(v.s)){
    if(!augmented.includes(v.a))v.a=augmented[0];
    if(!augmented.includes(v.b))v.b=augmented[1];
  }
  if(show){v.frame=2000;v.zoom=false;}
  if(!exercise.values()&&v.b==="Local")v.b="Ridge";
  const token=++version,current={...v};
  runs=refs=null;verified=false;
  scene.loading();state();measurements(v,null,null);link();
  if(show)reopen();
  if(!info)return;
  status("loading","Replaying in MuJoCo…");
  const [archived,live]=await Promise.allSettled([
    rows(current,info.meta),
    commands(current,info,exercise.values()).then(cmd=>token===version?compute(current,identity(info),cmd):null),
    scene.setup(),
  ]);
  if(token!==version)return;
  if(archived.status==="fulfilled")refs=archived.value.originals;
  if(live.status==="fulfilled")runs=live.value;
  if(!runs){
    // Do not present the unmodified signal as the result of a restoration.
    if(v.restore>=0)refs=null;
    status("error",refs?"Replay unavailable. Showing final records.":"Replay unavailable. The grid shows archived outcomes.");
  }else if(!refs){
    status("error","Replayed without the archive check.");
  }else if(v.restore>=0){
    try{
      const targets=archived.value.restored;
      runs.forEach((run,i)=>{if(targets[i])verify(run.summary,targets[i]);});
      verified=targets.every(Boolean);
      if(verified)status("ready","Restored replay matches the study");
      else status("extra","Extra replay · one reading restored");
    }catch{status("mismatch","Replay differs from the archive. Measurements show the new result.");}
  }else{
    try{
      runs.forEach((run,i)=>{if(refs[i])verify(run.summary,refs[i]);});
      verified=v.b!=="Local";
      status("ready",verified?"Both replays match the archive":"Local replay · reference A verified");
    }catch{status("mismatch","Replay differs from the archive. Measurements show the new result.");}
  }
  scene.visible(runs,refs);measurements(v,runs,refs);signal();link();
}
async function start(){
  init();await choose();
  try{
    info=await load();exercise.connect(info);
    await choose();
    const hash=location.hash.slice(1);
    if(hash&&$(hash)&&scrollY<40)$(hash).scrollIntoView();
  }catch(error){
    console.error(error);status("error","Could not load the study. Reload to try again.");
  }
}
start();
