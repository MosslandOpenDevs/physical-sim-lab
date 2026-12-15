import {t} from "./labels.js";
import {courses, cumulative, readChoice, writeChoice, peak, replay} from "./model.js";

const $ = id => document.getElementById(id);
const root = document.documentElement;
const repository = "https://github.com/MosslandOpenDevs/physical-sim-lab";
const base = repository + "/blob/main/research/";
const art = "../reports/2026-12-02/assets/";
const lang = () => root.lang;
function localized(path) {
  const url = new URL(path, location.href);
  url.searchParams.set("lang", lang());
  url.searchParams.set("theme", root.dataset.theme);
  return url.href;
}
function node(tag, text, cls) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (cls) element.className = cls;
  return element;
}
function anchor(text, url) {
  const link = node("a", text);
  link.href = url;
  return link;
}
async function get(name) {
  const response = await fetch(name + ".json");
  if (!response.ok) throw Error("Missing " + name);
  return response.json();
}
function label(id, key) { $(id).setAttribute("aria-label", t(key)); }
function showError() {
  $("problem").hidden = false;
  $("problem").textContent = t("problem");
}
function translate() {
  document.title = t("title") + " · Mossland Physical Simulation Lab";
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
  for (const [id, key] of Object.entries({model:"robots",kind:"types",rotateL:"left",rotateR:"right",
    experiments:"title",link:"copy",presets:"presets"})) label(id,key);
  $("report").href = base + "aeb8c50/README" + (lang() === "en" ? "" : "."+lang()) + ".md";
  $("roadmap-link").href = base + "ROADMAP.md#" + {en:"english",ko:"한국어",ja:"日本語"}[lang()];
  if (!$("problem").hidden) showError();
}

// A dynamic import keeps the evidence and all controls usable without WebGL.
let view, loading, unavailable=false;
function noScene() {
  view=null;
  unavailable=true;
  if (state.experiment === "g1") draw();
}
function prepareScene() {
  if (loading || unavailable) return;
  loading = import("./scene.js").then(module => module.mount($("viewport"),readings,noScene))
    .then(scene => { view=scene; draw(); }).catch(noScene);
}

let state, readings, curves, archive, library, timer=null;
const sec = ms => (ms/1000).toFixed(3) + " s";
const signed = v => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(2) + " mm";
const ms = n => n + " ms";
const micro = n => n + " µs";
const keys = {g1:"ms",go2:"deadline",fr3:"phase"};
const slider = $("scrub");
const pin = () => writeChoice(location.href, state, lang(), root.dataset.theme);
function remember() {
  history.replaceState(null, "", pin());
  $("link").hidden = true;
  $("copied").textContent = "";
}
function limits() {
  const trial = readings.g1[state.course];
  return {g1:[trial.exitMs,trial.fallMs,2],go2:[0,2600,2],fr3:[0,1750,250]}[state.experiment];
}

function profile(values, color, min, max) {
  const points = values.map((value,i) => (500*i/(values.length-1)).toFixed(2) + "," +
    (94 - 86*(value-min)/(max-min)).toFixed(2)).join(" ");
  return '<polyline fill="none" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-width="2.5" stroke="var(--' +
    color + ')" points="' + points + '"/>';
}
function graph() {
  // All coordinates come from the fixed, versioned numbers, never URL strings.
  const {experiment:id,course} = state;
  let chart = "";
  for (const y of [8,51,94]) chart += '<path d="M0 '+y+'h500" stroke="var(--line)" stroke-dasharray="3 4"/>';
  if (id === "g1") {
    const values = readings.g1[course].pelvisM.map(m => (m-.5)*1000);
    const bottom = -Math.max(5,Math.max(...values)/8);
    const zero = 94 + 86*bottom/(Math.max(...values)-bottom);
    chart += '<path d="M0 '+zero+'h500" stroke="var(--reference)" stroke-dasharray="6 4"/>';
    chart += profile(values,"shaded",bottom,Math.max(...values));
  } else if (id === "go2") {
    const delta = curves[0].map((count,i) => count-curves[1][i]);
    const extent = Math.max(...delta.map(Math.abs));
    chart += '<path d="M0 51h500" stroke="var(--muted)"/>';
    chart += profile(delta.map(x=>Math.max(x,0)),"shaded",-extent,extent);
    chart += profile(delta.map(x=>Math.min(x,0)),"reference",-extent,extent);
  } else {
    for (const [i,row] of readings.fr3.entries()) {
      const h = peak(row).n / 280 * 88;
      chart += '<rect x="'+(i*500/7-10)+'" y="'+(95-h)+'" width="20" height="'+h+'" rx="4" fill="var(--muted)"/>';
    }
  }
  $("plot").innerHTML = chart + '<line id="needle" y1="2" y2="99" stroke="var(--ink)" stroke-width="1.5"/>';
}

