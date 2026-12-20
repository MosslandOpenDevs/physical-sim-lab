import {studios,views as defaults} from "../balance/studio.js";
import {parseSelection} from "../balance/selection.js";
import {courseLayer} from "./terrain-view.js";
import {courses,fields} from "./courses.js";
import {t,name,examples,scene,units} from "./terrain-labels.js";

const views={...defaults,oblique:[-1.55,-2.75,1.04],feet:[-.82,-1.22,.54]};
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const v=parseSelection(params);
const ids=["a","b"].map((k,i)=>courses.find(c=>c.id===params.get(k))?.id??examples[0][i]);
const clamp=n=>Math.min(7998,Math.max(0,Math.round(n/2)*2));
v.ms=/^\d{1,5}$/.test(params.get("ms"))?clamp(+params.get("ms")):null;
v.metric=Object.hasOwn(units,params.get("metric"))?params.get("metric"):"clearance";
const cards=ids.map((_,i)=>{
  const node=$("card").content.firstElementChild.cloneNode(true);
  document.querySelector(".twins").append(node);
  node.querySelector("b").textContent=i?"B":"A";
  const select=node.querySelector("select");
  select.setAttribute("aria-label",i?"B":"A");
  select.onchange=()=>{ids[i]=select.value;load();};
  return sel=>node.querySelector(sel);
});
const worker=new Worker(new URL("./terrain-worker.js",import.meta.url),{type:"module"});
const cache=new Map();
let stage,runs,flat,first,frame,epoch,playing=false,busy=true,notice="loading",version=0;
const archive=fetch("terrain.json").then(r=>r.json());
function status(k){
  notice=k;$("status").textContent=$("pending").textContent=t(k);
  $("pending").hidden=!["error","loading"].includes(k);
}
function request(id){
  if(!cache.has(id)){
    cache.set(id,new Promise((resolve,reject)=>{
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.run??data.geometry);
      worker.onerror=reject;
      worker.postMessage(id);
    }));
  }
  return cache.get(id);
}
function sync(){
  if(busy)return;
  const q=scene(...ids,v.ms,v.metric);
  q.set("camera",v.camera);q.set("rate",v.rate);
  if(v.ghost)q.set("ghost","1");
  if(v.orbit)q.set("orbit",v.orbit.map(n=>n.toFixed(6)).join(","));
  history.replaceState(null,"","?"+q);
}
function options(el,list,value,label){
  el.replaceChildren(...list.map(k=>new Option(label(k),k)));el.value=value;
}
function labels(){
  for(const el of document.querySelectorAll("[data-t]"))el.textContent=t(el.dataset.t);
  options($("camera"),Object.keys(views),v.camera,k=>t(k==="feet"?"feetView":k));
  options($("rate"),[.1,.25,.5,1],v.rate,k=>k+"×");
  options($("metric"),Object.keys(units),v.metric,k=>t(k)+" · "+units[k]);
  $("ghost").checked=v.ghost;
  $("play").textContent=t(playing?"pause":"play");
  const label=id=>name(courses.find(c=>c.id===id));
  $("presets").replaceChildren(...examples.map(([a,b,ms])=>{
    const btn=document.createElement("button");
    btn.textContent=label(a)+" ↔ "+label(b);
    btn.classList.toggle("active",a===ids[0]&&b===ids[1]);
    btn.onclick=()=>{ids.splice(0,2,a,b);load(ms);};
    return btn;
  }));
  cards.forEach((card,k)=>options(card("select"),courses.map(c=>c.id),ids[k],label));
  status(notice);
}
function graph(){
  const series=runs.map(r=>r.series[v.metric]);
  const max=Math.max(...series[0],...series[1]),min=Math.min(...series[0],...series[1]);
  const y=n=>95-90*(n-min)/(max-min||1);
  $("graph").innerHTML=series.map((s,i)=>{
    const color=i?"var(--reference)":"var(--shaded)";
    const points=Array.from(s,(n,j)=>(1000*j/3999).toFixed(2)+","+y(n).toFixed(2)).join(" ");
    const x=runs[i].summary.fall*1000/7998;
    return `<polyline points="${points}" stroke="${color}" fill="none" stroke-width="2" vector-effect="non-scaling-stroke"/>`+
      (x?`<path d="M${x} 0v100" stroke="${color}" stroke-dasharray="4 4"/>`:"");
  }).join("");
  $("max").textContent=max.toFixed(2);$("min").textContent=min.toFixed(2);
}
function draw(ms){
  if(busy)return;
  v.ms=clamp(ms);
  $("time").textContent=v.ms+" ms";$("scrub").value=v.ms;
  $("cursor").style.left=100*v.ms/7998+"%";
  const i=v.ms/2;
  cards.forEach((card,k)=>{
    const r=runs[k];
    stage.panels[k].draw(r,flat,i,v);
    for(const b of card(".events").children)b.classList.toggle("current",+b.value===v.ms);
    for(const el of card(".stats").children){
      const key=el.dataset.key;
      el.lastChild.textContent=r.series[key][i].toFixed(key==="clearance"||key==="loadedSpeed"?2:1)+" "+units[key];
    }
  });
}
function refresh(){
  labels();if(busy)return;
  cards.forEach((card,k)=>{
    stage.panels[k].theme(document.documentElement.dataset.theme==="light");
    const s=runs[k].summary;
    card(".cap strong").textContent=t(s.result);
    card(".stats").innerHTML=["clearance","tiltDeg","loadedSpeed","leftN","rightN"].map(key=>
      `<span data-key="${key}">${t(key)}<strong></strong></span>`).join("");
    card(".events").replaceChildren(...["entry","impact","peakMs","fall"].filter(key=>s[key]!=null)
      .sort((a,b)=>s[a]-s[b]).map(key=>{
        const btn=document.createElement("button");
        btn.dataset.key=key;btn.value=s[key];btn.innerHTML=t(key==="impact"?s.hit.body:key)+"<b>"+s[key]+" ms</b>";
        btn.onclick=()=>{if(key==="peakMs"){v.metric="loadedSpeed";$("metric").value=v.metric;graph();}seek(s[key]);};
        return btn;
      }));
  });
  graph();draw(v.ms);sync();
}
function stop(){
  playing=false;cancelAnimationFrame(frame);$("play").textContent=t("play");
}
function seek(ms){if(!busy){stop();draw(ms);sync();}}
function play(now){
  const ms=(now-epoch)*v.rate;
  if(ms>=7998)return seek(7998);
  draw(ms);frame=requestAnimationFrame(play);
}
$("play").onclick=()=>{
  if(playing)return seek(v.ms);
  playing=true;$("play").textContent=t("pause");
  epoch=performance.now()-(v.ms===7998?0:v.ms)/v.rate;
  frame=requestAnimationFrame(play);
};
$("scrub").oninput=()=>seek(+$("scrub").value);
const plot=document.querySelector(".plot");
plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);seek((e.clientX-plot.getBoundingClientRect().left)*7998/plot.clientWidth);};
plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))seek((e.clientX-plot.getBoundingClientRect().left)*7998/plot.clientWidth);};
$("before").onclick=()=>seek(first-100);
$("start").onclick=()=>seek(0);
$("rate").onchange=()=>{v.rate=+$("rate").value;seek(v.ms);};
$("metric").onchange=()=>{v.metric=$("metric").value;graph();sync();};
$("camera").onchange=()=>{
  v.camera=$("camera").value;v.orbit=null;
  stage?.panels.forEach(p=>p.orient(views[v.camera]));seek(v.ms);
};
$("ghost").onchange=()=>{v.ghost=$("ghost").checked;seek(v.ms);};
$("share").onclick=async()=>{
  seek(v.ms);
  try{await navigator.clipboard.writeText(location.href);$("share").textContent=t("copied");setTimeout(()=>$("share").textContent=t("share"),1500);}
  catch{prompt(t("share"),location.href);}
};
$("export").onclick=()=>{
  const rows=["side,course,ms,clearance_m,tilt_deg,left_N,right_N,loaded_ankle_mps,x_m,y_m,z_m,peak_abs_torque_Nm,com_z_m"];
  runs.forEach((r,k)=>{
    for(let i=0;i<4000;i++)rows.push([k?"B":"A",ids[k],2*i,...fields.map(f=>r.series[f][i])].join(","));
  });
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([rows.join("\n")+"\n"],{type:"text/csv"}));
  a.download="g1-"+ids.join("-")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
