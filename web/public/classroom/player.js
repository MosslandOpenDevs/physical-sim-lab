import {key,presets,lastMs,stepMs,csv} from "../robots/landing-grid/protocol.js";
import {Solver} from "../robots/landing-grid/pool.js";
import {controller,preset,checkpoint} from "./lesson.js";
import {read,eventTime,pairedChart} from "./charts.js";
import {el,part,ms,label,condition,text} from "./ui.js";

export function player(v,updateURL,changed){
  let model,reference,view,cacheKey="",pair=null;
  let generation=0,frame=0,current=0,startTime=0,started=0,revealed=false,end=lastMs;
  const workers=[],controls=["play","time","rate","back","forward"];
  const live=()=>v.stage>0||revealed;
  const ready=()=>!!pair&&live();
  const name=()=>v.stage===0?"B":"C";
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;text("play","Play");
  }
  const state=()=>[v.stage===0?"B":v.gain,key(v)].join("/");
  const camera=ok=>{for(const id of ["out","in","reset-camera"])el(id).disabled=!ok;};
  function problem(msg){
    view?.dispose();view=null;
    camera(false);el("scene").classList.add("fallback");el("robots").hidden=true;
    el("loading").hidden=false;text("loading",msg);
  }
  function header(){
    text("condition",condition(v));
    el("labels").replaceChildren(...[["A","Reference PD"],[name(),v.stage===0?"Damped PD":"Hip gain"]].map(([letter,what],i)=>{
      const div=part("div"),tag=part("span");
      tag.append(part("span",what));
      if(i&&v.stage!==0)tag.append(" "+v.gain);
      div.append(part("b",letter),tag);
      return div;
    }));
  }
  function marker(){
    if(!pair?.[0].trace)return;
    const i=current/stepMs;
    el("live").replaceChildren(...pair.map(({trace})=>{
      const box=part("div");
      box.append(part("span",read(trace,i,"height").toFixed(1)+" cm"),
        part("span",read(trace,i,"tilt").toFixed(1)+"°"),part("b",read(trace,i,"feet")+" / 4"));
      return box;
    }));
  }
  function plot(){
    if(!ready()||!pair[0].trace)return;
    const signal=el("signal").value;
    pairedChart(pair,v,signal,end);
  }
  function seek(at,write=true){
    current=Math.max(0,Math.min(lastMs,Math.round(at/stepMs)*stepMs));
    v.ms=current;
    if(current>end){end=lastMs;el("range").setAttribute("aria-pressed","false");}
    el("time").value=current;
    text("clock",ms(current));
    el("back").disabled=current===0||!ready()||!pair?.[0].trace;
    el("forward").disabled=current===lastMs||!ready()||!pair?.[0].trace;
    if(pair?.[0].trace){view?.seek(current);marker();plot();}
    if(write)updateURL();
  }
  function play(){
    if(!ready()||!pair[0].trace)return;
    if(frame){stop();updateURL();return;}
    if(current>=lastMs)seek(0);
    startTime=performance.now();started=current;
    text("play","Pause");
    function draw(time){
      seek(started+(time-startTime)*Number(el("rate").value),false);
      if(current>=lastMs){stop();updateURL();}
      else frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  function annotations(){
    const seen=ready(),active=!!pair?.[0].trace&&seen;
    controls.forEach(id=>el(id).disabled=!active);
    el("predict-hint").hidden=live();
    el("history").hidden=!active;
    el("result").hidden=!seen;
    el("pointers").hidden=!seen;
    const margin=el("margin-callout");
    margin.replaceChildren();margin.hidden=true;
    if(!seen)return;
    el("result").replaceChildren();
    el("events").replaceChildren();
    const titles=["A",name()];
    for(const [i,{row:r}] of pair.entries()){
      const box=part("div"),at=r.nonFootMs??r.stableMs;
      box.append(part("b",titles[i]),part("span",label(r)),part("strong",ms(at)));
      el("result").append(box);
      if(r.nonFootMs!==null){
        const info=part("div");
        const num=(r.firstGapMm>0?"+":"")+r.firstGapMm.toFixed(6);
        info.append(part("b",titles[i]+" · "+r.firstBody),"  ·  ",part("span","Gap at the first non-foot contact"),"  "+num+" mm");
        margin.append(info);margin.hidden=false;
      }
      if(at!==null){
        const button=part("button");button.append(part("b",titles[i]),part("span",label(r))," "+ms(at));
        button.onclick=()=>{stop();seek(at);};
        el("events").append(button);
      }
    }
    if(!margin.hidden)margin.append(part("span","The model flags gaps below 1 mm. A positive gap can still disqualify a landing."));
    if(active){
      const [left,right]=pair.map(o=>o.row.firstFootMs);
      if(left!==null&&left===right){
        const foot=part("button");
        foot.append(part("span","First foot")," "+ms(left));
        foot.onclick=()=>{stop();seek(left);};
        el("events").prepend(foot);
      }
      const fresh=part("button","Release");
      fresh.onclick=()=>{stop();seek(0);};el("events").prepend(fresh);
    }
  }
  async function render(jump=false){
    if(!reference)return;
    stop();header();
    const now=state(),id=++generation;
    if(now!==cacheKey||!pair){
      pair=null;cacheKey="";
      workers.forEach(w=>w.close());workers.length=0;
      el("live").replaceChildren();annotations();changed(null);
      if(model&&view){text("loading","Recomputing both drops…");el("loading").hidden=false;}
      const i=key(v),right=v.stage===0?"damped":preset(v.gain);
      try{
        if(!model)throw Error("No model");
        const next=await Promise.all([presets.reference,v.stage===0?presets.damped:controller(v.gain)].map(entry=>{
          const w=new Solver(model);
          workers.push(w);return w.solve(i,entry,true);
        }));
        if(id!==generation)return;
        if(csv([next[0].row])!==csv([reference.reference.table.get(i)])||
          right&&csv([next[1].row])!==csv([reference[right].table.get(i)]))throw Error("Unverified results");
        pair=next;cacheKey=now;
        if(view){
          view.set(pair,v.baseCm,v.ms);
          el("loading").hidden=true;
        }
      }catch(error){
        if(id!==generation||error?.name==="AbortError")return;
        if(right){
          pair=[reference.reference,reference[right]].map(e=>({row:e.table.get(i)}));
          problem("Replay unavailable. Showing the checked records.");
        }else problem("This gain needs the simulator. Retry or choose the saved example.");
      }finally{
        if(id===generation){for(const worker of workers)worker.close();workers.length=0;}
      }
    }
    if(id!==generation)return;
    annotations();
    seek(pair&&jump?checkpoint(...pair.map(r=>r.row)):v.ms);
    changed(pair);
  }
  async function initialize(data,bytes){
    model=bytes;
    camera(false);
    if(bytes)try{
      const {studio}=await import("./studio.js");
      view=await studio(el("robots"),bytes,e=>{
        e.preventDefault();stop();problem("The 3D view closed. The plots and measurements remain available.");
      });
      camera(true);
    }catch{problem("3D is unavailable. Use the live traces and measurements below.");}
    reference=data;
    await render();
  }
  function reveal(animate=true){
    revealed=true;annotations();seek(animate?0:310);
    if(animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches)play();
    else seek(310);
  }
  function reset(){
    stop();revealed=false;end=lastMs;el("range").setAttribute("aria-pressed","false");
  }
  el("play").onclick=play;
  el("rate").onchange=()=>{if(frame){stop();play();}};
  el("back").onclick=()=>{stop();seek(current-stepMs);};
  el("forward").onclick=()=>{stop();seek(current+stepMs);};
  el("time").oninput=e=>{stop();seek(+e.target.value);};
  el("curve").onclick=e=>{stop();seek(eventTime(e,end));};
  el("signal").onchange=plot;
  el("range").onclick=()=>{
    end=end===lastMs?800:lastMs;el("range").setAttribute("aria-pressed",String(end===800));
    if(current>end){stop();seek(end);}else plot();
  };
  el("reset-camera").onclick=()=>view?.reset();
  el("out").onclick=()=>view?.zoom(1.12);
  el("in").onclick=()=>view?.zoom(1/1.12);
  const resize=new ResizeObserver(plot);resize.observe(el("curve"));
  window.addEventListener("moss:display",plot);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&frame){stop();updateURL();}});
  annotations();camera(false);
  return {render,initialize,reveal,reset,stop,seek,get revealed(){return revealed;},get pair(){return pair;},
    get current(){return cacheKey===state()||!!pair&&!pair[0].trace;}};
}