function choose(value) {
  const [min,max,step] = limits();
  state[keys[state.experiment]] = Math.max(min,Math.min(max,min + step*Math.round((value-min)/step)));
  draw();
}
function stop() {
  if (timer !== null) clearInterval(timer);
  timer=null;
  if (state?.experiment === "g1") $("highlight").textContent=t("play");
}
function draw() {
  const {experiment:id, course, deadline, phase, ms:at} = state;
  const trial = readings.g1[course];
  const live = id === "g1" && !!view;
  const [lo,hi,step] = limits();
  const value = state[keys[id]];
  slider.value=value;
  $("back").disabled=value===lo;
  $("next").disabled=value===hi;
  const x=(value-lo)/(hi-lo)*500;
  $("needle").setAttribute("x1",x);
  $("needle").setAttribute("x2",x);
  $("viewport").hidden = $("orbit").hidden = !live;
  $("still").hidden=id==="g1";
  $("meter").hidden=live || id!=="g1";
  $("chartKey").hidden=id!=="go2";
  $("valueA").dataset.role=id==="go2"?"curve":"reading";
  $("valueB").dataset.role="curve";
  $("stamp").hidden=false;
  $("tag").dataset.fell="false";
  let a,b,caption,stamp,tag,cursor,source,highlight,frame;
  if (id==="g1") {
    const index = (at-lo)/step;
    const z = trial.pelvisM[index];
    a=sec(at);
    b=signed((z-.5)*1000);
    const fell=z < .5;
    $("valueB").dataset.role=fell?"below":"above";
    $("tag").dataset.fell=String(fell);
    tag=t(fell?"fell":"noFall");
    cursor=(z*1000).toFixed(2)+" mm";
    stamp = live ? t("drag") : a;
    caption = t("exit")+" "+sec(lo)+"   →   "+t("fall")+" "+sec(hi)+"   ·   "+ms(hi-lo)+"   ·   ×"+trial.speedScale.toFixed(2);
    if (unavailable) caption += "   "+t("static");
    if (live) view.show(course,index,root.dataset.theme==="light");
    else {
      $("meter").querySelector("strong").textContent=cursor;
      $("meter").style.setProperty("--pelvis",z*100+"%");
    }
    highlight=t(timer===null?"play":"pause");
    source=repository+"/blob/"+readings.revision+"/reports/2026-12-02/evidence/courses.csv";
  } else if (id==="go2") {
    const [left,right]=curves.map(series=>series[deadline/2]);
    a=left+" / 780";
    b=right+" / 780";
    cursor=ms(deadline);
    const diff=left-right;
    $("chartKey").textContent=t("difference")+"   "+(diff>0?"+":"")+diff;
    tag=diff===0?t("equal"):t("gain")+" "+(diff>0?"34":"39")+"   ·   +"+Math.abs(diff);
    stamp="40 cm   /   +31°   /   1.742 s";
    caption=t("go2Caption");
    highlight=deadline===500?"700 ms":"500 ms";
    frame="flag-a";
    source=localized("../reports/2026-12-02/?pose=129&deadline="+deadline+"#p3");
  } else {
    const point=peak(readings.fr3[phase/250]);
    a=micro(phase);
    b=point.n.toFixed(3)+" N";
    cursor=a;
    tag=t("peakTime")+" "+(point.us/1e6).toFixed(5)+" s";
    stamp="2 ms   /   8 × 250 µs";
    caption=t("fr3Caption");
    highlight=t("compare");
    frame=phase===0?"control":phase===250?"peak":"phase-"+phase;
    $("plot").querySelectorAll("rect").forEach((bar,i)=>{
      bar.setAttribute("fill",i*250===phase?"var(--reference)":"var(--muted)");
    });
    // The trial summary gives the dense maximum. Link to the chosen sample instead.
    source=repository+"/blob/"+readings.revision+"/docs/fr3-recording/evidence/force.csv?plain=1#L"+(2+point.us/250);
  }
  if (frame) {
    const src=(frame.startsWith("phase-")?"./":art)+frame+".webp";
    if ($("still").getAttribute("src")!==src) $("still").src=src;
  }
  $("still").alt=t(id+"Image");
  $("replay").href=localized(replay(state,readings));
  $("source").href=source;
  $("valueA").textContent=a;
  $("valueB").textContent=b;
  $("stamp").textContent=stamp;
  $("tag").textContent=tag;
  $("caption").textContent=caption;
  $("cursor").textContent=cursor;
  $("highlight").textContent=highlight;
  slider.setAttribute("aria-valuetext",[cursor,a,b,tag].filter((v,i,array)=>array.indexOf(v)===i).join(", "));
  for (const button of $("presets").children) {
    button.setAttribute("aria-pressed",String(button.dataset.option===String(id==="g1"?course:value)));
  }
}