function fail(error){stop();status("error");console.error(error);}
let queue=Promise.resolve();
function load(ms=null){
  const id=++version;
  stop();busy=true;status("loading");labels();
  document.querySelector("main").setAttribute("aria-busy","true");
  for(const el of document.querySelectorAll(".timeline button,.timeline select,#scrub,#share,#export"))el.disabled=true;
  queue=queue.then(async()=>{
    if(id!==version)return;
    if(!stage)stage=await studios(cards.map(c=>c(".robot")),await request("geometry"),pos=>{v.orbit=pos;sync();},fail,courseLayer);
    flat=await request("flat");
    const a=await request(ids[0]);if(id!==version)return;
    const b=await request(ids[1]);if(id!==version)return;
    const rows=await archive;
    if(id!==version)return;
    runs=[a,b];
    status(runs.every(r=>JSON.stringify(r.summary)===JSON.stringify(rows.find(s=>s.id===r.course.id)))?"verified":"mismatch");
    const falls=runs.map(r=>r.summary.fall).filter(n=>n!==null);
    first=falls.length?Math.min(...falls):null;
    v.ms=ms??(first===null?2600:first-100);
    stage.panels.forEach(p=>p.orient(v.orbit??views[v.camera]));
    for(const el of document.querySelectorAll(".timeline button,.timeline select,#scrub,#share,#export"))el.disabled=false;
    $("before").disabled=first===null;
    $("ghost").disabled=!stage.surface;if(!stage.surface)v.ghost=false;
    document.querySelector("main").removeAttribute("aria-busy");
    busy=false;refresh();
    for(const key of cache.keys())if(!["geometry","flat",...ids].includes(key))cache.delete(key);
  }).catch(fail);
}
window.addEventListener("moss:display",refresh);
load(v.ms);
