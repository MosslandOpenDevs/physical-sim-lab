import { palette } from "../ui/colors.js";
import {setupAtlas} from "./stress/atlas.js";
import {summarizeTrace} from "./stress/metrics.js";
import {setupPolicy} from "./feedback/panel.js";
import {readTrials,classify} from "./feedback/data.js";
import {createRunner} from "./runner.js";
import {setupDirections} from "./directions.js";

const id=name=>document.getElementById(name);
const query=new URLSearchParams(location.search);
let zoom=false;
const colors={"Seated":"#63d9bd","Blocked":"#ff876e","Outside tolerance":"#ffcc71","Partial":"#ac9aff"};
const icons={"Seated":"●","Partial":"◆","Outside tolerance":"▲","Blocked":"×"};
const controllers=["Direct","Search","Continuous"], constants=[10,20,30], last=2000;
const inRange=(v,min,max,initial)=>Number.isFinite(v)&&v>=min&&v<=max?v:initial;
const choice=(v,list,initial)=>list.includes(v)?v:initial;
const settings=["a","b"].map((key,i)=>({
  offset:Math.round(inRange(query.get(key)?.trim()?Number(query.get(key)):NaN,-5,5,3.2+i*.1)*10)/10,
  timeMs:choice(Number(query.get(key+"t")),constants,20),
  controller:choice(query.get(key+"c"),controllers,"Direct"),
}));
let frame=/^\d+$/.test(query.get("frame"))?inRange(Number(query.get("frame")),0,last,last):last;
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
const precision=policy?2:1;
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
function loadCeiling(){
  return Math.max(180,...panels.map(p=>Math.ceil(p.run.summary.peak/30)*30));
}
function plot(){
  if(!ready) return;
  const w=chart.clientWidth,h=chart.clientHeight;
  if(!w) return;
  const ratio=Math.min(devicePixelRatio,2);
  if(chart.width!==Math.floor(w*ratio))chart.width=w*ratio;
  if(chart.height!==Math.floor(h*ratio))chart.height=h*ratio;
  const ctx=chart.getContext("2d");
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const x=i=>36+(w-60)*i/last;
  const max=loadCeiling();
  const y=force=>h-24-(h-38)*force/max;
  ctx.font="12px monospace";
  ctx.fillStyle=palette.muted;
  for(const v of [0,max/3,2*max/3,max]){
    ctx.fillText(v,0,y(v)+4);
    ctx.fillRect(36,y(v),w-60,.35);
  }
  for(let i=0;i<=4;i++) ctx.fillText(i+"s",x(i*500)-6,h-4);
  panels.forEach(({run},side)=>{
    ctx.strokeStyle=side?palette.b:palette.a;
    ctx.lineWidth=2;
    ctx.beginPath();
    run.trace.forEach((sample,i)=>ctx.lineTo(x(i),y(sample.load)));
    ctx.stroke();
  });
  ctx.fillStyle=palette.ink;
  ctx.fillRect(x(frame),4,1,h-25);
}
function draw(){
  if(!ready) return;
  id("scrub").value=frame;
  id("scrub").setAttribute("aria-valuetext",(frame*.002).toFixed(3)+" seconds");
  id("clock").textContent=(frame*.002).toFixed(3)+" s";
  id("cut").setAttribute("aria-pressed",String(cutaway));
  const clearance=Math.max(0,...panels.map(p=>-p.run.trace[frame].depth*1000));
  for(const panel of panels){
    const row=panel.run.trace[frame];
    const values=[(row.depth*1000).toFixed(2)+" mm",(row.lateral*1000).toFixed(3)+" mm",row.load.toFixed(1)+" N"];
    panel.values.forEach((el,i)=>{el.textContent=values[i];});
    panel.select("phase").textContent=(row.attempt?"Retry "+row.attempt+" · ":"")+(row.load>.05?"Contact":"Free");
    panel.view?.draw(panel.run,frame,cutaway,clearance);
  }
  plot();
}
function pause(){
  cancelAnimationFrame(animation);
  animation=null;
  id("play").textContent=frame===last?"Replay":"Play";
}
function seek(index){
  frame=Math.max(0,Math.min(last,index));
  pause();
  draw();
}
function tick(now){
  frame=Math.min(last,startFrame+Math.floor((now-previous)/2));
  draw();
  if(frame===last) pause();
  else animation=requestAnimationFrame(tick);
}
function recordFor(selection){
  if(policy)return policy.lookup(selection);
  return report.rows.find(r=>r.timeMs===selection.timeMs&&r.offset===selection.offset&&r.controller===selection.controller);
}
function refresh(){
  pause();
  ready=false;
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
async function compute(){
  const token=++revision;
  for(const name of ["play","scrub","export","figure"]) id(name).disabled=true;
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
    for(const panel of panels){
      const {select}=panel;
      const {contactTime,peakTime,peak}=panel.run.summary;
      const first=select("first"),maximum=select("peak");
      first.disabled=contactTime===null;
      first.textContent=contactTime===null?"No contact":"Contact · "+contactTime.toFixed(3)+" s";
      first.onclick=()=>seek(Math.round(contactTime/.002));
      maximum.disabled=peakTime===null;
      maximum.textContent="Peak · "+peak.toFixed(1)+" N";
      maximum.onclick=()=>seek(Math.round(peakTime/.002));
    }
    ready=true;
    id("compare").classList.remove("pending","preview");
    for(const name of ["play","scrub","export","figure"]) id(name).disabled=false;
    id("note").textContent=panels.every(p=>p.view)?"Drag to rotate both views. Select a contact or peak to align the timeline.":"WebGL unavailable. Both calculated traces and downloads are available.";
    draw();
  }catch(error){
    if(token!==revision)return;
    id("note").textContent="Replay unavailable. Use the recorded results and CSV below.";
    console.error(error);
  }
}
id("play").onclick=()=>{
  if(animation!==null){pause();return;}
  startFrame=frame===last?0:frame;
  previous=performance.now();
  id("play").textContent="Pause";
  animation=requestAnimationFrame(tick);
};
document.addEventListener("keydown",event=>{
  if(!ready||event.altKey||event.metaKey||event.ctrlKey||event.target.matches("button,select,input,a"))return;
  if(event.code==="Space"){event.preventDefault();id("play").click();}
  if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
    event.preventDefault();
    seek(frame+(event.key==="ArrowLeft"?-1:1)*(event.shiftKey?50:1));
  }
});
id("scrub").oninput=event=>seek(Number(event.target.value));
chart.onclick=event=>ready&&seek(Math.round((event.offsetX-36)/(chart.clientWidth-60)*last));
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
  function preset(offset,controller){
    directions.clear();
    Object.assign(settings[0],{offset,timeMs:20,controller:"Direct"});
    Object.assign(settings[1],{offset:controller==="Direct"?3.3:offset,timeMs:20,controller});
    frame=last;
    id("layer").value=controller;
    refresh();
  }
  id("edge").onclick=()=>preset(3.2,"Direct");
  id("trade").onclick=()=>preset(2.1,"Search");
  document.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches("input,select,button,a"))return;
    if(!directions.active&&["a","b"].includes(e.key.toLowerCase())){
      id("target").value=e.key.toUpperCase();
      if(report)renderMap();
    }
  });
  id("retry").onclick=()=>preset(3.3,"Search");
}
id("share").onclick=async()=>{
  const url=new URL(location.href);
  const params=panelParams();
  for(const key of ["lang","theme"])if(url.searchParams.has(key))params.set(key,url.searchParams.get(key));
  url.search=params;
  url.hash="";
  history.replaceState(null,"",url);
  try{await navigator.clipboard.writeText(url.href);id("note").textContent="View link copied.";}
  catch{id("note").textContent="Copy the updated URL from the address bar.";}
};
function download(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
id("figure").onclick=()=>{
  const canvas=document.createElement("canvas");
  canvas.width=1800;canvas.height=760;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#09141d";ctx.fillRect(0,0,1800,760);
  ctx.font="bold 42px sans-serif";ctx.fillStyle="white";
  const t=window.MossI18n?.t ?? (text=>text);
  ctx.fillText("FR3   /   "+t("Plug normal load (N)")+(atlas?"   ·   "+settings[0].tiltDeg+"°   ·   μ "+settings[0].friction:policy?"   ·   "+t("Centroid bias")+" "+settings[0].bias+" mm":""),70,72);
  ctx.font="26px monospace";ctx.fillStyle="#b7c5ce";
  const max=loadCeiling();
  for(const v of [0,max/3,2*max/3,max]){
    const y=620-450*v/max;
    ctx.fillText(v,55,y+8);ctx.fillRect(130,y,1580,1);
  }
  for(let i=0;i<=4;i++) ctx.fillText(i+" s",110+395*i,665);
  panels.forEach(({letter,selection,run},i)=>{
    ctx.strokeStyle=ctx.fillStyle=i?"#ffb878":"#72e1d0";
    ctx.lineWidth=3;
    ctx.fillText(letter+"   "+t(selection.controller)+"   "+selection.offset.toFixed(precision)+" mm   "+selection.timeMs+" ms   "+t("Peak")+" "+run.summary.peak.toFixed(1)+" N",70+840*i,132);
    ctx.beginPath();
    run.trace.forEach((sample,index)=>ctx.lineTo(130+1580*index/last,620-450*sample.load/max));
    ctx.stroke();
  });
  ctx.fillStyle="#b7c5ce";ctx.font="22px monospace";
  ctx.fillText("Mossland Physical Simulation Lab    /    "+report.engine+"   ·   "+t("2 ms steps")+"   ·   "+t("Simulated contact forces"),70,724);
  canvas.toBlob(blob=>download(blob,"fr3-load.png"));
};
id("export").onclick=()=>{
  const data={engine:report.engine,modelSha256:report.modelSha256,stepSeconds:.002,view:panelParams().toString(),
    units:{depth:"m",lateral:"m",side:"m",load:"N",time:"s",q:"rad",impulseNs:"N s",stableFrom:"s",tiltDeg:"degrees",centroidMm:"mm",correction:"mm",point:"m, world coordinates",offset:"mm",timeMs:"ms"},
    runs:panels.map(p=>({settings:p.selection,summary:p.run.summary,feedback:p.run.feedback,stability:summarizeTrace(p.run.trace),trace:p.run.trace}))};
  download(new Blob([JSON.stringify(data)],{type:"application/json"}),"fr3-comparison.json");
};
if(!policy)for(const [name,color] of Object.entries(colors)){
  const span=document.createElement("span");
  span.style.color=color;span.textContent=icons[name]+" "+name;id("legend").append(span);
}
try{
  if(!policy)id("layer").value=settings[1].controller;
  refresh();
  const modelResponse=fetch("../robots/assets/fr3-socket.mjb").catch(()=>null);
  const data=await (await fetch("study.json")).json();
  if(policy)await policy.load();
  else{
    const continuous=readTrials(await (await fetch("feedback/continuous.csv")).text());
    data.rows.push(...continuous.map(row=>({...row,state:classify(row)})));
  }
  report=data;
  id("note").textContent="Recorded endpoints loaded. Loading simulator…";
  refresh();
  const response=await modelResponse;
  if(!response?.ok) throw new Error("Model unavailable");
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(crypto.subtle){
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
    if(hash!==report.modelSha256)throw new Error("Model hash mismatch");
  }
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
window.addEventListener("moss:display", plot);
