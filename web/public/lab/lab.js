import {limits,rail} from "./rails.js";
let scale;
import {excessHistory,intervalContext,largestLoadGap,loadIntervals,splitFrames} from "./splits.js";
import {align,clamp,eventFrame,events,last,relative,settingsFrom,windowFor} from "./timing.js";
import {colorsForPlot,indexAt,tracePlot} from "./trace-plot.js";
import {comparisonFigure} from "./print.js";
import {compareSaved,makeBundle,tracesCsv} from "./traces.js";
import {setupAtlas} from "./stress/atlas.js";
import {summarizeTrace} from "./stress/metrics.js";
import {setupPolicy} from "./feedback/panel.js";
import {readTrials,classify} from "./feedback/data.js";
import {createRunner} from "./runner.js";
import {setupDirections} from "./directions.js";

const id=name=>document.getElementById(name);
// Resume only a reload of this tab. Explicitly opened links keep their own settings.
const resumeKey="fr3-interval:"+location.pathname;
let resume=null;
try{
  const saved=JSON.parse(sessionStorage.getItem(resumeKey));
  sessionStorage.removeItem(resumeKey);
  if(saved?.search===location.search&&performance.getEntriesByType("navigation")[0]?.type==="reload")resume=saved;
}catch{/* Storage may be disabled. */}
const query=new URLSearchParams(resume?.params??location.search);
let zoom=query.get("zoom")==="1";
const colors={"Seated":"#63d9bd","Blocked":"#ff876e","Outside tolerance":"#ffcc71","Partial":"#ac9aff"};
const icons={"Seated":"●","Partial":"◆","Outside tolerance":"▲","Blocked":"×"};
const controllers=["Direct","Search","Continuous"], constants=[10,20,30];
const inRange=(v,min,max,initial)=>Number.isFinite(v)&&v>=min&&v<=max?v:initial;
const choice=(v,list,initial)=>list.includes(v)?v:initial;
const settings=["a","b"].map((key,i)=>({
  offset:Math.round(inRange(query.get(key)?.trim()?Number(query.get(key)):NaN,-5,5,3.2+i*.1)*10)/10,
  timeMs:choice(Number(query.get(key+"t")),constants,20),
  controller:choice(query.get(key+"c"),controllers,"Direct"),
}));
const timing=settingsFrom(query);
let frame=timing.frame;
let cutaway=query.get("cut")!=="0";
function stack(enabled){
  id("stack").setAttribute("aria-pressed",String(enabled));
  id("compare").classList.toggle("stack",enabled);
}
stack(query.get("stack")==="1");
id("stack").onclick=()=>stack(!id("compare").classList.contains("stack"));
let camera=query.get("camera")?.split(",").map(Number);
if(camera?.length!==3||!camera.every(Number.isFinite)||Math.hypot(...camera)<48||Math.hypot(...camera)>330) camera=null;
let animation=null,previous=0,startFrame=0,runner,report,ready=false;
const atlas=query.get("study")==="stress";
const setup=atlas?setupAtlas:query.get("study")==="policy"?setupPolicy:null;
const policy=setup?setup(query,settings,reset=>{
  if(reset)frame=last;
  refresh();
}):null;
const panels=settings.map((selection,i)=>{
  const card=id("card").content.firstElementChild.cloneNode(true);
  id("compare").append(card);
  const select=className=>card.querySelector("."+className);
  const letter=i?"B":"A";
  select("tag").textContent=letter;
  for(const [key,field] of [["offset","offset"],["timeMs","tau"],["controller","policy"]]){
    const input=select(field);
    if(!input)continue;
    input.setAttribute("aria-label",letter+" "+key);
    input.addEventListener("change",()=>{
      if(!input.checkValidity()||!input.value){input.value=selection[key];return;}
      selection[key]=key==="controller"?input.value:Number(input.value);
      if(directions?.active)directions.match(selection);
      refresh();
    });
  }
  return {selection,select,values:card.querySelectorAll("dd"),letter};
});
const directions=policy?null:setupDirections(query,settings,reset=>{
  if(reset)frame=last;
  refresh();
},download);
function panelParams(){
  const params=new URLSearchParams();
  for(const {selection,letter} of panels){
    const key=letter.toLowerCase();
    if(!policy){
      params.set(key,selection.offset);
      params.set(key+"t",selection.timeMs);
    }
    params.set(key+"c",selection.controller);
  }
  policy?.params(params);
  directions?.params(params);
  if(!policy){
    if(zoom)params.set("zoom","1");
    if(id("target").value==="A")params.set("target","A");
    params.set("layer",id("layer").value);
  }
  if(timing.event!=="elapsed")params.set("sync",timing.event);
  if(timing.signal!=="load")params.set("signal",timing.signal);
  if(timing.speed!==1)params.set("speed",timing.speed);
  if(timing.spanMs){
    params.set("span",timing.spanMs);
    params.set("center",timing.center);
  }
  params.set("frame",frame);
  params.set("cut",Number(cutaway));
  if(id("compare").classList.contains("stack"))params.set("stack","1");
  if(camera) params.set("camera",camera.map(x=>x.toFixed(4)).join(","));
  return params;
}
function renderMap(){
  if(policy)return policy.render();
  directions.render(report.rows);
  const controller=id("layer").value;
  const trials=report.rows.filter(row=>row.controller===controller);
  const count=trials.filter(row=>row.state==="Seated").length;
  id("summary").textContent=controller+" seated in "+count+" of 303 conditions. Rows show contact time constants. Columns show lateral offset.";
  const target=settings[directions.active?1:id("target").selectedIndex];
  const center=Math.max(-45,Math.min(45,Math.round(target.offset*10)));
  const lo=zoom?center-5:-50,hi=zoom?center+5:50;
  id("heat").replaceChildren();
  id("heat").style.setProperty("--columns",hi-lo+1);
  id("axis").replaceChildren();
  for(let i=0;i<=(zoom?2:4);i++){
    const tick=document.createElement("span");
    const mm=(lo+i*(hi-lo)/(zoom?2:4))/10;
    tick.textContent=(mm>0?"+":"")+mm.toFixed(1)+(i===0?" mm":"");
    id("axis").append(tick);
  }
  for(const timeMs of constants){
    const line=document.createElement("div");
    line.className="row";
    const heading=document.createElement("span");
    heading.textContent=timeMs+" ms";
    line.append(heading);
    for(const trial of trials.filter(row=>row.timeMs===timeMs&&row.offset*10>=lo&&row.offset*10<=hi)){
      const cell=document.createElement("button");
      if(directions.active&&trial.offset===0)cell.disabled=true;
      cell.tabIndex=trial.offset===target.offset&&timeMs===target.timeMs?0:-1;
      cell.style.backgroundColor=colors[trial.state];
      cell.dataset.outcome=trial.state;
      const description=[timeMs+" ms",trial.offset.toFixed(1)+" mm",trial.state,trial.peakN.toFixed(1)+" N peak"].join(" · ");
      if(zoom)cell.textContent=icons[trial.state];
      cell.title=description;
      cell.setAttribute("aria-label",description);
      cell.onpointerenter=()=>{id("hover").textContent=description;};
      cell.onfocus=cell.onpointerenter;
      cell.onkeydown=e=>{
        const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:lo-hi-1,ArrowDown:hi-lo+1,Home:lo-trial.offset*10,End:hi-trial.offset*10};
        if(!Object.hasOwn(steps,e.key))return;
        e.preventDefault();
        const cells=[...id("heat").querySelectorAll("button")];
        const by=steps[e.key];
        if(!by)return;
        let next=cells[cells.indexOf(cell)+by];
        if(next?.disabled){
          const skip=(e.key==="Home"||e.key==="End")?-Math.sign(by):by;
          next=cells[cells.indexOf(cell)+by+skip];
        }
        if(!["ArrowUp","ArrowDown"].includes(e.key)&&next?.parentElement!==line)return;
        if(next){cell.tabIndex=-1;next.tabIndex=0;next.focus();}
      };
      cell.classList.toggle("chosen",settings.some(item=>item.timeMs===timeMs&&item.offset===trial.offset&&item.controller===controller));
      cell.onclick=event=>{
        if(directions.active)directions.match(trial);
        else Object.assign(settings[id("target").selectedIndex],{timeMs,offset:trial.offset,controller});
        refresh();
        if(event.detail===0)panels[directions.active?0:id("target").selectedIndex].select("offset").focus({preventScroll:true});
        id(directions.active?"directions":"compare").scrollIntoView();
      };
      line.append(cell);
    }
    id("heat").append(line);
  }
}
const chart=id("plot");
let clock,visible,plotColors=colorsForPlot();
const syncedEvents=events.filter(v=>v!=="elapsed");
const timeState=()=>({...timing,clock,window:visible,frame});
const runs=()=>panels.map(p=>p.run);
id("signal").value=timing.signal;
id("span").value=timing.spanMs;
id("rate").value=timing.speed;
function range(){
  timing.center=clamp(timing.center,clock.start,clock.end);
  visible=windowFor(clock,timing.spanMs,timing.center);
  scale=limits(runs().map((run,i)=>run.trace.slice(visible.lo+i*clock.delta,visible.hi+i*clock.delta+1)));
  frame=clamp(frame,visible.lo,visible.hi);
  id("scrub").min=visible.lo;
  id("scrub").max=visible.hi;
}
function configureTime(jump=false){
  const runList=runs();
  const prior=clock;
  const choices=new Map(events.map(name=>[name,align(runList,name)]));
  const available=syncedEvents.filter(key=>choices.get(key));
  const unsupported=!choices.get(timing.event);
  if(unsupported)timing.event="elapsed";
  clock=choices.get(timing.event);
  if(jump||(!prior&&!query.has("frame")&&timing.event!=="elapsed")){
    frame=timing.center=clock.anchors[0];
  }else if(prior&&prior.event===clock.event&&prior.event!=="elapsed"){
    const shift=clock.anchors[0]-prior.anchors[0];
    frame+=shift;timing.center+=shift;
  }
  if(!timing.spanMs||Math.abs(timing.center-frame)*2>timing.spanMs)timing.center=frame;
  for(const option of id("sync").options)option.disabled=!choices.get(option.value);
  id("sync").value=timing.event;
  id("sync").disabled=!available.length;
  id("origin").hidden=clock.event==="elapsed";
  id("syncHint").textContent=!available.length?
    "No shared contact event. Both trials use elapsed time.":
    unsupported?"This event is missing from one trial. Showing elapsed time.":
    clock.event==="elapsed"?"Select a point on the plot to inspect both trials.":
    "Zero marks the selected event in each trial. Only overlapping times are shown.";
  range();
}
function plot(){
  if(!ready)return;
  const w=chart.clientWidth,h=chart.clientHeight;
  if(!w)return;
  const ratio=Math.min(devicePixelRatio,2);
  if(chart.width!==Math.floor(w*ratio))chart.width=w*ratio;
  if(chart.height!==Math.floor(h*ratio))chart.height=h*ratio;
  const ctx=chart.getContext("2d");
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  tracePlot(ctx,w,h,runs(),timeState(),plotColors);
}
function draw(){
  if(!ready)return;
  updateDifference();
  if(overlays){
    const item=episodes[list.selectedIndex];
    const [a,b]=panels.map(p=>p.run.trace[frame]);
    id("overDelta").textContent=clock.event==="elapsed"?"|Δx| "+(Math.abs(a.depth-b.depth)*1000).toFixed(3)+" mm":"—";
    for(const key of ["before","start","peak","end","recovery","divergence"]){
      id("over"+key[0].toUpperCase()+key.slice(1)).setAttribute("aria-current",String(clock.event==="elapsed"&&frame===item?.[key]));
    }
  }
  const relativeTime=clock.event!=="elapsed";
  const stamp=relativeTime?relative(frame,clock):(frame*.002).toFixed(3)+" s";
  id("scrub").value=frame;
  id("scrub").setAttribute("aria-valuetext",stamp);
  id("clock").textContent=stamp;
  id("cut").setAttribute("aria-pressed",String(cutaway));
  const clearance=Math.max(0,...panels.map((p,i)=>-p.run.trace[frame+i*clock.delta].depth*1000));
  for(const [i,panel] of panels.entries()){
    const index=frame+i*clock.delta;
    const row=panel.run.trace[index];
    if(id("focusView").open)for(const event of ["contact","peak"]){
      const active=!relativeTime&&frame===eventFrame(panel.run,event);
      panel.select("at-"+event).setAttribute("aria-current",String(active));
    }
    const values=[(row.depth*1000).toFixed(2)+" mm",(row.lateral*1000).toFixed(3)+" mm",row.load.toFixed(overlays?3:1)+" N"];
    panel.values.forEach((el,j)=>{el.textContent=values[j];});
    panel.select("phase").textContent=(row.attempt?"Retry "+row.attempt+" · ":"")+(row.load>.05?"Contact":"Free");
    panel.select("stamp").hidden=!relativeTime;
    if(relativeTime)panel.select("stamp").textContent=panel.letter+" "+(index*.002).toFixed(3)+" s";
    if(overlays){
      const {total,cumulative,halfway}=overlays[i].history;
      const button=panel.select("excess");
      button.style.setProperty("--progress",(total?100*cumulative[index]/total:0)+"%");
      button.setAttribute("aria-current",String(index===halfway));
    }
    rail(panel,index,i*clock.delta,visible,scale,language(),seek,overlays?.[i]);
    panel.view?.draw(panel.run,index,cutaway,clearance,overlays?episodes[list.selectedIndex]?.before:null);
  }
  plot();
}
function pause(){
  cancelAnimationFrame(animation);
  animation=null;
  id("play").textContent=frame===(visible?.hi??last)?"Replay":"Play";
}
function seek(index,recenter=false){
  if(!ready)return;
  frame=clamp(index,clock.start,clock.end);
  if(recenter){
    timing.center=frame;
    range();
  }else frame=clamp(frame,visible.lo,visible.hi);
  pause();
  draw();
}
function seekEvent(seconds,index){
  const absolute=Math.round(seconds/.002);
  const target=absolute-index*clock.delta;
  if(target<clock.start||target>clock.end){
    timing.event="elapsed";
    configureTime();
    id("syncHint").textContent="That point lies outside the shared range. Showing elapsed time.";
    seek(absolute,true);
  }else seek(target,true);
}
function tick(now){
  frame=Math.min(visible.hi,startFrame+Math.max(0,Math.floor((now-previous)*timing.speed/2)));
  draw();
  if(frame===visible.hi)pause();
  else animation=requestAnimationFrame(tick);
}
const splitNames={
  contact:["Only one in contact","한쪽만 접촉","片側のみ接触"],
  gap:["Depth gap ≥ 1 mm","깊이 차이 1 mm 이상","深さの差 ≥ 1 mm"],
  depth:["Only one ≥ 24 mm","한쪽만 24 mm 이상","片側のみ ≥ 24 mm"]
};
let splits=null,loadGap=null;
const language=()=>({ko:1,ja:2})[document.documentElement.lang]||0;
function splitLabels(){
  const lang=language();
  id("splitTitle").textContent=["First differences after contact · elapsed time","접촉 후 처음 차이가 난 순간 · 실험 시작부터 잰 시간","接触後に初めて差が出た時刻 · 開始時基準"][lang];
  for(const [key,names] of Object.entries(splitNames)){
    const button=id("split-"+key),index=splits?.[key];
    button.disabled=index==null;
    button.firstElementChild.textContent=names[lang];
    button.lastElementChild.textContent=index!=null?index*2+" ms":splits?["None","없음","なし"][lang]:"—";
  }
  if(!splits){
    id("splitBack").disabled=id("splitNext").disabled=true;
    id("splitValue").textContent=id("splitNotice").textContent="";
  }
}
function updateDifference(){
  const [a,b]=panels.map((p,i)=>p.run.trace[frame+i*clock.delta]);
  const elapsed=clock.event==="elapsed";
  id("splitValue").textContent=elapsed?"|Δx| "+(Math.abs(a.depth-b.depth)*1000).toFixed(3)+" mm":
    ["Event alignment","이벤트 기준","イベント基準"][language()];
  if(id("focusView").open){
    id("loadGap").setAttribute("aria-current",String(elapsed&&loadGap?.gap>0&&frame===loadGap.index));
    if(elapsed&&loadGap)id("splitValue").textContent+=" · |ΔF| "+Math.abs(a.load-b.load).toFixed(1)+" N";
  }
  id("splitBack").disabled=frame<=clock.start;
  id("splitNext").disabled=frame>=clock.end;
  for(const key of Object.keys(splitNames)){
    id("split-"+key).classList.toggle("at-split",elapsed&&frame===splits?.[key]);
  }
}
function inspectSample(index,quantity){
  timing.event="elapsed";
  timing.spanMs=40;
  id("span").value="40";
  configureTime();
  id("signal").value=quantity;
  signal();seek(index,true);
}
function anchorLabels(){
  const button=id("loadGap"),lang=language();
  button.disabled=!loadGap.gap;
  button.textContent=!loadGap.gap?["Equal loads","하중 차이 없음","荷重差なし"][lang]:
    ["Max load gap","최대 하중 차이","最大荷重差"][lang];
  const detail=document.createElement("b");
  detail.textContent=loadGap.gap?(loadGap.index*.002).toFixed(3)+" s · "+loadGap.gap.toFixed(1)+" N":"0 N";
  button.append(detail);
  button.onclick=()=>{
    inspectSample(loadGap.index,"load");
    id("splitNotice").textContent=button.innerText+" · "+panels.map(p=>p.letter+" "+p.run.trace[frame].load.toFixed(1)+" N").join(" · ");
  };
  for(const panel of panels){
    for(const [event,names] of [["contact",["First contact","첫 접촉","初回接触"]],["peak",["Peak load","최대 하중","最大荷重"]]]){
      const button=panel.select("at-"+event);
      const index=eventFrame(panel.run,event);
      const label=names[language()];
      const stamp=index===null?"—":(index*.002).toFixed(3)+" s";
      button.disabled=index===null;
      button.textContent=label;
      const time=document.createElement("b");
      time.textContent=stamp;
      button.append(time);
      button.setAttribute("aria-label",panel.letter+" · "+label+" · "+stamp);
      button.onclick=()=>{
        inspectSample(index,"load");
        const values=panels.map(p=>p.letter+" "+p.run.trace[index].load.toFixed(1)+" N");
        id("splitNotice").textContent=button.getAttribute("aria-label")+" · "+values.join(" · ");
      };
    }
  }
}
for(const key of Object.keys(splitNames))id("split-"+key).onclick=()=>{
  if(!ready||splits?.[key]==null)return;
  inspectSample(splits[key],key==="contact"?"load":"depth");
  id("splitNotice").textContent=splitNames[key][language()]+" · "+id("clock").textContent+" · "+id("splitValue").textContent;
};
for(const [key,step] of [["splitBack",-1],["splitNext",1]])id(key).onclick=()=>{
  seek(frame+step,frame+step<visible.lo||frame+step>visible.hi);
  id("splitNotice").textContent=id("clock").textContent+" · "+id("splitValue").textContent;
};
window.addEventListener("moss:display",()=>{splitLabels();if(ready)draw();});
splitLabels();
function signal(){
  timing.signal=id("signal").value;
  id("threshold").textContent=timing.signal==="load"?"":timing.signal==="depth"?"≥ 24 mm":"≤ 2 mm";
  plot();
}
id("signal").onchange=signal;
signal();
id("rate").onchange=()=>{
  timing.speed=Number(id("rate").value);
  previous=performance.now();startFrame=frame;
};
id("span").onchange=()=>{
  timing.spanMs=Number(id("span").value);
  seek(frame,true);
};
id("sync").onchange=()=>{
  timing.event=id("sync").value;
  configureTime(timing.event!=="elapsed");
  seek(frame,true);
};
id("origin").onclick=()=>seek(clock.anchors[0],true);
function recordFor(selection){
  if(policy)return policy.lookup(selection);
  return report.rows.find(r=>r.timeMs===selection.timeMs&&r.offset===selection.offset&&r.controller===selection.controller);
}
let markPreset=()=>{};
function refresh(){
  markPreset();
  pause();
  ready=false;
  splits=null;splitLabels();
  for(const p of panels)p.select("inspect").disabled=true;
  id("saved").value="";
  id("checked").textContent="";
  for(const panel of panels){
    const {selection,select}=panel;
    if(!policy){
      select("offset").value=selection.offset.toFixed(1);
      select("tau").value=selection.timeMs;
    }
    select("policy").value=selection.controller;
  }
  const compare=id("compare");
  compare.classList.add("pending");
  compare.classList.toggle("preview",!policy&&cutaway&&frame===last&&!camera&&
    settings.every((s,i)=>s.offset===(i?3.3:3.2)&&s.timeMs===20&&s.controller==="Direct"));
  if(!report) return;
  renderMap();
  id("clock").textContent="4.000 s";
  id("scrub").value=last;
  chart.getContext("2d").clearRect(0,0,chart.width,chart.height);
  for(const panel of panels){
    const {selection,select}=panel;
    const trial=recordFor(selection);
    if(policy)select("decision").textContent=trial.correctionMm===null?"No trigger":"Shift "+trial.correctionMm.toFixed(2)+" mm";
    if(atlas){
      select("hold").textContent=(trial.held?"Held from "+trial.stableFrom.toFixed(3)+" s":"No 0.20 s final hold")+
        "   ·   "+trial.impulseNs.toFixed(2)+" N·s total";
    }
    panel.state=trial.state;
    select("stamp").hidden=true;
    select("result").textContent="Final · "+trial.state;
    select("result").style.color=colors[trial.state];
    for(const name of ["first","peak"]) select(name).disabled=true;
    select("first").textContent=trial.contactTime===undefined?"Recorded result":trial.contactTime===null?"No contact":"Contact · "+trial.contactTime.toFixed(3)+" s";
    select("peak").textContent="Peak · "+trial.peakN.toFixed(1)+" N";
    panel.values.forEach((el,i)=>{el.textContent=[trial.depthMm.toFixed(2)+" mm",trial.lateralMm.toFixed(3)+" mm","—"][i];});
    select("phase").textContent="Recorded end";
    if(!runner)continue;
    const key=JSON.stringify(selection);
    if(key!==panel.key){
      panel.run=null;
      panel.key=key;
    }
  }
  if(runner) compute();
}
let revision=0;
const replayControls=["focusOpen","play","scrub","export","figure","traceCsv","saved","span"];
async function compute(){
  const token=++revision;
  id("sync").disabled=true;
  for(const name of replayControls) id(name).disabled=true;
  id("note").textContent="Calculating the two four-second trials…";
  try{
    for(const panel of panels){
      const {selection}=panel;
      if(!panel.run){
        const run=await runner(selection,policy?.modelFor?.(selection)??policy?.weights);
        if(token!==revision)return;
        panel.run=run;
      }
      const {summary}=panel.run;
      const row=recordFor(selection);
      if(atlas){
        const held=summarizeTrace(panel.run.trace);
        if(held.held!==row.held||Math.abs(held.impulseNs-row.impulseNs)>1e-5)throw new Error("Hold or impulse mismatch");
      }
      if(Math.abs(row.depthMm-summary.depth*1000)>1e-5||Math.abs(row.lateralMm-summary.lateral*1000)>1e-5||
        Math.abs(row.peakN-summary.peak)>1e-5||(row.state==="Seated")!==summary.seated){
        throw new Error("Replay does not match the recorded trial");
      }
    }
    loadGap=largestLoadGap(...runs().map(r=>r.trace));
    if(!loadGap){
      id("note").textContent=["Incomplete load or time series. Replay unavailable.","하중이나 시각 기록이 빠져 있어 재생할 수 없습니다.","荷重または時刻の記録に欠損があるため再生できません。"][language()];
      return;
    }
    for(const [index,panel] of panels.entries()){
      const {select}=panel;
      const {contactTime,peakTime,peak}=panel.run.summary;
      const first=select("first"),maximum=select("peak");
      first.disabled=contactTime===null;
      first.textContent=contactTime===null?"No contact":"Contact · "+contactTime.toFixed(3)+" s";
      first.onclick=()=>seekEvent(contactTime,index);
      maximum.disabled=peakTime===null;
      maximum.textContent="Peak · "+peak.toFixed(1)+" N";
      maximum.onclick=()=>seekEvent(peakTime,index);
    }
    configureTime();
    splits=splitFrames(...runs().map(r=>r.trace));splitLabels();
    ready=true;
    pause();
    id("compare").classList.remove("pending","preview");
    for(const name of replayControls) id(name).disabled=false;
    id("note").textContent=panels.every(p=>p.view)?"Drag to rotate both views. Select a contact or peak to align the timeline.":"WebGL unavailable. Both calculated traces and downloads are available.";
    draw();
    if(resume){
      const saved=resume;
      resume=null;
      id("focusOpen").click();
      threshold.value=saved.limit;
      duration.value=saved.duration;
      refreshOver(false);
      if(list.options[saved.index])list.selectedIndex=saved.index;
      describeOver();
      id("overPanel").hidden=false;
      id("overToggle").setAttribute("aria-expanded","true");
      overLabels();
      draw();
    }
  }catch(error){
    if(token!==revision)return;
    id("note").textContent="Replay unavailable. Use the recorded results and CSV below.";
    console.error(error);
  }
}
id("play").onclick=()=>{
  if(animation!==null){pause();return;}
  startFrame=frame===visible.hi?visible.lo:frame;
  previous=performance.now();
  id("play").textContent="Pause";
  animation=requestAnimationFrame(tick);
};
document.addEventListener("keydown",event=>{
  if(!ready||event.altKey||event.metaKey||event.ctrlKey||event.target.matches("button,select,input,a,summary"))return;
  if(event.code==="Space"){event.preventDefault();id("play").click();}
  if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
    event.preventDefault();
    seek(frame+(event.key==="ArrowLeft"?-1:1)*(event.shiftKey?50:1));
  }
});
id("scrub").oninput=event=>seek(Number(event.target.value));
function seekPlot(event){
  if(!ready||event.isPrimary===false)return;
  const box=chart.getBoundingClientRect();
  seek(indexAt(event.clientX-box.left,box.width,visible));
}
chart.onpointerdown=event=>{
  if(event.isPrimary&&event.button===0)chart.setPointerCapture(event.pointerId);
};
chart.onpointermove=event=>{
  if(chart.hasPointerCapture(event.pointerId)&&event.pointerType!=="touch")seekPlot(event);
};
chart.onpointerup=event=>{if(event.button===0)seekPlot(event);};
new ResizeObserver(plot).observe(chart);
id("cut").onclick=()=>{cutaway=!cutaway;draw();};
id("home").onclick=()=>{camera=null;panels.forEach(panel=>panel.view?.setCamera());};
if(!policy){
  id("zoom").onclick=()=>{
    zoom=!zoom;
    id("zoom").setAttribute("aria-pressed",String(zoom));
    id("zoom").textContent=zoom?"Full sweep":"Zoom ±0.5 mm";
    if(report)renderMap();
  };
  id("layer").onchange=id("target").onchange=()=>{if(report)renderMap();};
  // The filled button is the example on screen. None is filled once a setting has been changed by hand.
  const presets={edge:[3.2,"Direct"],trade:[2.1,"Search"],retry:[3.3,"Search"]};
  markPreset=()=>{
    for(const [key,[offset,controller]] of Object.entries(presets)){
      const wanted=[{offset,controller:"Direct"},{offset:controller==="Direct"?3.3:offset,controller}];
      const shown=!directions.active&&wanted.every((one,i)=>
        settings[i].offset===one.offset&&settings[i].controller===one.controller&&settings[i].timeMs===20);
      id(key).setAttribute("aria-pressed",String(shown));
    }
  };
  function preset(offset,controller){
    directions.clear();
    Object.assign(settings[0],{offset,timeMs:20,controller:"Direct"});
    Object.assign(settings[1],{offset:controller==="Direct"?3.3:offset,timeMs:20,controller});
    frame=last;
    id("layer").value=controller;
    refresh();
  }
  for(const [key,value] of Object.entries(presets))id(key).onclick=()=>preset(...value);
  document.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches("input,select,button,a"))return;
    if(!directions.active&&["a","b"].includes(e.key.toLowerCase())){
      id("target").value=e.key.toUpperCase();
      if(report)renderMap();
    }
  });
}
id("share").onclick=async()=>{
  const url=new URL(location.href);
  const params=panelParams();
  for(const key of ["lang","theme"])if(url.searchParams.has(key))params.set(key,url.searchParams.get(key));
  url.search=params;
  url.hash="";
  history.replaceState(null,"",url);
  try{await navigator.clipboard.writeText(url.href);mossSay("View link copied.");}
  catch{mossSay("Copy the updated URL from the address bar.");}
};
function download(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const files=new Map();
let verified=false;
async function digest(bytes){
  if(!globalThis.crypto?.subtle)return null;
  const value=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(value),v=>v.toString(16).padStart(2,"0")).join("");
}
async function read(path){
  const response=await fetch(path);
  if(!response.ok)throw new Error("Missing experiment file");
  const bytes=await response.arrayBuffer();
  files.set(path,{path,bytes:bytes.byteLength,sha256:await digest(bytes)});
  return new TextDecoder().decode(bytes);
}
function currentBundle(){
  const display={lang:document.documentElement.lang,theme:document.documentElement.dataset.theme};
  const link=new URL(location.href);
  const params=panelParams();
  for(const [key,value] of Object.entries(display))params.set(key,value);
  link.search=params;link.hash="";
  const study=atlas?params.has("replicas")?"seeds":"stress":policy?"policy":"insertion";
  return makeBundle({report,panels,study,files,display,verified,time:timeState(),replayUrl:link.href,view:params.toString()});
}
id("figure").onclick=()=>{
  pause();
  const canvas=comparisonFigure(panels,timeState(),report,cutaway);
  canvas.toBlob(blob=>{
    if(blob)download(blob,"fr3-comparison.png");
    else id("note").textContent="Could not create the image. Try saving the traces.";
  });
};
id("export").onclick=()=>download(new Blob([JSON.stringify(currentBundle())],{type:"application/json"}),"fr3-comparison.json");
id("traceCsv").onclick=()=>download(new Blob([tracesCsv(currentBundle())],{type:"text/csv;charset=utf-8"}),"fr3-traces.csv");

