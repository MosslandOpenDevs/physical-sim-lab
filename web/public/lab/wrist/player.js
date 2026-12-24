import {$,text,num,option} from "../step/panels.js";
import * as charts from "../step/charts.js";
import {outcomes,rowState} from "../step/analysis.js";
import {choice,clock,bounds,clamp} from "../step/selection.js";
import {grid,extended,augmented} from "./protocol.js";
import {controls,names} from "./view.js";

const phases={Explore:"Exploring contact",Withdraw:"Withdrawing",Shift:"Correcting aim"};
const views={
  cut:"The front wall is hidden. A red dot marks the strongest contact. The scale reads depth in mm.",
  arm:"Drag to orbit both arms. Pinch to zoom, or click a view and use the wheel.",
  section:"The solid outline covers the inserted part. A dot marks the nearest wall. Above the rim, a dashed line shows the tip.",
};
function measure(ui,depth,gap,force){
  text(ui.depth,num(depth,2)+" mm");
  text(ui.gap,gap==null?"—":(gap!==0&&Math.abs(gap)<.0005?gap.toExponential(1):num(gap,3))+" mm");
  ui.gap.classList.toggle("negative",gap!=null&&gap<0);
  text(ui.force,num(force,1)+" N");
}
const clone=(key,i)=>{
  const el=$("trial").content.firstElementChild.cloneNode(true);
  const ui=Object.fromEntries([...el.querySelectorAll("[class]")].map(e=>[e.className,e]));
  const tag=i?"B":"A";text(ui.tag,tag);
  option(ui.policy,i?[...controls,"Local"]:controls,k=>names[k]);
  ui.policy.setAttribute("aria-label",tag+" · Controller");
  $("twins").append(el);
  return {...ui,key};
};

