import {times as reviewTimes} from "./review.js";
import {mountReview} from "./review-ui.js";
import {lastSupportDifference} from "./support.js";
import {angles,impulses,durations,phases,parse,compareReplay} from "../balance/protocol.js";
import {parseSelection,fixtures,fallMs,tick,limits,query} from "../balance/selection.js";
import {createRunner} from "../balance/runner.js";
import {views,studios} from "../balance/studio.js";
import {pairs,hull} from "./pairs.js";
import {t} from "./labels.js";

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const v=parseSelection(params);
const review=["job","archive"].includes(params.get("review"))?params.get("review"):null;
if(review){
  Object.assign(v,{a:0,angle:247.5,j:24,width:100});
  if(!params.has("ms"))v.ms=864;
  document.body.dataset.reviewMode=review;
  $("audit").hidden=false;
}
v.mode="timing";v.window="all";v.a=Math.min(700,v.a);v.b=v.a+50;
const units={pelvisZ:"m",leftN:"N",rightN:"N",tiltDeg:"°",torque:"N·m",com:"m"};
v.metric=Object.hasOwn(units,params.get("metric"))?params.get("metric"):"pelvisZ";
const cards=["A","B"].map(side=>{
  const node=$("card").content.firstElementChild.cloneNode(true);
  document.querySelector(".twins").append(node);
  node.querySelector("b").textContent=side;
  return sel=>node.querySelector(sel);
});
const facts=cards.map(()=>{
  const node=document.createElement("div");
  node.className="stats";
  document.querySelector(".facts").append(node);
  return node;
});
const shown=["pelvisZ","leftN","rightN","torque","com","tiltDeg"];
const wide=matchMedia("(min-width:621px)");
const setup=document.querySelector(".setup");
const extraActions=document.querySelector("header .row");
function placeActions(){
  if(wide.matches)document.querySelector("header").append(extraActions);
  else document.querySelector(".timeline").after(extraActions);
}
setup.open=wide.matches;
placeActions();
wide.onchange=()=>{if(wide.matches)setup.open=true;placeActions();};
const share=[0,0];
const request=createRunner({diagnostics:true,onProgress(side,value){
  if(side>1)return;
  share[side]=value;waiting();
}});
const lo=-400;
let initializing,all=[],runs,base,stage,hi,first,frame,epoch,playing=false,busy=true,notice="loading",generation=0,fresh=!params.has("ms");
// The two stills show the pair and the moment that open without a link.
const opening={a:0,j:24,angle:90,width:100},openingMs=762;
function waiting(){
  const still=!runs&&Object.entries(opening).every(([k,n])=>v[k]===n)&&!v.orbit&&v.camera==="oblique"&&
    (!params.has("ms")||+params.get("ms")===openingMs);
  cards.forEach((card,k)=>{
    card(".robot").classList.toggle("still",still);
    card(".robot").classList.toggle("blank",!runs);
    // If the replay fails, the still stays and keeps its label.
    const failed=notice==="error";
    card(".wait").hidden=!busy||(failed&&!still);
    card("progress").hidden=failed;
    card(".wait span").textContent=failed?t("still"):(still?t("still")+" · ":"")+(share[k]?t("computing")+" "+Math.round(100*share[k])+"%":t("preparing"));
    if(share[k])card("progress").value=share[k];else card("progress").removeAttribute("value");
  });
}
function status(key){
  notice=key;$("status").textContent=t(key);
  $("pending").hidden=key!=="error";
  $("pending").textContent=t(key);
  waiting();
}
function link(){
  const q=query(v);
  if(review)q.set("review",review);
  if(review==="job"&&params.get("via")==="budget"){
    q.set("via","budget");q.set("budgetLimit",params.get("budgetLimit")==="7"?"7":"6");
  }
  q.set("lang",document.documentElement.lang);
  q.set("theme",document.documentElement.dataset.theme);
  const url=new URL(location.href);url.search=q;
  history.replaceState(null,"",url);
  if(["com","torque"].includes(v.metric))q.delete("metric");
  q.delete("review");q.delete("via");q.delete("budgetLimit");
  $("source").href="../balance/?"+q;
  return url.href;
}
function select(id,list,label){
  $(id).replaceChildren(...list.map(x=>new Option(label(x),x)));
  $(id).value=v[id];
}
let checkpoint=null,pauseAt=null;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const examples=document.querySelectorAll("[data-pair]");
for(const button of examples)button.onclick=()=>{
  const [angle,a]=button.dataset.pair.split("/").map(Number);
  Object.assign(v,{angle,a,j:24,width:100});
  load(false,true);
  window.scrollBy({top:document.querySelector(".examples").getBoundingClientRect().top-12,behavior:"instant"});
};
function checkpointControls(){
  for(const button of examples){
    const [angle,phase]=button.dataset.pair.split("/").map(Number);
    const pair=all.find(({a})=>a.phaseMs===phase&&a.directionDeg===angle&&a.impulseNs===24&&a.durationMs===100);
    button.disabled=!pair;
    const outcome=pair?t(pair.change===1?"loss":pair.change===-1?"gain":pair.a.fallTime===null?"neither":"bothFall"):"—";
    button.innerHTML=angle+"°<br>"+phase+"→"+(phase+50)+" ms<b>"+outcome+"</b>";
    button.setAttribute("aria-pressed",String(v.width===100&&v.j===24&&button.dataset.pair===v.angle+"/"+v.a));
  }
  const point=busy?null:checkpoint;
  $("watch").disabled=$("stance").disabled=!point;
  $("watch").textContent=t(pauseAt!==null?"pause":reduced.matches?"jump":"watch");
  document.querySelector(".examples").setAttribute("aria-label",t("choosePair"));
  $("stance").textContent="◆ "+t("stance")+(point?" +"+point.ms+" ms":"");
  const result=busy?"":t(first===null?"neither":runs[0].summary.fallTime===null?"loss":runs[1].summary.fallTime===null?"gain":"bothFall");
  $("explain").textContent=busy?t(notice==="error"?"error":"loadingPair"):notice==="mismatch"?t("mismatch"):result+" · "+(point?
    "◆ +"+point.ms+" ms · "+t("rule")+" · A "+t("mask"+point.masks[0])+" / B "+t("mask"+point.masks[1]):t("noStance"));
  for(const [name,icon,label,ms] of [["foot","◆","marker",point?.ms],["fall","▼","fall",busy?null:first]]){
    const pin=$(name+"Pin"),valid=ms!=null&&ms>=lo&&ms<=hi;
    pin.hidden=!valid;
    if(valid)pin.style.left=100*(ms-lo)/(hi-lo)+"%";
    $(name+"Key").textContent=icon+" "+t(label)+" "+(valid?"+"+ms+" ms":"—");
  }
}
function controls(){
  checkpointControls();
  if(!review)document.title=t("title")+" · Mossland Lab";
  for(const node of document.querySelectorAll("[data-t]"))if(!review||!["lead","title"].includes(node.dataset.t))node.textContent=t(node.dataset.t);
  select("angle",angles,x=>x+"°");
  select("width",durations,x=>x+" ms");
  select("a",phases.slice(0,-1),x=>x+" ms");
  select("j",impulses,x=>x+" N·s");
  select("camera",Object.keys(views),x=>t(x==="feet"?"feetView":x));
  select("metric",Object.keys(units),x=>t(x)+" · "+units[x]);
  select("rate",[.1,.25,.5,1],x=>x+"×");
  $("ghost").checked=v.ghost;
  $("force").textContent=1000*v.j/v.width+" N";
  $("setting").textContent=[v.angle+"°",v.j+" N·s",v.width+" ms","A "+v.a+" ms"].join(" · ");
  for(const node of facts)node.innerHTML=shown.map(key=>`<span>${t(key==="pelvisZ"?"height":key)}<strong>—</strong></span>`).join("");
  $("play").textContent=t(playing?"pause":"play");
  $("before").textContent=t("before");
  status(notice);
  const list=all.length?all.filter(({a})=>a.impulseNs===v.j&&a.directionDeg===v.angle&&a.durationMs===v.width):
    phases.slice(0,-1).map(phaseMs=>({a:{phaseMs}}));
  $("strip").replaceChildren(...list.map(({a,change})=>{
    const button=document.createElement("button");
    button.className=(change>0?"loss":change<0?"gain":"")+(a.phaseMs===v.a?" active":"");
    button.innerHTML=a.phaseMs+"<br>"+(change===undefined?"·":change>0?"↓":change<0?"↑":"=");
    button.disabled=change===undefined;
    button.setAttribute("aria-pressed",String(a.phaseMs===v.a));
    button.onclick=()=>{v.a=a.phaseMs;load();};
    return button;
  }));
  const count=n=>all.filter(p=>p.change===n).length;
  $("totals").innerHTML=!all.length?"&nbsp;":'<span style="color:var(--shaded)">↑ '+count(-1)+'</span><span style="color:var(--reference)">↓ '+count(1)+'</span><span>= '+count(0)+' '+t("same")+'</span>';
}
function measure(run,i,key){
  return key==="com"?run.probe.com[3*i+2]:key==="torque"?run.probe.torque[i]:run.series[key][i];
}
function graph(){
  const series=runs.map(run=>Array.from({length:(hi-lo)/2+1},(_,i)=>measure(run,tick(run,lo+2*i),v.metric)));
  const threshold=v.metric==="pelvisZ";
  scale();
  const min=Math.min(...series.flat(),threshold ? .5 : Infinity),max=Math.max(...series.flat(),threshold ? .5 : -Infinity);
  const x=m=>1000*(m-lo)/(hi-lo),y=n=>95-90*(n-min)/(max-min||1);
  const line=(a,b,c,d)=>`<line x1="${a}" x2="${b}" y1="${c}" y2="${d}" stroke="#fa7192" stroke-dasharray="5 4"/>`;
  $("graph").innerHTML=`<rect x="${x(0)}" width="${x(v.width)-x(0)}" height="100" fill="currentColor" opacity=".12"/>`+
    (checkpoint?'<rect x="'+x(checkpoint.begin)+'" width="'+(x(checkpoint.end)-x(checkpoint.begin))+'" height="100" fill="var(--shaded)" fill-opacity=".18" stroke="currentColor" stroke-dasharray="3 3"/>':"")+
    (threshold?line(0,1000,y(.5),y(.5)):"")+(first!=null?line(x(first),x(first),0,100):"")+
    series.map((s,k)=>`<polyline fill="none" stroke="var(--${k?"reference":"shaded"})" stroke-width="2" vector-effect="non-scaling-stroke" points="${s.map((n,i)=>x(lo+i*2).toFixed(2)+","+y(n).toFixed(2)).join(" ")}"/>`).join("");
  $("max").textContent=max.toFixed(2);$("min").textContent=min.toFixed(2);
}
function scale(){
  $("key").innerHTML='<b style="color:var(--shaded)">━ A</b> &nbsp; <b style="color:var(--reference)">━ B</b> &nbsp; ▥ ' +t("zero")+" · "+v.width+" ms"+(v.metric==="pelvisZ"?"   /   "+t("threshold")+" 0.50 m":"");
  $("end").textContent="+"+hi+" ms";
}
function clock(ms){
  v.ms=Math.max(lo,Math.min(hi,Math.round(ms/2)*2));
  $("time").textContent=(v.ms>0?"+":"")+v.ms+" ms";
  $("elapsed").textContent=(v.ms<0?"":t("since")+" ")+$("time").textContent;
  $("scrub").value=v.ms;
  if(review==="job"&&document.getElementById("proof").dataset.ms!==String(v.ms)){
    $("proof").dataset.ms=v.ms;
    for(const node of document.querySelectorAll("#proof [data-time]")){
      const current=+node.dataset.time===v.ms;
      if(node.hasAttribute("aria-current")!==current){
        if(current)node.setAttribute("aria-current","time");
        else node.removeAttribute("aria-current");
      }
    }
  }
  $("cursor").style.left=100*(v.ms-lo)/(hi-lo)+"%";
}
// Open 100 ms before the first fall of a pair, or 40 ms after its push.
function open(summaries,keep){
  const falls=summaries.map(fallMs).filter(n=>n!==null);
  first=falls.length?Math.min(...falls):null;
  if(!keep){v.ms=first===null?40:first-100;fresh=true;}
}
function map(card,run,i){
  const {contacts,com}=run.probe;
  const xy=(x,y)=>[(run.series.pelvisY[i]-y)*120,(run.series.pelvisX[i]-x)*120];
  const points=contacts[i].map(([x,y])=>xy(x,y));
  card(".map").style.opacity=points.length?"1":".8";
  card("polygon").setAttribute("points",hull(points).join(" "));
  card("g").innerHTML=points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.7" fill="currentColor"/>`).join("");
  const [x,y]=xy(com[3*i],com[3*i+1]);
  card(".map>circle").setAttribute("cx",x);
  card(".map>circle").setAttribute("cy",y);
}
function draw(ms){
  if(busy)return;
  clock(ms);
  $("stance").setAttribute("aria-pressed",String(v.ms===checkpoint?.ms));
  runs.forEach((run,k)=>{
    const i=tick(run,v.ms),card=cards[k];
    stage.panels[k].draw(run,base,i,v);
    map(card,run,i);
    ["leftN","rightN"].forEach((key,side)=>{
      const value=run.series[key][i],bar=card(".loads").children[side];
      bar.textContent=t(side?"rf":"lf")+"\n"+value.toFixed(1)+" N";
      bar.classList.toggle("loaded",value>20);
      bar.style.setProperty("--load",Math.min(100,100*value/600)+"%");
    });
    shown.forEach((key,n)=>{
      facts[k].children[n].lastChild.textContent=measure(run,i,key).toFixed(units[key]==="m"?3:1)+" "+units[key];
    });
  });
}
function match(){
  return all.find(({a})=>a.phaseMs===v.a&&a.durationMs===v.width&&a.impulseNs===v.j&&a.directionDeg===v.angle);
}
// The archive already holds both outcomes, so they appear before the replay.
function captions(){
  const found=match();
  cards.forEach((card,k)=>{
    card(".cap span").textContent=(k?v.b:v.a)+" ms";
    const ms=found&&fallMs(k?found.b:found.a);
    card(".cap strong").textContent=!found?"":ms===null?t("up"):t("down")+" +"+ms+" ms";
  });
}
function refresh(){
  controls();captions();
  if(busy)return;
  for(const panel of stage.panels)panel.theme(document.documentElement.dataset.theme==="light");
  graph();draw(v.ms);link();
}
$("stance").onclick=()=>seek(checkpoint.ms);
$("watch").onclick=()=>{
  if(pauseAt!==null)return seek(v.ms);
  if(reduced.matches)return seek(checkpoint.ms);
  seek(0);
  pauseAt=checkpoint.ms;
  $("play").click();
  checkpointControls();
};
function stop(){
  pauseAt=null;$("watch").textContent=t(reduced.matches?"jump":"watch");
  playing=false;cancelAnimationFrame(frame);$("play").textContent=t("play");
}
function seek(ms){
  if(busy)return;
  fresh=false;stop();draw(ms);link();
}
function playback(now){
  const ms=(now-epoch)*v.rate;
  if(pauseAt!==null&&ms>=pauseAt)return seek(pauseAt);
  if(ms>=hi)return seek(hi);
  draw(ms);frame=requestAnimationFrame(playback);
}
$("play").onclick=()=>{
  if(playing)return seek(v.ms);
  playing=true;$("play").textContent=t("pause");
  // A first press shows the whole push instead of the moment before the fall.
  epoch=performance.now()-(fresh||v.ms>=hi?lo:v.ms)/v.rate;
  fresh=false;
  frame=requestAnimationFrame(playback);
};
$("scrub").oninput=()=>seek(+$("scrub").value);
const plot=document.querySelector(".plot");
plot.onpointerdown=e=>{
  if(busy)return;
  plot.setPointerCapture(e.pointerId);
  seek(lo+(hi-lo)*(e.clientX-plot.getBoundingClientRect().left)/plot.clientWidth);
};
plot.onpointermove=e=>{
  if(plot.hasPointerCapture(e.pointerId))seek(lo+(hi-lo)*(e.clientX-plot.getBoundingClientRect().left)/plot.clientWidth);
};
$("zero").onclick=()=>seek(0);
$("before").onclick=()=>seek(first-100);
$("fall").onclick=()=>seek(first);
$("metric").onchange=()=>{v.metric=$("metric").value;if(!busy){graph();link();}};
$("rate").onchange=()=>{v.rate=+$("rate").value;seek(v.ms);};
$("camera").onchange=()=>{
  v.camera=$("camera").value;v.orbit=null;
  stage?.panels.forEach(panel=>panel.orient(views[v.camera]));seek(v.ms);
};
$("ghost").onchange=()=>{v.ghost=$("ghost").checked;seek(v.ms);};
$("share").onclick=async()=>{
  stop();const url=link();
  try{await navigator.clipboard.writeText(url);$("share").textContent=t("copied");setTimeout(()=>$("share").textContent=t("share"),1800);}
  catch{prompt(t("share"),url);}
};
$("export").onclick=()=>{
  const fields=["pelvisZ","leftN","rightN","tiltDeg","torque","com"];
  const rows=["phase_ms,direction_deg,impulse_Ns,duration_ms,relative_ms,pelvis_m,left_N,right_N,tilt_deg,max_abs_torque_Nm,com_z_m,com_x_m,com_y_m,foot_contacts"];
  for(const run of runs)for(let ms=lo;ms<=hi;ms+=2){
    const i=tick(run,ms);
    rows.push([run.summary.phaseMs,v.angle,v.j,v.width,ms,...fields.map(k=>measure(run,i,k)),...run.probe.com.slice(i*3,i*3+2),run.probe.contacts[i].length].join(","));
  }
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([rows.join("\n")+"\n"],{type:"text/csv"}));
  a.download="g1-"+[v.a,v.b,v.angle,v.j,v.width].join("-")+".csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