const messages={
  format:"Choose a comparison JSON saved by this version of the microscope.",
  conditions:"The trial settings differ. Open the replay link in your saved file.",
  source:"The experiment, simulator or source files differ.",
  summary:"The saved outcome or summary does not match the new run.",
  sample:"At least one saved sample differs from the new run.",
  match:"Both runs match. Checked all 4,002 samples and both outcomes.",
};
id("saved").onchange=async()=>{
  const file=id("saved").files[0],token=revision;
  if(!file)return;
  let result="format";
  try{
    if(file.size<=4*1024*1024){
      const data=JSON.parse(await file.text());
      if(token!==revision||file!==id("saved").files[0])return;
      result=compareSaved(data,currentBundle());
    }
  }catch{result="format";}
  if(token===revision){
    id("checked").dataset.match=String(result==="match");
    id("checked").textContent=messages[result];
  }
};
if(!policy)for(const [name,color] of Object.entries(colors)){
  const span=document.createElement("span");
  span.style.color=color;span.textContent=icons[name]+" "+name;id("legend").append(span);
}
try{
  if(!policy){
    id("layer").value=choice(query.get("layer"),controllers,settings[1].controller);
    id("target").value=query.get("target")==="A"?"A":"B";
    if(zoom){
      id("zoom").setAttribute("aria-pressed","true");
      id("zoom").textContent="Full sweep";
    }
  }
  refresh();
  const modelResponse=fetch("../robots/assets/fr3-socket.mjb").catch(()=>null);
  const data=JSON.parse(await read("study.json"));
  if(policy)await policy.load(read);
  else{
    const continuous=readTrials(await read("feedback/continuous.csv"));
    data.rows.push(...continuous.map(row=>({...row,state:classify(row)})));
  }
  report=data;
  id("note").textContent="Recorded endpoints loaded. Loading simulator…";
  refresh();
  const response=await modelResponse;
  if(!response?.ok) throw new Error("Model unavailable");
  const bytes=new Uint8Array(await response.arrayBuffer());
  const hash=await digest(bytes);
  if(hash!==null&&hash!==report.modelSha256)throw new Error("Model hash mismatch");
  verified=hash!==null;
  const run=createRunner(bytes);
  try{
    const {studio}=await import("./studio.js");
    for(const panel of panels){
      panel.view=studio(panel.select("viewport"),position=>{
        camera=position;
        for(const other of panels) if(other!==panel) other.view?.setCamera(position);
      });
      if(camera) panel.view.setCamera(camera);
    }
  }catch{for(const panel of panels)panel.view=null;}
  runner=run;
  refresh();
}catch(error){
  id("note").textContent="Unable to load the experiment. Download the trial records below.";
  console.error(error);
}
window.addEventListener("moss:display",()=>{plotColors=colorsForPlot();plot();});

