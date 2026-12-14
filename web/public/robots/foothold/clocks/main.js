import {asset} from "../../g1/assets.js";
import {code,terrainName,causes,outcomes,nDraws,nSites} from "../protocol.js";
import {readStudy} from "../resources.js";
import {download} from "../record.js";
import {replay} from "../engine.js";
import {tr,dot,palette,prepare,contactPlot} from "../plots.js";
import {$,text,one,options,twin,point,pressed} from "../widgets.js";
import {study,periods,order,times,speeds,spans,metrics,setting,opening,drift,counter,parsed,query,
  snap,stride,rowOf,nativeWindow,prepareStudy,record,clockCSV,request} from "./study.js";
import {population} from "./pairs.js";
import {weightPanel} from "./weight-panel.js";
import {loadMap} from "./loads.js";
import {precision} from "./precision.js";
import {exception} from "./exception.js";
import {inset,bounds,toTime,graph,poster} from "./scope.js";

const seq=v=>[v.a,v.b,v.site,v.d].join("/");
const fmt=(n,digits=2)=>n.toLocaleString("en-US",{maximumFractionDigits:digits});
const modes=v=>[v.a,v.b];
const stat=(k,v)=>[k,v].join(" ");
const set=(key,value)=>{$(key).value=String(value);};
const fetchData=async()=>{
  const response=await fetch(new URL("data/summary.json",import.meta.url));
  if(!response.ok)throw new Error("Missing timing report");
  const info=await response.json();
  const [data,binary]=await Promise.all([readStudy(),asset("../foothold/clocks/data/windows.bin.gz",info.historySha256)]);
  return prepareStudy(data,info,new Uint8Array(binary));
};
async function setup(){
  $("reload").onclick=()=>location.reload();
  const data=await fetchData(),run=replay(data,request);
  let v=parsed(new URLSearchParams(location.search)),p=palette(),generation=0;
  let runs,problem=false,rigs,planOnly=false,animation=0,origin=0,begin=0;
  const sides=twin("side",$("twins")).map((el,i)=>{
    const parts={el};
    for(const k of ["period","outcome","robot","diagram","stamp","clockTag","footprint","pointsLabel","annotation",
      "area","travel","normal","pitch","momentLabel","supported","reason","warning"])parts[k]=one(el,"."+k);
    text(one(el,".tag"),i?"B":"A");
    parts.period.id=i?"b":"a";
    return parts;
  });
  const samples=population(data,()=>v,choose);
  const weights=weightPanel(data,choose,current);
  const loads=loadMap(data,()=>v,choose);
  const probe=precision(data,()=>v,current,share);
  const diagnostic=exception(data,run,()=>v,choose,current,share);
  function current(){
    const u=new URL(location.href),q=query(v);
    q.set("lang",document.documentElement.lang);q.set("theme",document.documentElement.dataset.theme);
    u.search=q.toString();
    return u;
  }
  function share(stage=false){
    const next=current();
    if(stage)next.hash="stage";
    if(location.href===next.href)return;
    try{history.replaceState(null,"",next);}catch{/* Copy always uses current(). */}
  }
  function menu(){
    options("draw",Array.from({length:nDraws},(_,i)=>i));
    options("rate",speeds,x=>x+"×");
    options("metric",Object.keys(metrics),x=>metrics[x]);
    options("span",Object.keys(spans),x=>spans[x]);
    for(const [i,k] of ["a","b"].entries()){
      options(k,order,setting);
      $(k).setAttribute("aria-label",["A","B"][i]+" · "+tr("Step / control"));
    }
  }
  const extent=()=>bounds(v.span,runs);
  function notice(){
    const label=problem?"Replay unavailable. You can still explore all recorded support checks.":
      !runs?"Running both drops…":planOnly?"3D unavailable. Showing contact planes.":
      runs.every((r,i)=>nativeWindow(data,modes(v)[i],rowOf(v)).every((f,j)=>f===r.windows[j]))?
        "42 checks matched":"Replay differs";
    text("state",label);
    $("state").dataset.state=problem?"error":label==="Replay differs"?"mismatch":"ready";
    $("reload").hidden=!problem;
  }
  function verdict(el,mode,observed){
    const native=nativeWindow(data,mode,rowOf(v));
    const passes=native.filter(f=>!f).length;
    const level=v.rule==="time"?native[times.indexOf(v.value)]:Number(passes<v.value);
    el.warning.hidden=!observed||observed.every((f,j)=>f===native[j]);
    if(!el.warning.hidden){
      const differs=observed.reduce((s,f,j)=>s+Number(f!==native[j]),0);
      text(el.warning,dot(tr("Recorded verdict above"),tr("Browser at 600 ms"),tr(outcomes[code(observed[20])]),
        tr("Different checks")+" "+differs+" / 21"));
    }
    el.outcome.dataset.code=String(level?1:0);
    text(el.outcome,v.rule==="time"?dot(v.value+" ms",tr(outcomes[code(level)])):
      dot("≥ "+v.value+" / 21",tr(level?"Outside limits":"Supported")));
    text(el.supported,dot(tr("Supported"),passes+" / 21"));
    text(el.momentLabel,v.rule==="time"?tr("Single check"):tr("Minimum checks passed"));
    if(v.rule==="votes"){
      text(el.reason,passes===21?"All 21 checks passed.":passes>0?
        "The result changes within the last 40 ms.":"None of the 21 checks passed.");
    }else{
      const failed=causes.filter((_,j)=>level&(1<<j)).map(x=>tr(x));
      text(el.reason,failed.length?dot(...failed):"All seven limits met at this instant.");
    }
  }
  function lead(){
    if(seq(v)===seq(opening))return "At 598 ms both feet pass. Two milliseconds later, A loses its support triangle.";
    if(seq(v)===seq(counter))return "Here the faster controller loses the support triangle at the final check.";
    if(seq(v)===seq(drift))return "A travels more than 40 mm after contact. B stays within the limit.";
    const [[s,a],[t,b]]=modes(v).map(k=>periods[k]);
    return s===t?"Same physics step and load. Watch what changes when the controller updates at a different rate.":
      a===b?"The controller updates every 2 ms. Only the solver step differs.":
        "Both the solver and controller intervals change. Try keeping one fixed in the timing matrix.";
  }
  function render(){
    const pos=data.positions[v.site],g=data.terrains[pos.terrain];
    const [lo,hi]=extent(),t=v.ms;
    $("scrub").min=lo;$("scrub").max=hi;$("scrub").step=stride(v);set("scrub",t);
    $("clock").value=t+" ms";
    $("quick").style.setProperty("--elapsed",(t-lo)/(hi-lo)*100+"%");
    const is3D=v.view==="motion"&&!planOnly;
    $("orbit").hidden=!is3D;
    for(const [i,e] of sides.entries()){
      e.robot.hidden=!is3D;e.diagram.hidden=is3D;
      e.robot.style.visibility=rigs&&runs?"visible":"hidden";
      const [us,fb]=periods[modes(v)[i]];
      const j=t*1000/us,trace=runs?.[i].trace,f=trace?.[j];
      text(e.stamp,t+" ms");
      text(e.clockTag,stat(1000000/fb,"Hz"));
      if(!f){
        if(!is3D)prepare(e.diagram);
        prepare(e.footprint);
        for(const key of ["pointsLabel","normal","area","pitch","travel","annotation"])text(e[key],"—");
        continue;
      }
      if(is3D)rigs?.[i].render(trace,j,g,v,p.light);
      else contactPlot(prepare(e.diagram),{g,positions:[pos,pos]},i,trace,j,p);
      inset(prepare(e.footprint),f,pos.yaw,p.side[i],p);
      text(e.pointsLabel,stat(tr("Contacts"),f.points.length));
      text(e.annotation,t*1000%fb===0?"Update":"Hold command");
      text(e.area,stat(fmt(f.area*1e6,f.area>1e-5?1:3),"mm²"));
      text(e.travel,stat((f.slideM*1000).toFixed(2),"mm"));
      text(e.normal,stat(fmt(f.normalN,1),"N"));
      text(e.pitch,stat(f.command[0].toFixed(3),"N·m"));
    }
    samples.tick(t);
    graph(prepare($("history")),v,runs,p);
    $("back").disabled=!runs||v.ms<=lo;$("next").disabled=!runs||v.ms>=hi;
  }
  function button(){
    const title=animation?"Pause":v.ms===extent()[1]?"Replay":"Play";
    text("play",title);$("quick").setAttribute("aria-label",tr(title));$("quick").title=tr(title);
    $("quick").dataset.playing=String(Boolean(animation));
  }
  function enabled(){
    for(const id of ["play","quick","scrub","csv","json","figure","commands"])$(id).disabled=!runs;
    $("figure").disabled=!runs||(v.view==="motion"&&!rigs&&!planOnly);
    notice();button();
  }
  function refresh(){
    if(planOnly)v.view="contact";
    const [lo,hi]=extent();
    if(runs&&(v.ms<lo||v.ms>hi))v.span="whole";
    for(const k of ["a","b","rate","metric","site","span","view"])set(k,v[k]);
    set("draw",v.d);
    const pos=data.positions[v.site],[mass,mu,r,dir]=data.spec.draws[v.d];
    text("which",dot(tr(terrainName[pos.terrain]),pos.yaw+"°"));
    text("load",dot(mass.toFixed(1)+" kg","μ "+mu.toFixed(2),(mass*r*9.81).toFixed(1)+" N",Math.round(dir*180/Math.PI)+"°"));
    text("lead",lead());
    for(const [preset,id] of [[opening,"intro"],[counter,"reverse"],[drift,"slip"]])pressed($(id),seq(v)===seq(preset));
    for(const [i,mode] of modes(v).entries())verdict(sides[i],mode,runs?.[i].windows);
    samples.show(v,p);weights(v);loads.show(v);diagnostic.show();probe.show();enabled();render();
    const rect=one(sides[0].el,".picture").getBoundingClientRect();
    $("quick").style.top=(rect.y+rect.height/2-$("twins").getBoundingClientRect().y)+"px";
  }
  async function compute(){
    const id=++generation;
    runs=null;problem=false;refresh();
    try{
      const result=await run(v);
      if(generation!==id)return;
      runs=result;
    }catch{
      if(generation!==id)return;
      problem=true;
    }
    if(runs&&v.span==="touch"&&(v.ms<extent()[0]||v.ms>extent()[1]))v.ms=extent()[0];
    refresh();share();
  }
  function stop(){
    cancelAnimationFrame(animation);animation=0;button();
  }
  function choose(change,stage=false){
    stop();
    const old=seq(v);
    v=parsed(query({...v,...change}));
    if(v.terrain!=="all"&&data.positions[v.site].terrain!==v.terrain)v.terrain="all";
    if(old!==seq(v)||problem)compute();else refresh();
    share(stage);
    if(stage)$("stage").scrollIntoView({block:"start"});
  }
  function seek(t){
    stop();
    const [lo,hi]=extent();
    v.ms=snap(v,Math.min(hi,Math.max(lo,t)));render();button();share();
  }
  function frame(now){
    const end=extent()[1];
    const t=snap(v,Math.min(end,begin+(now-origin)*v.rate));
    if(v.ms!==t){v.ms=t;render();}
    if(t>=end){stop();share();}
    else animation=requestAnimationFrame(frame);
  }
  function play(){
    if(!runs)return;
    if(animation){stop();share();return;}
    const [lo,hi]=extent();
    origin=performance.now();begin=v.ms>=hi?lo:v.ms;
    animation=requestAnimationFrame(frame);button();
  }
  $("intro").onclick=()=>choose(opening);
  $("reverse").onclick=()=>choose(counter);
  $("slip").onclick=()=>choose(drift);
  $("link").onclick=async()=>{
    stop();share();
    try{
      await navigator.clipboard.writeText(current().href);
      text("link","Copied");setTimeout(()=>text("link","Copy view link"),1700);
    }catch{window.prompt(tr("Copy view link"),current().href);}
  };
  for(const [side,other] of [["a","b"],["b","a"]])$(side).onchange=()=>{
    const k=+$(side).value;
    choose({[side]:k,[other]:v[other]===k?v[side]:v[other]});
  };
  $("site").onchange=()=>{
    const x=$("site").valueAsNumber;
    if(Number.isInteger(x)&&x>=0&&x<nSites)choose({site:x});else set("site",v.site);
  };
  $("site").onkeydown=e=>{if(e.key==="Enter")$("site").blur();};
  $("draw").onchange=()=>choose({d:+$("draw").value});
  $("rate").onchange=()=>choose({rate:+$("rate").value});
  $("view").onchange=()=>choose({view:$("view").value});
  $("metric").onchange=()=>choose({metric:$("metric").value});
  $("span").onchange=()=>{
    const span=$("span").value,[start,end]=bounds(span,runs);
    choose({span,rate:span==="whole"?.125:.01,ms:span==="touch"?start:v.ms<start?end:v.ms});
  };
  $("commands").onclick=()=>choose({span:"tail",metric:"command",rate:.01,
    ms:v.ms<560||v.ms===600?598+Math.min(stride(v),2):v.ms});
  $("play").onclick=$("quick").onclick=play;
  $("scrub").oninput=()=>seek(+$("scrub").value);
  $("back").onclick=()=>seek(v.ms-stride(v));
  $("next").onclick=()=>seek(v.ms+stride(v));
  $("home").onclick=()=>choose({camera:null});
  $("history").onpointerdown=e=>{
    if(!runs)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    seek(toTime(e.currentTarget.clientWidth,point(e)[0],extent()));
  };
  $("history").onpointermove=e=>{
    if(runs&&e.currentTarget.hasPointerCapture(e.pointerId))seek(toTime(e.currentTarget.clientWidth,point(e)[0],extent()));
  };
  for(const k of ["figure","csv","json"])$(k).onclick=()=>{
    if(!runs)return;
    stop();render();share();
    const saved=record(data,v,runs);
    if(k==="figure")poster(v,p,sides.map(s=>s.robot.hidden?s.diagram:s.robot),saved);
    if(k==="csv")download("g1-clocks.csv",clockCSV(saved),"text/csv");
    if(k==="json")download("g1-clocks.json",JSON.stringify(saved),"application/json");
  };
  async function loadRig(){
    try{
      const {rig,drag,zoom}=await import("../rig.js");
      rigs=await Promise.all(sides.map((e,i)=>rig(e.robot,i)));
      for(const e of sides){
        drag(e.robot,camera=>{v.camera=camera;render();share();},()=>v.camera);
        e.robot.addEventListener("webglcontextlost",event=>{
          event.preventDefault();planOnly=true;$("view").options[0].disabled=true;refresh();share();
        });
      }
      $("minus").onclick=()=>choose({camera:zoom(v,.8)});
      $("plus").onclick=()=>choose({camera:zoom(v,1.25)});
    }catch{planOnly=true;$("view").options[0].disabled=true;}
    refresh();share();
  }
  if(v.terrain!=="all"&&data.positions[v.site].terrain!==v.terrain)v.terrain="all";
  $("work").hidden=false;
  menu();share();
  window.addEventListener("moss:display",()=>{p=palette();menu();refresh();share();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&animation){stop();share();}});
  document.addEventListener("keydown",e=>{
    if(e.target!==document.body||e.altKey||e.ctrlKey||e.metaKey)return;
    const rect=$("stage").getBoundingClientRect();
    if(rect.bottom<140||rect.top>innerHeight-140)return;
    if(e.code==="Space"){e.preventDefault();play();}
    if(runs&&["ArrowLeft","ArrowRight"].includes(e.code)){
      e.preventDefault();seek(v.ms+stride(v)*(e.code==="ArrowLeft"?-1:1));
    }
  });
  let pending;
  window.addEventListener("resize",()=>{
    cancelAnimationFrame(pending);pending=requestAnimationFrame(refresh);
  });
  await Promise.all([compute(),loadRig()]);
  const auditReady=diagnostic.start(),probeReady=probe.start();
  $("stage").dataset.loaded=study;
  const hash=location.hash.slice(1);
  if(["precision","check","reproduce"].includes(hash))await Promise.all([auditReady,probeReady]);
  if(["sample","grid","effect","weights","exception","precision","check","stage","reproduce"].includes(hash))$(hash).scrollIntoView();
}
setup().catch(error=>{
  console.error(error);
  $("reload").hidden=false;$("state").dataset.state="error";
  text("state","Unable to load the study. Please reload.");
});
