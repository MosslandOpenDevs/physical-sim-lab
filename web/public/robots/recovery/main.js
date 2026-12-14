import {buildRig} from "./rig.js";
import {createViewer} from "../view.js";
import {controllers, heights, rolls, measure, readGrid, resultCode, samples, toCsv} from "../landing/probes.js";

const id=name=>document.getElementById(name);
const params=new URLSearchParams(location.search);
function pick(key,list,fallback){
  const value=Number(params.get(key));
  return params.get(key)?.trim() && list.includes(value)?value:fallback;
}
let height=pick("height",heights,48),roll=pick("roll",rolls,31);
const last=samples-1;
let index=Math.round(Number(params.get("frame")));
if(!params.has("frame")||!Number.isFinite(index)||index<0||index>last)index=900;
let collision=params.get("collision")==="1";
let front=params.get("front")==="1",zoom=innerWidth<1050;
let grid,bytes,pair,serial=0,raf,ready=false;
const label={fasterA:"A faster",fasterB:"B faster",onlyA:"Only A recovered",onlyB:"Only B recovered",tie:"Same time",neither:"Neither recovered"};
const glyph={fasterA:"A",fasterB:"B",onlyA:"A+",onlyB:"B+",tie:"=",neither:"×"};
const feet=["Front left","Front right","Rear left","Rear right"];
const at=ms=>ms===null?"—":(ms/1000).toFixed(3)+" s";
const key=()=>height+"/"+roll;
const summaryText=([a,b])=>{
  const code=resultCode(a,b);
  const delta=a.stableMs!==null&&b.stableMs!==null?Math.abs(a.stableMs-b.stableMs):0;
  return label[code]+(delta?" · "+delta+" ms":"");
};
const panels=controllers.map((entry,i)=>{
  const card=id("run").content.firstElementChild.cloneNode(true);
  id("compare").append(card);
  const find=css=>card.querySelector(css);
  find(".tag").textContent=i?"B":"A";
  find("h2").textContent=entry.name;
  const tracks=feet.map(name=>{
    const row=document.createElement("div");
    row.className="track";
    row.textContent=name;
    const canvas=document.createElement("canvas");
    canvas.setAttribute("aria-label",name);
    canvas.setAttribute("role","img");
    canvas.onclick=e=>seek(Math.round(last*e.offsetX/canvas.clientWidth));
    row.append(canvas);
    find(".tracks").append(row);
    return canvas;
  });
  return {find,tracks,values:card.querySelectorAll("dd"),accent:i?"#ffb878":"#72e1d0"};
});

