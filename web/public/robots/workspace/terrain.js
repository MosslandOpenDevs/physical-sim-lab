import {supportAt,supportWindows} from "./support.js";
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
  const facts=document.createElement("div");
  facts.innerHTML='<div class="stats"></div><div class="events"></div>';
  document.querySelector(".facts").append(facts);
  return sel=>node.querySelector(sel)??facts.querySelector(sel);
});
const worker=new Worker(new URL("./terrain-worker.js",import.meta.url),{type:"module"});
const cache=new Map();
const shown=["clearance","tiltDeg","loadedSpeed","leftN","rightN"];
const share={};
let stage,runs,rows,flat,first,frame,epoch,playing=false,busy=true,notice="loading",version=0,fresh=v.ms===null;
const archive=fetch("terrain.json").then(r=>r.json()).then(list=>{rows=list;recorded();});
// The two stills show the pair and the moment that open without a link.
const opening=v.camera==="oblique"&&!v.orbit&&(v.ms===null||v.ms===examples[0][2]);
function waiting(){
  const still=opening&&!runs&&examples[0].slice(0,2).every((id,i)=>id===ids[i]);
  cards.forEach((card,k)=>{
    const done=share[ids[k]];
    card(".robot").classList.toggle("still",still);
    card(".robot").classList.toggle("blank",!runs);
    // If the replay fails, the still stays and keeps its label.
    const failed=notice==="error";
    card(".wait").hidden=!busy||(failed&&!still);
    card("progress").hidden=failed;
    card(".wait span").textContent=failed?t("still"):(still?t("still")+" · ":"")+(done?t("computing")+" "+Math.round(100*done)+"%":t("preparing"));
    if(done)card("progress").value=done;else card("progress").removeAttribute("value");
  });
}
function status(k){
  notice=k;$("status").textContent=t(k);
  $("pending").hidden=k!=="error";
  $("pending").textContent=t(k);
  waiting();
}
function request(id){
  if(!cache.has(id)){
    cache.set(id,new Promise((resolve,reject)=>{
      worker.onmessage=({data})=>{
        if(data.progress!==undefined){share[id]=data.progress;waiting();return;}
        if(data.error)reject(Error(data.error));else resolve(data.run??data.geometry);
      };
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
  q.set("lang",document.documentElement.lang);
  history.replaceState(null,"","?"+q);
}
function options(el,list,value,label){
  el.replaceChildren(...list.map(k=>new Option(label(k),k)));el.value=value;
}
function labels(){
  document.title=t("title")+" · Mossland Lab";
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
  cards.forEach((card,k)=>{
    options(card("select"),courses.map(c=>c.id),ids[k],label);
    card(".stats").innerHTML=shown.map(key=>`<span data-key="${key}">${t(key)}<strong>—</strong></span>`).join("");
  });
  recorded();
  status(notice);
}
// The archive already holds both outcomes and event times, so they appear
// before the replay. The replay is then compared with the same records.
function recorded(){
  if(!rows)return;
  cards.forEach((card,k)=>{
    const s=rows.find(row=>row.id===ids[k]);
    card(".cap strong").textContent=t(s.result);
    card(".events").replaceChildren(...["entry","impact","peakMs","fall"].filter(key=>s[key]!=null)
      .sort((a,b)=>s[a]-s[b]).map(key=>{
        const btn=document.createElement("button");
        btn.disabled=busy;
        btn.dataset.key=key;btn.value=s[key];btn.innerHTML=t(key==="impact"?s.hit.body:key)+"<b>"+s[key]+" ms</b>";
        btn.onclick=()=>{if(key==="peakMs"){v.metric="loadedSpeed";$("metric").value=v.metric;graph();}seek(s[key]);};
        return btn;
      }));
  });
}
let windows=[];
function supportText(){
  const ms=v.ms;
  const index=windows.findIndex(w=>ms>=w.start&&ms<w.end);
  const now=windows[index];
  $("windowCount").textContent=(now?(index+1)+"/":"")+windows.length;
  for(const [k,id] of ["loadA","loadB"].entries()){
    const series=runs[k].series,i=ms/2;
    const [pattern,left,right]=$(id).children;
    pattern.textContent=(k?"B · ":"A · ")+t("foot"+supportAt(series,i));
    left.textContent=t("foot1")+" "+series.leftN[i].toFixed(1)+" N";
    right.textContent=t("foot2")+" "+series.rightN[i].toFixed(1)+" N";
  }
  $("jumpFeedback").textContent=now?now.start+"–"+(now.end-2)+" ms · "+(now.end-now.start)/2+" × 2 ms":
    first!==null&&ms>=first?t("outside"):"";
  $("diffFirst").disabled=!windows.length;
  $("diffPrev").disabled=!windows.some(w=>w.end<=ms);
  $("diffNext").disabled=!windows.some(w=>w.start>ms);
}
function jump(w){
  if(!w||busy)return;
  v.metric=((w.left^w.right)&1)?"leftN":"rightN";
  $("metric").value=v.metric;
  graph();seek(w.start);
  $("jumpNotice").textContent=[$("windowCount"),$("jumpFeedback"),$("loadA"),$("loadB")].map(el=>el.textContent).join(" · ");
}
$("diffFirst").onclick=()=>jump(windows[0]);
$("diffPrev").onclick=()=>jump(windows.findLast(w=>w.end<=v.ms));
$("diffNext").onclick=()=>jump(windows.find(w=>w.start>v.ms));
function graph(){
  const series=runs.map(r=>r.series[v.metric]);
  const max=Math.max(...series[0],...series[1]),min=Math.min(...series[0],...series[1]);
  const y=n=>95-90*(n-min)/(max-min||1);
  const bands=windows.map(w=>`<rect x="${1000*w.start/8000}" width="${1000*(w.end-w.start)/8000}" height="100" fill="currentColor" opacity=".14"/>`).join("");
  $("graph").innerHTML=bands+series.map((s,i)=>{
    const color=i?"var(--reference)":"var(--shaded)";
    const points=Array.from(s,(n,j)=>(1000*j/3999).toFixed(2)+","+y(n).toFixed(2)).join(" ");
    const x=runs[i].summary.fall*1000/7998;
    return `<polyline points="${points}" stroke="${color}" fill="none" stroke-width="2" vector-effect="non-scaling-stroke"/>`+
      (x?`<path d="M${x} 0v100" stroke="${color}" stroke-dasharray="4 4"/>`:"");
  }).join("");
  $("max").textContent=max.toFixed(2);$("min").textContent=min.toFixed(2);
}
function clock(ms){
  v.ms=clamp(ms);
  $("time").textContent=v.ms+" ms";$("scrub").value=v.ms;
  $("cursor").style.left=100*v.ms/7998+"%";
}
function draw(ms){
  if(busy)return;
  clock(ms);supportText();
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
  for(const panel of stage.panels)panel.theme(document.documentElement.dataset.theme==="light");
  graph();draw(v.ms);sync();
}
function stop(){
  playing=false;cancelAnimationFrame(frame);$("play").textContent=t("play");
}
function seek(ms){if(!busy){fresh=false;stop();draw(ms);sync();}}
function play(now){
  const ms=(now-epoch)*v.rate;
  if(ms>=7998)return seek(7998);
  draw(ms);frame=requestAnimationFrame(play);
}
$("play").onclick=()=>{
  if(playing)return seek(v.ms);
  playing=true;$("play").textContent=t("pause");
  // A first press starts shortly before the test surface.
  const from=fresh?Math.max(0,Math.min(...runs.map(r=>r.summary.entry??0))-400):v.ms===7998?0:v.ms;
  epoch=performance.now()-from/v.rate;
  fresh=false;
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
  $("jumpNotice").textContent="";$("windowCount").textContent="—";
  $("jumpFeedback").textContent="";
  for(const cell of document.querySelectorAll(".loads>span>*"))cell.textContent="—";
  stop();busy=true;status("loading");labels();
  if(runs)fresh=true;
  for(const key of Object.keys(share))if(!cache.has(key))delete share[key];
  $("ghost").disabled=true;
  document.querySelector("main").setAttribute("aria-busy","true");
  for(const el of document.querySelectorAll(".timeline button,.timeline select,#scrub,#share,#export"))el.disabled=true;
  queue=queue.then(async()=>{
    if(id!==version)return;
    await archive;
    const saved=ids.map(key=>rows.find(s=>s.id===key));
    const falls=saved.map(s=>s.fall).filter(n=>n!==null);
    first=falls.length?Math.min(...falls):null;
    clock(ms??(first===null?2600:first-100));
    if(!stage)stage=await studios(cards.map(c=>c(".robot")),await request("geometry"),pos=>{v.orbit=pos;sync();},fail,courseLayer);
    if(v.ghost)flat=await request("flat");
    const a=await request(ids[0]);if(id!==version)return;
    const b=await request(ids[1]);if(id!==version)return;
    runs=[a,b];windows=supportWindows(a,b);
    status(runs.every((r,i)=>JSON.stringify(r.summary)===JSON.stringify(saved[i]))?"verified":"mismatch");
    stage.panels.forEach(p=>p.orient(v.orbit??views[v.camera]));
    for(const el of document.querySelectorAll(".timeline button,.timeline select,#scrub,#share,#export"))el.disabled=false;
    $("before").disabled=first===null;
    if(!stage.surface)v.ghost=false;
    document.querySelector("main").removeAttribute("aria-busy");
    busy=false;refresh();
    for(const key of cache.keys())if(!["geometry","flat",...ids].includes(key))cache.delete(key);
    // The level walk is only needed for the overlay. It runs after the pair.
    flat??=await request("flat");
    if(id===version)$("ghost").disabled=!stage.surface;
  }).catch(fail);
}
window.addEventListener("moss:display",refresh);
load(v.ms);