export function player(read,choose,link,signal){
  const sides=["a","b"].map(clone);
  let runs=null,stages=null,webGL=true,animation=null,colors=charts.palette(),timer;
  const model=import("../step/workcell.js").catch(()=>null);
  async function setup(){
    if(!webGL||stages||read().view==="section")return;
    try{
      const mod=await model;
      if(!mod)throw new Error("No 3D engine");
      if(stages)return;
      stages=sides.map((ui,i)=>mod.stage(ui.robot,i,(mode,position)=>{
        read().camera=position;
        stages[1-i].setCamera(mode,position);
        clearTimeout(timer);timer=setTimeout(link,220);
      }));
    }catch{
      webGL=false;
      for(const item of $("view").options)item.disabled=item.value!=="section";
      read().view="section";read().camera=null;$("view").value="section";
    }
  }
  function camera(){
    const v=read(),flat=v.view==="section";
    $("home").disabled=flat||!runs;
    text($("hint"),webGL?views[v.view]:"3D is unavailable. The top section uses the simulated plug pose.");
    for(const [i,ui] of sides.entries()){
      ui.section.hidden=!flat||!runs;
      ui.robot.hidden=flat||!runs;
      if(stages){
        stages[i].theme(charts.light());
        if(!flat)stages[i].setCamera(v.view,v.camera);
      }
    }
  }
  function status(ready){
    for(const k of ["play","probe","decision","insert","zoom","peakA","peakB","scrub","json","csv","figure","show","sample"])
      $(k).disabled=!ready;
    $("twins").classList.remove("failed");
    if(ready)return;
    for(const ui of sides){
      for(const k of ["phase","time","force","depth","gap","outcome"])text(ui[k],"");
      ui.robot.hidden=ui.section.hidden=true;
    }
    for(const id of ["chart","wave","path"]){
      const canvas=$(id);canvas.getContext("2d").clearRect(0,0,canvas.width,canvas.height);
    }
  }
  function sync(){
    const v=read();
    for(const k of ["view","speed","metric"])$(k).value=v[k];
    const [min,max]=bounds(v);Object.assign($("scrub"),{min,max,value:v.frame});
    $("zoom").setAttribute("aria-pressed",String(v.zoom));
    sides.forEach(ui=>{ui.policy.value=v[ui.key];});
    if(!webGL&&v.view!=="section"){v.view="section";v.camera=null;$("view").value="section";}
  }
  function paint(){
    if(!runs)return;
    const v=read(),at=v.frame;
    const lift=Math.max(0,...runs.map(r=>-r.trace[at].depth));
    const t=clock(at);
    $("scrub").value=at;$("scrub").setAttribute("aria-valuetext",t);
    runs.forEach((run,i)=>{
      const ui=sides[i],s=run.trace[at];
      text(ui.phase,at===1060?"Predict":at>=1900?"Hold test":phases[s.phase]??s.phase);
      text(ui.time,t);measure(ui,s.depth,s.margin,s.forceN);
      if(v.view==="section")charts.top(ui.section,s,grid[v.index].clearanceMm,colors.side[i],colors);
      else stages?.[i].draw(run,at,grid[v.index].clearanceMm,lift);
    });
    charts.history($("chart"),v,runs,colors);
  }
  function refresh(){
    colors=charts.palette();sync();camera();paint();
    if(runs)charts.motion($("path"),{...read(),align:"goal",iteration:1},runs,colors);
  }
  function stop(){
    if(animation)cancelAnimationFrame(animation);
    animation=null;text($("play"),"Replay");
  }
  function time(v,frame){
    v.frame=clamp(v,frame);
    const j=charts.sampleAt(v);
    if(v.frame>=940&&v.frame<=1060&&v.at!==j){v.at=j;signal();}
    paint();
  }
  function jump(frame,keep=false){
    if(!runs)return;
    const v=read();
    stop();
    if(!keep&&v.zoom&&frame!==clamp(v,frame)){v.zoom=false;sync();}
    time(v,frame);link();
  }
  function toggle(){
    if(!runs)return;
    if(animation){stop();link();return;}
    const v=read(),[min,max]=bounds(v);
    let previous,position=v.frame>=max?min:v.frame;
    text($("play"),"Pause");
    function tick(now){
      const elapsed=previous?Math.min(120,now-previous):0;
      previous=now;position+=elapsed*v.speed/2;
      const next=clamp(v,position);
      if(next!==v.frame||!elapsed)time(v,next);
      if(next>=max){stop();link();return;}
      animation=requestAnimationFrame(tick);
    }
    animation=requestAnimationFrame(tick);
  }
  function show(row,i){
    if(!row)return;
    const ui=sides[i];
    text(ui.outcome,outcomes[rowState(row)]);ui.outcome.dataset.held=String(row.held);
    if(!runs){measure(ui,row.depthMm,row.marginMm,row.peakN);text(ui.phase,"Final depth and peak force");}
  }
  option($("speed"),choice.speed,k=>k+"×");
  option($("metric"),choice.metric,k=>({depth:"Depth · mm",forceN:"Force · N",margin:"Wall gap · mm"})[k]);
  option($("view"),choice.view,k=>({cut:"Cutaway",arm:"Full arm",section:"Top section"})[k]);
  for(const ui of sides)ui.policy.onchange=()=>choose({[ui.key]:ui.policy.value,restore:-1},false);
  for(const k of ["view","speed","metric"])$(k).onchange=async()=>{
    const v=read();v[k]=k==="speed"?Number($(k).value):$(k).value;
    if(k==="view"){v.camera=null;await setup();camera();}
    paint();link();
  };
  $("play").onclick=toggle;
  $("home").onclick=()=>{read().camera=null;camera();paint();link();};
  $("probe").onclick=()=>jump(940);$("decision").onclick=()=>jump(1060);$("insert").onclick=()=>jump(1230);
  for(const [i,tag] of ["A","B"].entries())$("peak"+tag).onclick=()=>jump(Math.round(runs[i].summary.peakTime*500));
  $("chart").onclick=e=>jump(charts.cursorAt(e,...bounds(read())));
  $("scrub").oninput=e=>jump(Number(e.target.value),true);
  $("zoom").onclick=()=>{
    const v=read();v.zoom=!v.zoom;
    if(v.zoom&&(v.frame<924||v.frame>1076))v.frame=940+v.at*5;
    sync();jump(v.frame);
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&animation){stop();link();}});
  document.addEventListener("keydown",e=>{
    if(e.target.closest("input,textarea,select,button,a,[tabindex]")||e.ctrlKey||e.altKey||e.metaKey)return;
    if(![" ","ArrowLeft","ArrowRight"].includes(e.key)||!runs)return;
    e.preventDefault();
    if(e.key===" ")toggle();else jump(read().frame+(e.key==="ArrowRight"?1:-1)*(e.shiftKey?25:1),true);
  });
  return {
    sides,refresh,jump,stop,setup,paint,sync,
    loading(){stop();runs=null;status(false);sync();camera();},
    visible(result,archive){
      runs=result;status(Boolean(runs));
      if(!runs)$("twins").classList.add("failed");
      (runs?runs.map(r=>r.summary):archive??[]).forEach(show);refresh();
    },
    allowLocal(enabled){
      for(const side of sides)for(const choice of side.policy.options){
        choice.disabled=extended(read().s)?!augmented.includes(choice.value):choice.value==="Local"&&!enabled;
      }
    },
  };
}