new ResizeObserver(()=>{if(ready)draw()}).observe(id("compare"));

// Reuse the live canvases and controls, including their current camera and clock.
const focusView=id("focusView");
function focusLabels(){
  if(focusView.open)anchorLabels();
  id("focusTitle").textContent=id("focusOpen").textContent=["Focus comparison","비교 집중 보기","比較表示"][language()];
  id("focusClose").textContent=["Back to experiment","실험으로 돌아가기","実験に戻る"][language()];
}
focusLabels();
window.addEventListener("moss:display",focusLabels);
const splitAnchor=document.createComment("split controls");
id("splits").before(splitAnchor);
id("focusOpen").onclick=()=>{
  pause();
  id("compare").classList.remove("stack");
  for(const panel of panels){
    const {offset,timeMs}=panel.selection;
    if(!policy)panel.select("tag").textContent=panel.letter+" · "+offset.toFixed(1)+" mm · "+timeMs+" ms";
  }
  focusView.append(id("compare"),id("splits"));
  anchorLabels();
  focusView.showModal();
  draw();
};
id("focusClose").onclick=()=>focusView.close();
focusView.onclose=()=>{
  setOver(false);
  for(const panel of panels)panel.select("tag").textContent=panel.letter;
  focusView.after(id("compare"));
  splitAnchor.after(id("splits"));
  stack(id("stack").getAttribute("aria-pressed")==="true");
  draw();
  id("focusOpen").focus({preventScroll:true});
};