function drawTracks(){
  if(!ready)return;
  const dark=document.documentElement.dataset.theme==="dark";
  panels.forEach(({tracks,accent},side)=>{
    tracks.forEach((canvas,foot)=>{
      const w=Math.round(canvas.clientWidth*2);
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==36)canvas.height=36;
      const ctx=canvas.getContext("2d");
      ctx.clearRect(0,0,w,36);
      ctx.fillStyle=dark?"#243e51":"#dbe6eb";
      ctx.fillRect(0,4,w,28);
      ctx.fillStyle=dark?accent:side?"#964500":"#00685b";
      for(const [start,end] of pair[side].intervals[foot]) {
        ctx.fillRect(start*w/last,4,Math.max(1,(end-start)*w/last),28);
      }
      ctx.fillStyle=dark?"white":"#102431";
      ctx.fillRect(Math.max(0,Math.min(w-3,index*w/last-1)),0,3,36);
    });
  });
}
function draw(){
  if(!ready)return;
  id("clock").textContent=at(index*2);
  id("scrub").value=index;
  id("scrub").setAttribute("aria-valuetext",(index*.002).toFixed(3)+" seconds");
  panels.forEach(({viewer,values},i)=>{
    const frame=pair[i].trace[index];
    pair[i].pose(index);
    viewer?.draw(frame.feet,collision);
    values[0].textContent=frame.tilt.toFixed(1)+"°";
    values[1].textContent=(100*frame.height).toFixed(1)+" cm";
    values[2].textContent=feet.filter((_,j)=>frame.feet&(1<<j)).length+" / 4";
  });
  drawTracks();
}
function stop(){
  cancelAnimationFrame(raf);
  raf=undefined;
  id("play").textContent=index===last?"Replay":"Play";
}
function seek(i){
  if(!ready)return;
  index=Math.min(last,Math.max(0,i));
  stop();
  draw();
}
id("play").onclick=()=>{
  if(!ready)return;
  if(raf!==undefined)return stop();
  if(index===last)index=0;
  let cursor=index,previous=performance.now();
  id("play").textContent="Pause";
  function tick(now){
    cursor+=Math.max(0,now-previous)*Number(id("speed").value)/2;
    previous=now;
    index=Math.min(last,Math.round(cursor));
    draw();
    if(index===last)stop();
    else raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
};
id("scrub").oninput=e=>seek(+e.target.value);
function camera(isFront){
  front=isFront;
  panels.forEach(p=>p.viewer?.setLandingView(front,height>=60));
}
id("collision").setAttribute("aria-pressed",collision);
id("collision").onclick=()=>{
  collision=!collision;
  id("collision").setAttribute("aria-pressed",collision);
  draw();
};
id("front").onclick=()=>camera(true);
id("orbit").onclick=()=>camera(false);
window.addEventListener("moss:display",drawTracks);
new ResizeObserver(drawTracks).observe(id("compare"));
const reading=(h,r,rows)=>h+" cm · "+r+"° · "+summaryText(rows)+" · A "+at(rows[0].stableMs)+" · B "+at(rows[1].stableMs);
function renderGrid(focus=false){
  const host=id("grid");
  host.replaceChildren();
  const start=Math.max(0,Math.min(rolls.length-11,rolls.indexOf(roll)-5));
  const visible=zoom?rolls.slice(start,start+11):rolls;
  host.classList.toggle("zoomed",zoom);
  host.style.setProperty("--cols",visible.length);
  id("zoom").textContent=zoom?"Full sweep":"Zoom around selection";
  id("zoom").setAttribute("aria-pressed",zoom);
  host.append(document.createElement("span"));
  for(const r of visible){
    const tick=document.createElement("span");
    tick.className="tick";
    if(zoom||r%8===0)tick.textContent=r+"°";
    host.append(tick);
  }
  let current;
  for(const h of heights){
    const tick=document.createElement("span");
    tick.textContent=h;
    host.append(tick);
    for(const r of visible){
      const rows=grid.get(h+"/"+r);
      const cell=document.createElement("button");
      cell.className="cell";
      const code=resultCode(...rows);
      cell.dataset.code=code;
      cell.textContent=glyph[code];
      const chosen=h===height&&r===roll;
      cell.tabIndex=chosen?0:-1;
      cell.setAttribute("aria-pressed",chosen);
      const text=reading(h,r,rows);
      cell.title=text;
      cell.setAttribute("aria-label",text);
      if(chosen)current=cell;
      cell.onpointerenter=()=>id("reading").textContent=text;
      cell.onclick=()=>change(h,r,index,true);
      cell.onkeydown=e=>{
        const dir={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowDown:[4,0],ArrowUp:[-4,0]}[e.key];
        if(!dir)return;
        e.preventDefault();
        const nh=h+dir[0],nr=r+dir[1];
        if(heights.includes(nh)&&rolls.includes(nr))change(nh,nr,index,true);
      };
      host.append(cell);
    }
  }
  if(focus)current.focus({preventScroll:true});
  const box=host.parentElement;
  const pos=current.getBoundingClientRect().left-box.getBoundingClientRect().left;
  if(pos<0||pos+current.offsetWidth>box.clientWidth)box.scrollLeft+=pos-box.clientWidth/2;
  host.onpointerleave=()=>id("reading").textContent=reading(height,roll,grid.get(key()));
  host.onpointerleave();
}
function enable(value){
  ready=value;
  for(const name of ["play","scrub","trace"])id(name).disabled=!value;
  for(const {find} of panels)for(const name of [".first",".settle"])find(name).disabled=!value;
}
function paintSummary(rows){
  id("difference").textContent=summaryText(rows);
  rows.forEach(({stableMs,firstFootMs,nonFootMs,failure},i)=>{
    const {find}=panels[i];
    find(".verdict").textContent=failure??"Stabilized · "+at(stableMs);
    const first=find(".first"),settle=find(".settle");
    first.textContent="First foot · "+at(firstFootMs);
    first.onclick=()=>seek(firstFootMs/2);
    const marker=stableMs??nonFootMs??3000;
    settle.textContent=(stableMs!==null?"Stable":nonFootMs!==null?"Non-foot contact":"Final")+" · "+at(marker);
    settle.onclick=()=>seek(marker/2);
  });
}
function ranges(trace,foot){
  const result=[];
  for(let i=0;i<trace.length;i++)if(trace[i].feet&(1<<foot)){
    const start=i;
    while(i+1<trace.length && trace[i+1].feet&(1<<foot))i++;
    result.push([start,i+1]);
  }
  return result;
}
async function change(h,r,frame,focus=false){
  const ticket=++serial;
  height=h;roll=r;index=frame;
  stop();enable(false);
  id("height").value=h;
  id("roll").value=r;
  const expected=grid.get(key());
  paintSummary(expected);
  renderGrid(focus);
  id("note").textContent="Recomputing both landings…";
  id("compare").classList.add("loading");
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(serial!==ticket)return;
  const next=[];
  try {
    for(const i of [0,1])next.push(await measure(bytes,h,r,i,true));
    if(serial!==ticket){next.forEach(item=>item.run.dispose());return;}
    if(toCsv(next.map(x=>x.summary))!==toCsv(expected))throw new Error("Recorded landing mismatch");
    next.forEach((item,i)=>{
      item.intervals=feet.map((_,foot)=>ranges(item.trace,foot));
      panels[i].viewer?.load(item.run);
    });
    pair?.forEach(item=>item.run.dispose());
    pair=next;
    enable(true);
    camera(front);
    draw();
    id("compare").classList.remove("loading");
    id("note").textContent=panels.every(p=>p.viewer)?"Both runs match the recorded data. Drag either view to rotate both cameras.":"WebGL unavailable. Both calculated traces and downloads are available.";
  }catch(error){
    next.forEach(item=>item.run.dispose());
    enable(false);
    id("note").textContent="Replay unavailable. Use the recorded results and CSV below.";
    console.error(error);
  }
}
id("link").onclick=async()=>{
  const url=new URL(location.href);
  for(const [k,v] of Object.entries({height,roll,frame:index,front:+front,collision:+collision}))url.searchParams.set(k,v);
  url.hash="";
  history.replaceState(null,"",url);
  try{await navigator.clipboard.writeText(url.href);id("note").textContent="View link copied.";}
  catch{id("note").textContent="Copy the updated URL from the address bar.";}
};
id("trace").onclick=()=>{
  if(!ready)return;
  const csv=["baseCm,rollDeg,controller,timeMs,heightM,tiltDeg,FL,FR,RL,RR,nonFootContactSoFar"];
  pair.forEach(({trace},i)=>trace.forEach((t,n)=>{
    csv.push([height,roll,i,n*2,t.height,t.tilt,...feet.map((_,j)=>(t.feet>>j)&1),+t.fallen].join(","));
  }));
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv.join("\n")+"\n"],{type:"text/csv"}));
  a.download="go2-"+height+"cm-"+roll+"deg.csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
