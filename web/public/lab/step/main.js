import {policies,passes,offsets,seeds} from "./protocol.js";
import {titleOf,scenarioName,fixtureAt,outcomes} from "./analysis.js";
import {cases,bounds,channels,choice,fields,clamp,parse,fix,target,clock,signed,
  preset,updateFixture,sweep,nearestSplit} from "./selection.js";
import {archive,records,read} from "./resources.js";
import {runner} from "./runner.js";
import {verify} from "../probe/results.js";
import * as chart from "./charts.js";
import {$,text,num,dot,option,counts,matrix,recordTable,crossTable,showCase,timing} from "./panels.js";
import {save,savePair,figure} from "./exports.js";
import {threshold} from "./threshold.js";

// Add a keyboard stop only while this table actually needs horizontal scrolling.
// A language change can resize the table without changing the outer viewport.
for(const region of document.querySelectorAll(".overflow")){
  const update=()=>{
    if(region.scrollWidth>region.clientWidth+1)region.tabIndex=0;
    else region.removeAttribute("tabindex");
  };
  if(typeof ResizeObserver==="function"){
    const observer=new ResizeObserver(update);
    observer.observe(region);
    observer.observe(region.querySelector("table"));
  }else region.tabIndex=0;
  // Some touch browsers focus a scroll region but do not scroll it on
  // hardware arrow keys. Keep those keys local to the focused table.
  region.addEventListener("keydown",event=>{
    if(event.target!==region||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
    const end=region.scrollWidth-region.clientWidth;
    if(end<=1)return;
    const dir=event.key==="ArrowLeft"?-1:event.key==="ArrowRight"?1:0;
    if(!dir&&event.key!=="Home"&&event.key!=="End")return;
    event.preventDefault();
    region.scrollLeft=dir?region.scrollLeft+dir*Math.max(56,Math.round(region.clientWidth/3)):
      event.key==="End"?end:0;
  });
}

const tr=chart.tr;
let v=parse(new URLSearchParams(location.search)),colors=chart.palette();
let trials=null,data=null,rows=null,stages=null,stamp=0,webGL=true,hover=null,animation=null;
let results,verified=false;
const compute=runner();
const limits=threshold(()=>v,um=>{v.um=um;updateLink();},i=>{
  selectCell(i);
  $("compare").scrollIntoView({block:"start"});
});
const badges=["A","B"];
const tags=["a","b"];
const metricName={depth:"Depth · mm",forceN:"Force · N",margin:"Wall gap · mm"};
const intro={
  passes:"Both sides use the same weights. Only the number of network calls changes.",
  simple:"Both controllers use one network call. Can a direct prediction match MeanFlow?",
  frozen:"What if the last five wrist readings freeze before the arm decides where to move?",
  direction:"Does a loss that rewards the right direction improve a single prediction?",
  integrator:"The controller is unchanged. Only the time between physics updates differs.",
};
const cameras={
  cut:"The front wall is hidden. A red dot marks the strongest contact. The scale reads depth in mm.",
  arm:"Drag to orbit both arms. Pinch to zoom, or click a view and use the wheel.",
  section:"The solid outline covers the inserted part. A dot marks the nearest wall. Above the rim, a dashed line shows the tip.",
};
function initOptions(){
  option($("speed"),choice.speed,k=>k+"×");
  option($("metric"),choice.metric,k=>metricName[k]);
  option($("view"),choice.view,k=>({cut:"Cutaway",arm:"Full arm",section:"Top section"})[k]);
  option($("channel"),[0,1,2,3,4,5],i=>channels[i]+" · "+(i<3?"N":"N·mm"));
  option($("align"),choice.align,k=>k==="goal"?"Predicted shift":"Actual tip");
  option($("summary"),choice.ra,k=>scenarioName[k]);
  $("summary").value=v.rb;
  for(const [k,[,values]] of Object.entries(fields))option($(k),values,n=>values===offsets?signed(n):n);
}
function makeTrial(side,i){
  const el=$("trial").content.firstElementChild.cloneNode(true);
  const ui=Object.fromEntries([...el.querySelectorAll("[class]")].map(e=>[e.className,e]));
  const tag=badges[i];ui.tag.textContent=tag;
  for(const [selector,key,values,format,name] of [
    ["policy",side,policies,k=>titleOf[k],"Controller"],
    ["scenario","r"+side,choice.ra,k=>scenarioName[k],"Sensor and physics"],
    ["seed","s"+side,seeds,n=>n,"Seed"],
  ]){
    const select=ui[selector];
    option(select,values,format);
    select.setAttribute("aria-label",tag+" · "+name);
    select.onchange=()=>{
      v[key]=selector==="seed"?Number(select.value):select.value;
      if(side==="b")$("summary").value=v.rb;
      choose();
    };
  }
  $("twins").append(el);
  return ui;
}
initOptions();
const views=tags.map(makeTrial);
function status(code,message){
  $("state").dataset.state=code;text($("state"),message);
  $("reload").hidden=code!=="error";
}
function updateLink(){
  try{
    const url=target(v,location.hash);
    if(url.href!==location.href)window.history.replaceState(null,"",url);
  }catch{/* Loading a file or frequent seeks may restrict replaceState. */}
}
let orbitTimer;
const model=import("./workcell.js").catch(()=>null);
async function enableModels(){
  if(stages||!webGL||v.view==="section")return;
  try{
    const module=await model;
    if(!module)throw new Error("3D modules unavailable");
    if(stages)return;
    stages=views.map(({robot},i)=>module.stage(robot,i,(mode,position)=>{
      v.camera=position;
      stages[1-i].setCamera(mode,position);
      clearTimeout(orbitTimer);
      orbitTimer=setTimeout(updateLink,240);
    }));
  }catch{
    webGL=false;
    for(const o of $("view").options)o.disabled=o.value!=="section";
    v={...v,view:"section",camera:null};$("view").value=v.view;
  }
}
function setCamera(){
  const flat=v.view==="section";
  $("home").disabled=flat;
  text($("hint"),webGL?cameras[v.view]:"3D is unavailable. The top section uses the simulated plug pose.");
  for(const [i,ui] of views.entries()){
    ui.section.hidden=!flat||!trials;
    ui.robot.hidden=flat||!trials;
    if(stages){
      stages[i].theme(chart.light());
      if(!flat)stages[i].setCamera(v.view,v.camera);
    }
  }
}
function setScope(){
  for(const [k,[field]] of Object.entries(fields))$(k).value=fix(v)[field];
  for(const k of ["speed","metric","channel","view","align"])$(k).value=v[k];
  const [min,max]=bounds(v);
  Object.assign($("scrub"),{min,max,value:v.frame});
  $("zoom").setAttribute("aria-pressed",String(v.zoom));
  $("iteration").max=v.align==="goal"?16:850;
  $("iteration").setAttribute("aria-label",v.align==="goal"?"Network evaluation":"Simulation time");
  for(const [i,ui] of views.entries()){
    const side=tags[i];
    ui.policy.value=v[side];ui.seed.value=v["s"+side];ui.scenario.value=v["r"+side];
    ui.seed.disabled=!passes(v[side]);
  }
  let match;
  for(const name of Object.keys(cases)){
    const example=preset(name);
    const selected=["a","b","sa","sb","ra","rb","index"].every(k=>v[k]===example[k]);
    $(name).setAttribute("aria-pressed",String(selected));
    if(selected)match=name;
  }
  const poster=!trials&&match==="passes"&&v.frame===2000&&v.view==="cut"&&!v.camera;
  $("twins").classList.toggle("preview",poster);
  if(poster&&!rows)for(const ui of views)text(ui.phase,"Recorded preview");
  text($("brief"),match?intro[match]:"Select a tile to replay both controllers at the same offset and contact settings.");
  if(!data)return;
  $("next").disabled=nearestSplit(v,data.report.layers)===null;
  counts(v,data,colors);matrix(v,data,loadB);map();
  limits.refresh();
  const layers=sweep(v,data.report.layers);
  for(const [i,ui] of views.entries()){
    const code=layers[i].codes[v.index];
    text(ui.outcome,outcomes[code]);ui.outcome.dataset.held=String(code==="H");
    ui.outcome.title=tr("Final outcome")+" · "+tr(outcomes[code]);
  }
}
function map(){
  if(!data)return;
  const items=sweep(v,data.report.layers),n=hover??v.index,f=fixtureAt[n];
  chart.map($("map"),v,items,colors,hover);
  const phrase=dot("X "+signed(f.dxMm),"Y "+signed(f.dyMm),
    "A "+tr(outcomes[items[0].codes[n]]),"B "+tr(outcomes[items[1].codes[n]]));
  text($("hover"),phrase);
  $("map").setAttribute("aria-description",phrase);
}
function loadB(values){
  Object.assign(v,values);choose();
  $("compare").scrollIntoView({block:"start"});views[1].policy.focus({preventScroll:true});
}
function writeMeasures(ui,depth,gap,force){
  text(ui.depth,num(depth,2)+" mm");
  text(ui.gap,gap==null?"—":(Math.abs(gap)<.0005&&gap!==0?gap.toExponential(1):num(gap,3))+" mm");
  ui.gap.classList.toggle("negative",gap!==null&&gap<0);
  text(ui.force,num(force,1)+" N");
}
function availability(ready){
  for(const k of ["play","probe","decision","insert","zoom","peakA","peakB","scrub","sample","see","iteration","json","csv","figure"])
    $(k).disabled=!ready;
  if(ready){$("twins").classList.remove("preview");return;}
  for(const ui of views){
    for(const k of ["phase","time","force","depth","gap","outcome"])text(ui[k],"");
    ui.robot.hidden=ui.section.hidden=true;
  }
  for(const id of ["chart","packets","path"]){
    const canvas=$(id);
    canvas.getContext("2d").clearRect(0,0,canvas.width,canvas.height);
  }
  for(const id of ["readings","step","readTime","actionValues","target","errorA","errorB"])text($(id),"");
  recordTable(null,null);
}
function fallback(){
  if(!rows)return;
  views.forEach((ui,i)=>{
    const r=rows[i].browser;
    writeMeasures(ui,r.depthMm,r.marginMm,r.peakN);
    text(ui.phase,"Final depth and peak force");
    text(ui.time,"");
  });
}
function motion(){
  const goal=v.align==="goal";
  const steps=Math.max(...trials.map(r=>chart.actionSteps(r).length-1));
  $("iteration").max=goal?steps:850;
  text($("actionNote"),goal?"Follow the network estimates from zero. The diamond marks the exact correction. Intermediate estimates are never sent to the arm.":
    "The lines trace the simulated tip after withdrawal. The diamond marks the center of the socket. Drag the slider to move the arm.");
  text($("difference"),goal?"The final command is limited to ±5 mm per axis. Errors use the command after this limit.":
    "The highlighted point is the tip at the selected time. The line starts at 2.300 s. The numbers give its distance from center.");
  $("iteration").value=goal?v.iteration:Math.max(0,v.frame-1150);
  if(!goal)$("iteration").setAttribute("aria-valuetext",v.frame<1150?tr("Before withdrawal"):clock(v.frame));
  else $("iteration").removeAttribute("aria-valuetext");
  text($("step"),goal?tr("Calls")+" ≤ "+Math.min(steps,v.iteration):clock(v.frame));
  const f=fix(v);
  text($("target"),dot("◇",goal?signed(-f.dxMm)+", "+signed(-f.dyMm)+" mm":"0, 0 mm"));
  const positions=trials.map(r=>goal?chart.correctionAt(r,v):r.trace[v.frame].tip);
  text($("actionValues"),positions.map(([x,y],i)=>badges[i]+" ("+signed(x)+", "+signed(y)+")").join("  /  ")+" mm");
  trials.forEach((r,i)=>{
    const dist=goal?r.summary.errorMm:Math.hypot(...positions[i].slice(0,2));
    text($("error"+badges[i]),badges[i]+" "+tr(goal?"Final error":"Distance to center")+" "+num(dist,3)+" mm");
  });
  chart.motion($("path"),v,trials,colors);
}
function readings(){
  const at=chart.sampleAt(v);
  $("sample").value=at;
  text($("readTime"),dot((at+1)+" / 25",clock(940+at*5)));
  const data=trials.map((r,i)=>{
    const m=chart.channelAt(r,at,v.channel);
    return badges[i]+" "+num(m);
  });
  text($("readings"),dot(...data)+" "+(v.channel<3?"N":"N·mm"));
  $("sample").setAttribute("aria-valuetext",dot($("readTime").textContent,$("readings").textContent));
  chart.packets($("packets"),v,trials,colors);
}
function draw(large=true){
  if(!trials)return;
  const lift=Math.max(0,...trials.map(r=>-r.trace[v.frame].depth));
  const t=clock(v.frame);
  $("scrub").value=v.frame;$("scrub").setAttribute("aria-valuetext",t);
  trials.forEach((run,i)=>{
    const ui=views[i],s=run.trace[v.frame];
    const phase=v.frame===1060?"Predict":v.frame>=1900?"Hold test":
      ({Explore:"Exploring contact",Withdraw:"Withdrawing",Shift:"Correcting aim"})[s.phase]??s.phase;
    text(ui.phase,phase);text(ui.time,t);
    writeMeasures(ui,s.depth,s.margin,s.forceN);
    if(v.view==="section")chart.top(ui.section,s,fix(v).clearanceMm,colors.side[i],colors);
    else stages?.[i].draw(run,v.frame,fix(v).clearanceMm,lift);
  });
  chart.history($("chart"),v,trials,colors);
  if(large||v.frame>=920&&v.frame<=1080||chart.sampleAt(v)!==Number($("sample").value))readings();
  if(large||v.align==="tip")motion();
}
function stop(){
  if(animation)cancelAnimationFrame(animation);
  animation=null;text($("play"),"Replay");
}
function jump(frame,keepZoom=false){
  if(!trials)return;
  stop();
  if(!keepZoom&&v.zoom&&frame!==clamp(v,frame)){
    v.zoom=false;setScope();
  }
  v.frame=clamp(v,frame);
  draw();updateLink();
}
function toggle(){
  if(!trials)return;
  if(animation){stop();updateLink();return;}
  const [min,max]=bounds(v);
  if(v.frame>=max)v.frame=min;
  let previous,position=v.frame;
  text($("play"),"Pause");
  const tick=now=>{
    const elapsed=previous?Math.min(120,now-previous):0;
    previous=now;position+=elapsed*v.speed/2;
    const next=clamp(v,position);
    if(next!==v.frame||!elapsed){v.frame=next;draw(false);}
    if(next>=max){
      stop();draw();updateLink();return;
    }
    animation=requestAnimationFrame(tick);
  };
  animation=requestAnimationFrame(tick);
}
async function choose(){
  stop();hover=null;trials=rows=null;verified=false;
  const token=++stamp;
  availability(false);setScope();updateLink();
  if(!data)return;
  const current={...v};
  status("loading","Replaying in MuJoCo…");
  const pending=records(current,data.meta).then(list=>{
    if(stamp===token){rows=list;recordTable(rows,null);fallback();}
    return list;
  });
  const [file,computed]=await Promise.allSettled([pending,compute.pair(current,data.hashes["models.json"]),enableModels()]);
  if(token!==stamp)return;
  if(computed.status!=="fulfilled"||!computed.value){
    status("error",rows?"Replay unavailable. Showing final records.":"Replay unavailable. The grid shows archived outcomes.");
    return;
  }
  trials=computed.value;
  if(file.status==="fulfilled"){
    try{
      trials.forEach((r,i)=>verify(r.summary,rows[i].browser));
      verified=true;
      status("ready","Both replays match the archive");
    }catch{status("mismatch","Live results differ. Labels show archived outcomes.");}
  }else status("error","Replayed without the archive check.");
  recordTable(rows,trials);availability(true);setCamera();draw();updateLink();
}
function refresh(){
  colors=chart.palette();
  setScope();setCamera();draw();
  if(data)crossTable(v,data,colors);
  updateLink();
}
function exchange(){
  if(!data)return;
  crossTable(v,data,colors);updateLink();
}
function selectCell(i){
  if(i===null||i===v.index)return;
  v.index=i;choose();
}
function hook(){
  for(const k of Object.keys(cases))$(k).onclick=()=>{
    v=preset(k);$("summary").value=v.rb;
    if(!webGL)v.view="section";
    choose();
  };
  for(const k of Object.keys(fields))$(k).onchange=()=>selectCell(updateFixture(v,k,Number($(k).value)));
  for(const k of ["metric","speed","channel","align","view"]){
    $(k).onchange=async()=>{
      v[k]=["speed","channel"].includes(k)?Number($(k).value):$(k).value;
      if(k==="view"){
        v.camera=null;
        if(trials)await enableModels();
        setCamera();
      }
      if(k==="align")setScope();
      draw();updateLink();
    };
  }
  $("summary").onchange=()=>{if(data)matrix(v,data,loadB);};
  $("next").onclick=()=>selectCell(nearestSplit(v,data.report.layers));
  $("map").onclick=e=>selectCell(chart.tileAt(e,v));
  $("map").onpointermove=e=>{
    if(e.pointerType==="touch")return;
    const i=chart.tileAt(e,v);
    if(i!==hover){hover=i;map();}
  };
  $("map").onpointerleave=()=>{hover=null;map();};
  $("map").onkeydown=event=>{
    const delta={ArrowUp:16,ArrowDown:-16,ArrowLeft:-1,ArrowRight:1}[event.key];
    if(!delta)return;
    event.preventDefault();
    const i=v.index+delta,width=Math.abs(delta)===1?16:256;
    if(Math.floor(v.index/width)===Math.floor(i/width))selectCell(i);
  };
  $("play").onclick=toggle;
  $("home").onclick=()=>{v.camera=null;setCamera();draw();updateLink();};
  $("probe").onclick=()=>jump(940);$("decision").onclick=()=>jump(1060);
  $("insert").onclick=()=>jump(1230);
  for(const [i,side] of badges.entries())$("peak"+side).onclick=()=>jump(Math.round(trials[i].summary.peakTime*500));
  $("chart").onclick=e=>jump(chart.cursorAt(e,...bounds(v)));
  $("packets").onclick=e=>jump(940+5*chart.cursorAt(e,0,24));
  $("sample").oninput=()=>jump(940+5*Number($("sample").value));
  $("see").onclick=()=>{
    jump(940+5*Number($("sample").value));$("compare").scrollIntoView({block:"start"});
  };
  $("iteration").oninput=e=>{
    if(v.align==="goal"){v.iteration=Number(e.target.value);motion();updateLink();}
    else jump(1150+Number(e.target.value));
  };
  $("scrub").oninput=e=>jump(Number(e.target.value),true);
  $("zoom").onclick=()=>{
    v.zoom=!v.zoom;
    if(v.zoom&&(v.frame<924||v.frame>1076))v.frame=1060;
    setScope();jump(v.frame);
  };
  $("case").onchange=()=>{v.cross=Number($("case").value);v.at=null;exchange();};
  $("at").oninput=()=>{v.at=Number($("at").value);exchange();};
  $("first").onclick=()=>{v.at=null;exchange();};
  $("agreement").onclick=e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    const start=rect.width>610?190:96;
    v.at=Math.max(0,Math.min(100,Math.floor((e.clientX-rect.left-start)*101/(rect.width-start-15))));
    exchange();
  };
  $("loadCase").onclick=()=>{
    v=showCase(v,data.cross[v.cross]);$("summary").value=v.rb;choose();
    $("compare").scrollIntoView({block:"start"});$("view").focus({preventScroll:true});
  };
  $("reload").onclick=()=>location.reload();
  $("link").onclick=async()=>{
    stop();updateLink();
    const url=target(v,location.hash).href;
    try{
      await navigator.clipboard.writeText(url);text($("link"),"Copied");
      setTimeout(()=>text($("link"),"Copy view link"),1700);
    }catch{window.prompt(tr("Copy view link"),url);}
  };
  for(const type of ["json","csv"])$(type).onclick=()=>{
    stop();updateLink();savePair(type,v,data,trials,rows,verified);
  };
  $("figure").onclick=()=>{
    stop();hover=null;map();draw();updateLink();
    figure(v,views,trials,colors,verified);
  };
  $("bench").onclick=benchmark;
  $("timingData").onclick=()=>save("fr3-timing.json",JSON.stringify(results,null,2),"application/json");
  window.addEventListener("moss:display",refresh);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&animation){stop();updateLink();}});
  window.addEventListener("resize",()=>{map();draw();if(data)crossTable(v,data,colors);});
  document.addEventListener("keydown",e=>{
    if(e.target.closest("input,textarea,select,button,a,[tabindex]")||e.ctrlKey||e.altKey||e.metaKey)return;
    if(!trials||$("compare").getBoundingClientRect().bottom<0)return;
    if(e.code==="Space"){e.preventDefault();toggle();}
    else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();jump(v.frame+(e.key==="ArrowLeft"?-1:1)*(e.shiftKey?25:1),true);
    }
  });
}
async function benchmark(){
  if(!data)return;
  stop();$("bench").disabled=true;$("timingData").hidden=true;
  $("operation").value=0;$("operation").hidden=false;
  text($("timed"),"Measuring predictions…");
  const hidden=()=>{background=true;};
  let background=document.hidden;
  document.addEventListener("visibilitychange",hidden);
  try{
    const bytes=new DataView(await read("data/evaluation.bin",data.hashes["evaluation.bin"]));
    const packets=fixtureAt.map((f,i)=>Float32Array.from({length:151},(_,j)=>
      j===150?f.clearanceMm:bytes.getFloat32((150*i+j)*4,true)));
    const result=await compute.time(data.hashes["models.json"],seeds[0],packets,p=>$("operation").value=p);
    results={seed:seeds[0],scenario:"clean",modelsSha256:data.hashes["models.json"],
      background,clock:"performance.now",...result};
    timing(results);$("timingData").hidden=false;
    text($("timed"),background?"The tab lost focus. Repeat the timing run.":"31 rounds complete. Times vary with device load.");
  }catch{text($("timed"),"Timing unavailable. Please try again.");}
  finally{document.removeEventListener("visibilitychange",hidden);$("bench").disabled=false;$("operation").hidden=true;}
}
hook();availability(false);setScope();timing(null);
async function init(){
  const section=location.hash.slice(1);
  try{
    data=await archive();
    limits.connect(data);
    option($("case"),data.cross.map((_,i)=>i),i=>(i+1)+" / 7 · #"+data.cross[i].gridIndex);
    $("bench").disabled=false;crossTable(v,data,colors);
    await choose();
    if(stamp===1&&location.hash==="#"+section&&
      ["compare","grid","signals","action","results","boundary","sensitivity","timing","method"].includes(section))
      $(section).scrollIntoView({block:"start"});
  }catch(error){
    status("error","Trial data unavailable. Please reload.");
    console.error(error);
  }
}
init();