for(const id of ["a","j","width","angle"])$(id).onchange=()=>{v[id]=+$(id).value;load();};
$("next").onclick=()=>{
  const i=all.findIndex(({a})=>a.phaseMs===v.a&&a.directionDeg===v.angle&&a.impulseNs===v.j&&a.durationMs===v.width);
  const {a}=all.slice(i+1).concat(all).find(p=>p.change);
  Object.assign(v,{a:a.phaseMs,width:a.durationMs,angle:a.directionDeg,j:a.impulseNs});
  load();
};
function fail(){
  stop();status("error");checkpointControls();audit?.fail();
}
async function load(initial=false,example=false){
  const id=++generation;
  const keep=initial&&(review||params.has("ms"));
  stop();$("stance").setAttribute("aria-pressed","false");busy=true;v.b=v.a+50;hi=limits(v)[1]-2;
  for(const name of ["play","scrub","zero","before","fall","export","next","share","ghost"])$(name).disabled=true;
  for(const bar of document.querySelectorAll(".loads span")){
    bar.textContent="—";bar.classList.remove("loaded");bar.style.setProperty("--load","0%");
  }
  share.fill(0);status("loading");controls();captions();document.querySelector("main").setAttribute("aria-busy","true");
  Object.assign($("scrub"),{min:lo,max:hi});scale();
  try{
    if(!all.length)return;
    const conditions=fixtures(v),expected=match();
    open([expected.a,expected.b],keep);clock(v.ms);
    const result=await request(...conditions,{baseline:v.ghost});
    if(!result||id!==generation)return;
    stage=await (initializing??=studios(cards.map(card=>card(".robot")),result.geometry,pos=>{v.orbit=pos;link();},fail));
    if(id!==generation)return;
    runs=[result.a,result.b];base=result.reference??base;
    stage.panels.forEach(panel=>panel.orient(v.orbit??views[v.camera]));
    status(compareReplay(runs[0].summary,expected.a)&&compareReplay(runs[1].summary,expected.b)?"verified":"mismatch");
    open(runs.map(r=>r.summary),keep);
    checkpoint=notice!=="verified"?null:lastSupportDifference(runs,tick,v.width,Math.min(first??hi+2,hi+2));
    if(example&&checkpoint)v.ms=checkpoint.ms;
    if(!stage.surface)v.ghost=false;
    for(const name of ["play","scrub","zero","export","next","share"])$(name).disabled=false;
    $("before").disabled=$("fall").disabled=first===null||first>hi;
    busy=false;waiting();document.querySelector("main").removeAttribute("aria-busy");refresh();
    audit?.ready(runs,expected);
    // The level walk is only needed for the overlay. It runs after the pair.
    if(!base)base=(await request(...conditions).catch(()=>null))?.reference;
    if(id===generation)$("ghost").disabled=!stage.surface||!base;
  }catch(e){if(id===generation){console.error(e);fail();}}
}
reduced.addEventListener("change",()=>{if(pauseAt!==null)seek(v.ms);checkpointControls();});
window.addEventListener("moss:display",refresh);
controls();
// Use the same simulated poses as the interactive cameras. The contact sheet never
// substitutes a screenshot or a submitted claim for a locally reproduced run.
let sheet=[],sheetTheme;
function frameStrip(){
  const theme=document.documentElement.dataset.theme;
  if(sheetTheme===theme)return sheet;
  if(!stage||!runs||busy||review!=="job")return [];
  const frames=[];
  try{
    for(const panel of stage.panels)panel.orient(views.oblique);
    for(const ms of reviewTimes){
      const frame=document.createElement("canvas");
      frame.width=384;frame.height=192;
      frame.setAttribute("aria-hidden","true");
      const ctx=frame.getContext("2d");
      if(!ctx)return [];
      for(const [k,panel] of stage.panels.entries()){
        const run=runs[k],src=cards[k](".robot canvas");
        panel.draw(run,null,tick(run,ms),{ghost:false,camera:"oblique"});
        if(!src||!src.width||!src.height)return [];
        const w=Math.min(src.width,src.height),width=192*w/src.height;
        ctx.drawImage(src,(src.width-w)/2,0,w,src.height,192*k+(192-width)/2,0,width,192);
      }
      frames.push(frame);
    }
    sheet=frames;
    sheetTheme=theme;
    return sheet;
  }finally{
    for(const panel of stage.panels)panel.orient(v.orbit??views[v.camera]);
    draw(v.ms);
  }
}
const audit=mountReview(review,seek,frameStrip);
$("next").disabled=true;
$("share").disabled=true;
try{
  const response=await fetch("../balance/sweep.csv");
  all=pairs(parse(await response.text()));
  await load(true);
}catch(e){console.error(e);fail();}