function renderCase() {
  const {experiment:id} = state;
  const [lo,hi,step]=limits();
  const unit=id==="fr3"?micro:ms;
  const fmt=id==="g1"?sec:unit;
  for (const el of $("experiments").children) el.setAttribute("aria-pressed",String(el.dataset.case===id));
  for (const part of ["question","measure","setup"]) $(part).textContent=t(id+part[0].toUpperCase()+part.slice(1));
  $("replay").textContent=t(id+"Link");
  $("source").textContent=t("record");
  const [left,right] = {g1:[t("sample"),t("height")], go2:[t("gain")+" 34",t("gain")+" 39"],
    fr3:[t("offset"),t("maximum")]}[id];
  $("labelA").textContent=left;
  $("labelB").textContent=right;
  $("lo").textContent=fmt(lo);
  $("hi").textContent=fmt(hi);
  $("back").textContent="−"+unit(step);
  $("next").textContent="+"+unit(step);
  Object.assign(slider,{min:lo,max:hi,step});
  label("scrub",{g1:"sample",go2:"deadline",fr3:"offset"}[id]);
  const presets = {g1:courses.map(x=>[x,t(x)]),go2:[[500,"500 ms"],[700,"700 ms"],[2600,t("all")]],
    fr3:[[0,"0 µs"],[250,"250 µs"],[1000,"1,000 µs"],[1750,"1,750 µs"]]}[id];
  $("presets").replaceChildren(...presets.map(([key,text])=>{
    const button=node("button",text);
    button.type="button";
    button.dataset.option=key;
    button.onclick=()=>{
      stop();
      if (id==="g1") {
        state.course=key;
        state.ms=readings.g1[key].fallMs-2;
        slider.min=readings.g1[key].exitMs;
        slider.max=readings.g1[key].fallMs;
        $("lo").textContent=sec(+slider.min);
        $("hi").textContent=sec(+slider.max);
        graph();
        draw();
      } else choose(key);
      remember();
    };
    return button;
  }));
  graph();
  draw();
  if(id==="g1") prepareScene();
}
function bindCase() {
  $("experiments").onclick=event=>{
    const item=event.target.closest("[data-case]");
    if(!item) return;
    stop();
    state.experiment=item.dataset.case;
    renderCase();
    remember();
  };
  slider.oninput=()=>{ stop(); choose(slider.valueAsNumber); };
  slider.onchange=remember;
  for (const [id,direction] of [["back",-1],["next",1]]) {
    $(id).onclick=()=>{
      stop();
      choose(slider.valueAsNumber + direction*limits()[2]);
      remember();
    };
  }
  $("highlight").onclick=()=>{
    if(state.experiment==="g1") {
      if(timer!==null) { stop();remember();return; }
      const [lo,hi]=limits();
      if(state.ms>=hi-2) choose(lo);
      timer=setInterval(()=>{
        choose(state.ms+2);
        if(state.ms>=hi) { stop();remember(); }
      },55);
      draw();
    } else {
      choose(state.experiment==="go2" ? (state.deadline===500?700:500) : (state.phase===0?250:0));
      remember();
    }
  };
  $("rotateL").onclick=()=>view?.rotate(-1);
  $("rotateR").onclick=()=>view?.rotate(1);
  $("home").onclick=()=>view?.reset();
  $("copy").onclick=async()=>{
    stop();remember();
    const url=pin();
    url.hash="";
    try {
      await navigator.clipboard.writeText(url.href);
      $("copied").textContent=t("copied");
    } catch {
      $("link").hidden=false;
      $("link").value=url.href;
      $("link").select();
      $("copied").textContent=t("manual");
    }
  };
  window.addEventListener("pagehide",stop);
}

