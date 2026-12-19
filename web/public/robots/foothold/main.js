import {unseen} from "./unseen/panel.js";
import {readStudy} from "./resources.js";
import {replay} from "./engine.js";
import {parsed,opening,inspect,query,url,focus,settings} from "./state.js";
import {palette,tr} from "./plots.js";
import {$,text} from "./widgets.js";
import {instruments} from "./panels.js";
import {registration} from "./misalignment.js";
import {player} from "./player.js";
import {record,traceCSV,download} from "./record.js";
import {poster} from "./poster.js";
import {auditPanel} from "./audit-panel.js";
import {mixPanel} from "./mix-panel.js";

async function setup(){
  $("reload").onclick=()=>location.reload();
  const data=await readStudy();
  let v=parsed(new URLSearchParams(location.search),data),detail=focus(data,v);
  let p=palette(),runs=null,version=0,ready=false,failure="";
  const read=()=>v;
  const panels=instruments(data,read,choose);
  const scene=player(read,choose,share);
  const drift=registration(data,read,choose);
  const check=auditPanel(data,read,choose);
  const sensitivity=mixPanel(data,read,choose,share);
  const compare=replay(data);
  const trial=v=>JSON.stringify([settings(v),v.d]);

  function share(atStage=false){
    try{
      const target=url(v);
      if(atStage)target.hash="stage";
      if(target.href!==location.href)history.replaceState(null,"",target);
    }catch{
      // Some browsers briefly rate-limit rapid pointer or keyboard changes.
      // Copy and export still build their link from the current view.
    }
  }
  function repaint(){
    let lead;
    if(v.mode==="step")lead="The ankle and load are identical. Only the physics time step changes.";
    else if(v.mode==="ankle")lead="A locks both ankle joints. B allows pitch and roll with feedback. The same torque keeps both loads upright.";
    else if(v.mode==="upright")lead="Both ankles use feedback. Only B also applies a torque to keep the virtual load upright.";
    else if(v.a===489&&v.b===505&&v.k===3&&v.us===2000&&v.pitch===40&&v.d===29)
      lead="Two landings look the same to the sensor. On one, the foot slips off the stone.";
    else if(v.a===v.b)lead="Both sides use the same site. Select another tile on the placement map to compare.";
    else if(detail.changed===0)lead="These placements give the same height readings. Compare the support counts across the 48 loads.";
    else lead="The sensor can see a difference. Change the spacing below to see which heights give it away.";
    text("lead",lead);
    panels.show(v,detail,p);
    check.update();
    sensitivity.update(p);
    scene.update(detail,p,runs,failure);
    if(ready)drift.render(v,detail,p);
  }
  async function compute(){
    const serial=++version;
    failure="";runs=null;
    repaint();
    try{
      const result=await compare(v);
      if(serial!==version)return;
      runs=result;
    }catch{
      if(serial!==version)return;
      failure="Replay unavailable. The recorded verdicts and scan comparisons are still available.";
    }
    scene.update(detail,p,runs,failure);
  }
  let updateHoldout;
  function choose(change,scroll=false){
    scene.stop();
    const old=trial(v),next={...v,...change};
    if(change.mode==="sites"&&v.mode!=="sites"&&change.aim==null)next.aim="b";
    v=parsed(query(next),data);
    detail=focus(data,v);share(scroll);updateHoldout?.();
    if(old===trial(v)&&!failure)repaint();else compute();
    if(scroll)$("stage").scrollIntoView({block:"start"});
  }
  $("reset").onclick=()=>choose({...opening});
  $("torque").onclick=()=>choose({...opening,mode:"ankle",a:2584,b:2584,d:2,ms:600,aim:"a",metric:"pitch"});
  $("different").onclick=()=>choose({...opening,mode:"step",a:2491,b:2491,d:1,ms:600,aim:"a",metric:"support"});
  $("inspect").onclick=()=>choose(inspect,true);
  $("impact").onclick=()=>choose({...inspect,a:1740,b:1740,k:2,d:17,metric:"normal",view:"motion",ms:592},true);
  $("link").onclick=async()=>{
    scene.stop();share();
    const href=url(v).href;
    try{
      await navigator.clipboard.writeText(href);
      text("link","Copied");setTimeout(()=>text("link","Copy view link"),1700);
    }catch{window.prompt(tr("Copy view link"),href);}
  };
  for(const k of ["json","csv"])$(k).onclick=()=>{
    if(!runs)return;
    scene.stop();share();
    const result=record(data,v,runs);
    if(k==="csv")download("g1-foothold.csv",traceCSV(result),"text/csv");
    else download("g1-foothold.json",JSON.stringify(result),"application/json");
  };
  $("figure").onclick=()=>{
    if(!runs)return;
    scene.stop();scene.render();share();
    poster(v,data,detail,runs,p,scene.images());
  };
  $("work").hidden=false;
  panels.menu();
  share();
  const pending=compute(),display=scene.scene(),study=drift.load();
  display.then(()=>scene.update(detail,p,runs,failure));
  study.then(()=>{ready=true;drift.render(v,detail,p);});
  window.addEventListener("moss:display",()=>{p=palette();panels.menu();repaint();share();});
  let sizeId;
  window.addEventListener("resize",()=>{
    cancelAnimationFrame(sizeId);
    sizeId=requestAnimationFrame(repaint);
  });
  document.addEventListener("keydown",event=>{
    if(event.target!==document.body||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.code==="Space"&&$("stage").getBoundingClientRect().bottom>150){
      event.preventDefault();scene.play();
    }
  });
  const transfer=unseen(data,read,choose).then(fn=>{updateHoldout=fn;}).catch(error=>{
    console.error(error);text("unseen","Unable to load the study. Please reload.");
  });
  await Promise.all([pending,display,study,transfer]);
  $("stage").dataset.loaded="true";
  const section=location.hash.slice(1);
  if(["stage","unseen","scan","alignment","mix","placements","models","audit","repeat"].includes(section))$(section).scrollIntoView();
}
setup().catch(error=>{
  console.error(error);
  text("state","Unable to load the study. Please reload.");
  $("state").dataset.state="error";
  $("reload").hidden=false;
});