let overlays=null,episodes=[];
const local=(en,ko,ja)=>[en,ko,ja][language()];
const threshold=id("overLimit"),duration=id("overDuration"),list=id("overList");
for(const n of [20,50,100,120,140,150,160,200])threshold.add(new Option("> "+n+" N",n));
for(const n of [10,20,50,100,200])duration.add(new Option("≥ "+n+" ms",n));
threshold.value="140";
duration.value="100";
function overLabels(){
  id("overToggle").textContent=overlays?local("Back","돌아가기","戻る"):local("Load limit","하중 기준","荷重しきい値");
  if(overlays)id("splitTitle").textContent=local("Simulation · outline before excess\nTap the total to jump to 50%","모의실험 · 점선은 하중이 기준을 넘기 직전의 위치\n누적값을 누르면 절반에 이른 시점으로 이동합니다","模擬試験 · 破線は超過直前の位置\n累積値を選ぶと50%の時点に移動します");
  threshold.setAttribute("aria-label",local("Load limit","하중 기준","荷重しきい値"));
  duration.setAttribute("aria-label",local("Minimum duration","기준을 넘어야 하는 최소 시간","最短継続時間"));
  list.setAttribute("aria-label",local("Intervals above limit","초과 구간","超過区間"));
}
function jumpOver(key){
  const item=episodes[list.selectedIndex];
  if(!item)return;
  inspectSample(item[key],"load");
  id("splitNotice").textContent=list.selectedOptions[0].text+" · "+id("clock").textContent;
}
function describeOver(){
  const item=episodes[list.selectedIndex];
  for(const [key,label] of [["before",local("Before","직전","直前")],["start",local("Above","초과","超過")],["peak",local("Peak","최대","最大")],["end",local("Last","마지막","最終")],["recovery",local("≤ limit","기준 이하","基準以下")],["divergence",local("One in contact","한쪽만 접촉","片側のみ接触")]]){
    const button=id("over"+key[0].toUpperCase()+key.slice(1));
    button.hidden=key==="recovery"&&item?.recovery==null;
    button.disabled=item?.[key]==null;
    const caption=key==="end"&&item?.end===last?local("Record end","기록 끝","記録末尾"):label;
    button.textContent=caption;
    const stamp=document.createElement("b");
    stamp.textContent=button.disabled?"—":(item[key]*.002).toFixed(3)+" s";
    button.append(stamp);
    button.onclick=()=>jumpOver(key);
  }
}
function refreshOver(jump){
  const previous=overlays&&episodes[list.selectedIndex];
  const limit=Number(threshold.value);
  overlays=panels.map(p=>({limit,history:excessHistory(p.run.trace,limit),intervals:loadIntervals(p.run.trace,limit,Number(duration.value))}));
  episodes=overlays.flatMap(({intervals},i)=>intervals.map(v=>({...intervalContext(v,...runs().map(r=>r.trace)),letter:panels[i].letter}))).sort((a,b)=>a.start-b.start);
  for(const [i,panel] of panels.entries()){
    const {total,halfway,ms,reentries}=overlays[i].history;
    const button=panel.select("excess");
    button.hidden=false;
    button.disabled=halfway===null;
    const amount=total>0&&total<.001?"<0.001":total.toFixed(3);
    const summary=local("Above","초과","超過")+" "+ms+" ms · "+local("Re-entries "+reentries,"다시 초과 "+reentries+"회","再超過 "+reentries+"回");
    const action=halfway===null?"":local("Half at","절반","半分")+" "+(halfway*.002).toFixed(3)+" s";
    button.querySelector("b").textContent=local("Excess","누적","累積")+" "+amount+" N·s";
    button.querySelector("span").textContent=summary;
    button.title=action;
    button.setAttribute("aria-label",[panel.letter,button.firstChild.textContent,summary,action].join(" · "));
    button.onclick=()=>{
      list.selectedIndex=episodes.findIndex(v=>v.letter===panel.letter&&v.start<=halfway&&halfway<=v.end);
      describeOver();
      inspectSample(halfway,"load");
      id("splitNotice").textContent=button.getAttribute("aria-label");
    };
  }
  list.replaceChildren();
  for(const item of episodes){
    const kind=item.sustained?local("Sustained","지속","継続"):local("Brief","순간","短時間");
    list.add(new Option(item.letter+" · "+(item.start*.002).toFixed(3)+" s · "+kind+" · "+item.ms+" ms"));
  }
  if(previous){
    const same=episodes.findIndex(v=>v.letter===previous.letter&&v.start===previous.start);
    if(same>=0)list.selectedIndex=same;
  }
  list.disabled=!episodes.length;
  if(list.disabled)list.add(new Option(local("No samples above limit","기준을 넘은 구간이 없습니다","超過なし")));
  describeOver();
  if(jump&&episodes.length)jumpOver("peak");
  else draw();
}
function setOver(open){
  id("overToggle").setAttribute("aria-expanded",String(open));
  id("overPanel").hidden=!open;
  if(open)refreshOver(true);
  else{overlays=null;for(const panel of panels)panel.select("excess").hidden=true;splitLabels();if(ready)draw();}
  overLabels();
}
id("overToggle").onclick=()=>setOver(!overlays);
threshold.onchange=()=>refreshOver(true);
duration.onchange=()=>refreshOver(false);
list.onchange=()=>{describeOver();jumpOver("start");};
window.addEventListener("moss:display",()=>{overLabels();if(overlays)refreshOver(false);});
overLabels();

window.addEventListener("pagehide",()=>{
  if(!focusView.open||!overlays||!ready)return;
  const params=panelParams();
  if(id("stack").getAttribute("aria-pressed")==="true")params.set("stack","1");
  try{
    sessionStorage.setItem(resumeKey,JSON.stringify({search:location.search,params:params.toString(),
      limit:threshold.value,duration:duration.value,index:list.selectedIndex}));
  }catch{/* The existing copy-link action still works without storage. */}
});
