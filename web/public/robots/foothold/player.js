import {code,outcomes,causes} from "./protocol.js";
import {tr,percent,dot,locationText,prepare,history,timeAt,contactPlot,scanPlot} from "./plots.js";
import {$,twin,one,text,point} from "./widgets.js";
import {count,policy} from "./panels.js";

const actions=["play","quick","contact","maximum","figure","csv","json","scrub"];
export function player(read,choose,share){
  const nodes=twin("side",$("twins")).map((el,i)=>{
    const elements={el};
    for(const cls of ["name","outcome","robot","diagram","where","time","context","tip","slide","tilt","force","area","supported","reason"])
      elements[cls]=one(el,"."+cls);
    text(one(el,".tag"),i?"B":"A");
    return elements;
  });
  let rigs,rigFailed=false,episode,details,palette,animation=0,start,at,fresh=true;
  const disabled=state=>actions.forEach(k=>$(k).disabled=state);
  const round=(v,ms)=>Math.max(0,Math.min(600,Math.round(ms/interval(v))*interval(v)));
  const interval=v=>v.mode==="step"||v.us===2000?2:1;
  const index=(i,v)=>v.ms*1000/details.pair[i].us;
  function render(){
    const v=read();
    $("clock").value=v.ms+" ms";
    $("scrub").step=interval(v);
    $("scrub").value=v.ms;
    $("quick").style.setProperty("--elapsed",v.ms/6+"%");
    $("orbit").hidden=v.view!=="motion"||rigFailed;
    text("legend",v.view==="sensor"?"This is the static height patch at release. The measured motion continues on the timeline.":
      v.view==="contact"||rigFailed?"The solid outline is the moving sole. Red points define the largest horizontal contact triangle.":
      "The mass marker follows the load. Yellow shows the horizontal force. Red dots mark contacts.");
    for(const [i,el] of nodes.entries()){
      const is3D=v.view==="motion"&&!rigFailed;
      el.robot.hidden=!is3D;el.diagram.hidden=is3D;
      const trace=episode?.[i]?.trace;
      const j=trace?Math.round(index(i,v)):0,f=trace?.[j];
      text(el.time,v.view==="sensor"?tr("At release"):v.ms+" ms");
      if(v.view==="sensor")scanPlot(prepare(el.diagram),details,i,palette);
      if(f){
        if(is3D)rigs?.[i]?.render(trace,j,details.g,v,palette.light);
        else if(v.view!=="sensor")contactPlot(prepare(el.diagram),details,i,trace,j,palette);
        const state=episode[i].summary.firstS<0||f.time<episode[i].summary.firstS?"In the air":f.points.length?"In contact":"No contact";
        text(el.context,v.view==="sensor"?v.pitch+" mm":tr(state));
        text(el.tip,v.view==="sensor"?String(details.scans[i].points.length):tr("Contacts")+" "+f.points.length);
        text(el.slide,(f.endSlideM*1000).toFixed(1)+" mm");
        text(el.tilt,(f.tilt*180/Math.PI).toFixed(1)+"°");
        text(el.force,f.normalN.toFixed(f.normalN>=10000?0:1)+" N");
        text(el.area,(f.area*1e6).toFixed(0)+" mm²");
      }else{
        for(const k of ["slide","tilt","force","area","context","tip"])text(el[k],"—");
        if(!is3D&&v.view!=="sensor")prepare(el.diagram);
      }
      el.robot.style.visibility=episode&&rigs?"visible":"hidden";
    }
    history(prepare($("history")),v,episode,palette);
  }
  function label(running){
    const message=running?"Pause":fresh||read().ms===600?"Replay drop":"Play";
    text("play",message);
    $("quick").dataset.playing=String(running);
    $("quick").setAttribute("aria-label",tr(message));
    $("quick").title=tr(message);
  }
  function stop(){
    if(animation){cancelAnimationFrame(animation);animation=0;}
    label(false);
  }
  function seek(ms,update=true){
    const v=read();
    fresh=false;
    v.ms=round(v,ms);
    render();
    if(update){stop();share();}
  }
  function frame(clock){
    const current=at+(clock-start)*read().rate;
    if(current>=600){seek(600);return;}
    const ms=round(read(),current);
    if(ms!==read().ms)seek(ms,false);
    animation=requestAnimationFrame(frame);
  }
  function play(){
    if(!episode)return;
    if(animation){stop();share();return;}
    start=performance.now();at=read().ms===600||fresh?0:read().ms;
    fresh=false;
    label(true);
    animation=requestAnimationFrame(frame);
  }
  function update(f,p,runs,reason=""){
    if(runs!==episode)fresh=read().ms===510;
    episode=runs;details=f;palette=p;
    const v=read();
    if((rigFailed&&v.view==="motion")||reason&&v.view!=="sensor"){
      v.view=reason?"sensor":"contact";
      $("view").value=v.view;
      share();
    }
    const shared=f.draws[v.d];
    const all=[f.first,f.second];
    disabled(!runs);
    label(Boolean(animation));
    $("contact").disabled=!runs||!runs.some(r=>r.summary.firstS>=0);
    for(const [i,el] of nodes.entries()){
      const cfg=f.pair[i],flag=shared[i],out=code(flag);
      text(el.name,dot(policy(cfg),cfg.us/1000+"\u00a0ms"));
      text(el.where,locationText(f.positions[i]));
      text(el.outcome,dot("600 ms",tr(outcomes[out])));
      el.outcome.dataset.code=out;
      el.outcome.title=tr("Final outcome at 600 ms");
      const holds=all[i][0];
      text(el.supported,dot(count(holds),percent(holds/48)));
      one(el.el,".bar i").style.width=holds*100/48+"%";
      const causesHere=causes.filter((_,j)=>flag&(1<<j)).map(tr);
      text(el.reason,flag?causesHere.join("  ·  "):"Passed all seven checks at 600 ms.");
    }
    let state=!runs?"pending":runs.every(r=>r.verified)?"ready":"mismatch";
    if(reason)state="error";
    const statusText=reason||(state==="pending"?"Running both drops…":state==="mismatch"?
      "Replay differs from the recorded verdict. The labels show the native results.":rigFailed?
      (v.view==="sensor"?"3D unavailable. Showing sensor readings.":"3D unavailable. Showing the contact plane."):
      "Both replays match the archive");
    text("state",statusText);
    $("state").dataset.state=state;
    $("reload").hidden=state!=="error";
    const image=one(nodes[0].el,".picture");
    const mid=image.getBoundingClientRect().top-$("twins").getBoundingClientRect().top+image.clientHeight/2;
    $("quick").style.top=mid+"px";
    render();
  }
  async function scene(){
    try{
      const {rig,drag,zoom}=await import("./rig.js");
      rigs=await Promise.all(nodes.map((el,i)=>rig(el.robot,i)));
      for(const el of nodes){
        drag(el.robot,camera=>{read().camera=camera;render();share();},()=>read().camera);
        el.robot.addEventListener("webglcontextlost",e=>{
          e.preventDefault();rigFailed=true;
          $("view").options[0].disabled=true;
          if(details)update(details,palette,episode);
        });
      }
      $("minus").onclick=()=>choose({camera:zoom(read(),.8)});
      $("plus").onclick=()=>choose({camera:zoom(read(),1.25)});
    }catch{
      rigFailed=true;
      $("view").options[0].disabled=true;
    }
    return !rigFailed;
  }
  $("home").onclick=()=>choose({camera:null});
  $("play").onclick=play;
  $("quick").onclick=play;
  $("contact").onclick=()=>seek(1000*Math.min(...episode.map(r=>r.summary.firstS).filter(t=>t>=0)));
  $("maximum").onclick=()=>seek(1000*episode.reduce((a,b)=>a.summary.peakN>=b.summary.peakN?a:b).summary.peakS);
  $("scrub").oninput=e=>seek(Number(e.target.value));
  $("history").onpointerdown=e=>{
    if(!episode)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    seek(timeAt(e.currentTarget.clientWidth,point(e)[0]));
  };
  $("history").onpointermove=e=>{
    if(episode&&e.currentTarget.hasPointerCapture(e.pointerId))seek(timeAt(e.currentTarget.clientWidth,point(e)[0]));
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&animation){stop();share();}});
  return {scene,update,render,stop,play,images:()=>nodes.map(e=>e.robot.hidden?e.diagram:e.robot)};
}