function renderLibrary() {
  const expanded = new Set([...document.querySelectorAll("details[open]")].map(item=>item.id));
  const current = lang();
  $("entries").replaceChildren(...library.entries.map(entry=>{
    const details=node("details",undefined,"entry");
    details.id="note-"+entry.slug;
    details.dataset.robot=entry.robot;
    details.dataset.stage=entry.stage;
    details.open=expanded.has(details.id);
    const text=entry.copy[current];
    const head=node("summary");
    head.append(node("span",entry.robot+" · "+entry.slug.slice(0,2),"idx"),node("b",text.title),node("em",t(entry.stage)));
    const detail=node("div",undefined,"detail");
    const links=node("div",undefined,"refs");
    links.append(anchor(t("open"),localized("../"+entry.route)),
      anchor(t("library"),localized("../lab/data/?set="+entry.dataset)),
      anchor(t("method"),base+"notes/"+entry.slug+".md#"+{en:"english",ko:"한국어",ja:"日本語"}[current]));
    detail.append(node("p",text.method),node("p",text.result,"result"),node("p",text.limit),links);
    details.append(head,detail);
    return details;
  }));
  const plan=library.roadmap[current];
  $("intro").textContent=plan.intro;
  $("proposals").replaceChildren(...plan.items.map((item,i)=>{
    const detail=node("details");
    detail.id="proposal-"+(i+1);
    detail.open=expanded.has(detail.id);
    const body=node("div",undefined,"detail");
    body.append(node("p",item.plan),node("p",item.criterion,"result"));
    detail.append(node("summary",item.title),body);
    return detail;
  }));
  filter();
}
function filter() {
  let count=0;
  for (const detail of $("entries").children) {
    detail.hidden = ($("model").value!=="all" && detail.dataset.robot!==$("model").value) ||
      ($("kind").value!=="all" && detail.dataset.stage!==$("kind").value);
    if(!detail.hidden) count++;
  }
  $("count").textContent=count+" / "+library.entries.length;
}
function jump() {
  const target=$(location.hash.slice(1));
  if(!target || target.hidden && !target.classList.contains("entry")) return;
  if(target.tagName==="DETAILS") {
    if(target.hidden) {
      $("model").value=$("kind").value="all";
      filter();
    }
    target.open=true;
  }
  requestAnimationFrame(()=>target.scrollIntoView());
}

let fileStatus="", attempt=0;
function archiveInfo() {
  $("zip").href=archive.file;
  $("zip").textContent="ZIP · "+(archive.bytes/1e6).toFixed(2)+" MB ↓";
  $("digest").textContent=archive.sha256;
  $("checker").hidden=!globalThis.crypto?.subtle;
  $("checked").textContent=fileStatus?t(fileStatus):"";
  $("checked").dataset.match=fileStatus==="match"?"yes":"no";
}
async function checkFile() {
  const token=++attempt;
  const file=$("file").files[0];
  if(!file) return;
  fileStatus="checking";
  archiveInfo();
  let status="wrong";
  if (file.size===archive.bytes) {
    try {
      const bytes=await file.arrayBuffer();
      const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
      const hex=Array.from(digest,v=>v.toString(16).padStart(2,"0")).join("");
      if(hex===archive.sha256) status="match";
    } catch { status="failed"; }
  }
  if(token===attempt) {
    fileStatus=status;
    archiveInfo();
  }
}

translate();
window.addEventListener("moss:display",()=>{
  translate();
  if (state) {
    stop();
    renderCase();
    remember();
  }
  if (archive) archiveInfo();
  if (library) renderLibrary();
});
window.addEventListener("hashchange",jump);
await Promise.allSettled([
  get("archive").then(data=>{
    archive=data;
    $("file").onchange=checkFile;
    archiveInfo();
  }).catch(showError),
  get("readings").then(data=>{
    readings=data;
    state=readChoice(new URL(location.href).searchParams,readings);
    curves=["34","39"].map(gain=>cumulative(readings.go2StableMs[gain]));
    $("compare").hidden=false;
    bindCase();
    renderCase();
  }).catch(showError),
  get("library").then(data=>{
    library=data;
    $("notes").hidden=$("roadmap").hidden=false;
    $("model").onchange=$("kind").onchange=filter;
    renderLibrary();
  }).catch(showError)
]);
if (location.hash) jump();