try {
  const response=await fetch("../landing/recovery.csv");
  if(!response.ok)throw new Error("Missing results");
  grid=readGrid(await response.text());
  const counts=new Map();
  for(const rows of grid.values()){
    const code=resultCode(...rows);
    counts.set(code,1+(counts.get(code)||0));
  }
  for(const code of Object.keys(label)){
    if(!counts.has(code))continue;
    const chip=document.createElement("span");
    chip.dataset.code=code;
    chip.textContent=glyph[code]+" · "+label[code];
    const total=document.createElement("b");
    total.textContent=counts.get(code);
    chip.append(total);
    id("tally").append(chip);
  }
  for(const h of heights)id("height").add(new Option(h+" cm",h));
  for(const r of rolls)id("roll").add(new Option(r+"°",r));
  id("height").value=height;
  id("roll").value=roll;
  renderGrid();paintSummary(grid.get(key()));
  id("zoom").onclick=()=>{zoom=!zoom;renderGrid();};
  const model=await fetch("../assets/go2.mjb");
  if(!model.ok)throw new Error("Missing model");
  bytes=new Uint8Array(await model.arrayBuffer());
  panels.forEach(({find,accent},i)=>{
    try{
      const landing={buildRig,accent,onOrbit:(position,target)=>panels[1-i].viewer?.setOrbit(position,target)};
      panels[i].viewer=createViewer(find(".viewport"),{landing});
    }catch{find(".viewport").hidden=true;}
  });
  id("baseline").onclick=()=>change(40,8,83);
  id("reverse").onclick=()=>change(40,28,221);
  id("tip").onclick=()=>change(48,31,900);
  id("height").onchange=id("roll").onchange=()=>change(+id("height").value,+id("roll").value,index);
  await change(height,roll,index);
}catch(error){
  id("note").textContent="Unable to load the experiment. Download the trial records below.";
  console.error(error);
}
