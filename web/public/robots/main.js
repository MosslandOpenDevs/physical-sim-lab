import { createRehearsal, demos } from "./physics.js";
import { createViewer } from "./view.js";

const get=id=>document.getElementById(id);
const play=get("play");
const reset=get("reset");
const status=get("status");
let trial, viewer, frame, previous, time=0, generation=0;
const buttons=new Map();
const models=new Map();

function pause() {
  if (frame!==undefined) cancelAnimationFrame(frame);
  frame=previous=undefined;
  play.textContent="Play";
}

function draw() {
  viewer?.draw();
  const result=trial.observe();
  const elapsed=result.elapsed.toFixed(2)+" s";
  get("clock").textContent=elapsed+" / "+trial.spec.duration.toFixed(2)+" s";
  if (trial.spec.robot==="go2") {
    get("metric-a-label").textContent="Feet on floor";
    get("metric-a").textContent=result.support+" / 4";
    get("metric-b-label").textContent="Body height";
    get("metric-b").textContent=(100*result.height).toFixed(1)+" cm";
  } else {
    get("metric-a-label").textContent="Robot–parcel contact";
    get("metric-a").textContent=result.struck?"Detected":"—";
    get("metric-b-label").textContent="Parcel displacement";
    get("metric-b").textContent=(100*result.displacement).toFixed(1)+" cm";
  }
}

function tick(now) {
  if (previous!==undefined) time=Math.min(trial.spec.duration,time+Math.min(100,now-previous)/1000);
  previous=now;
  trial.advanceTo(time);
  draw();
  if (time===trial.spec.duration) {
    pause();
    status.textContent="Run complete";
  } else frame=requestAnimationFrame(tick);
}

async function getModel(robot) {
  if (!models.has(robot)) {
    const response=await fetch("./assets/"+robot+".mjb");
    if (!response.ok) throw new Error("Could not load "+robot);
    models.set(robot,new Uint8Array(await response.arrayBuffer()));
  }
  return models.get(robot);
}

async function select(name) {
  const request=++generation;
  pause();
  play.disabled=reset.disabled=true;
  get("error").hidden=true;
  status.textContent="Loading physics…";
  for (const [key,button] of buttons) button.setAttribute("aria-pressed",key===name);
  try {
    const next=await createRehearsal(await getModel(demos[name].robot),name);
    if (request!==generation) {
      next.dispose();
      return;
    }
    const old=trial;
    trial=next;
    viewer?.load(next);
    old?.dispose();
    time=0;
    get("scene-title").textContent=trial.spec.title;
    play.disabled=reset.disabled=false;
    status.textContent="Ready";
    draw();
  } catch(error) {
    if (request!==generation) return;
    console.error(error);
    window.MossFailed(get("error"));
    status.textContent="Unavailable";
  }
}

for (const [name,spec] of Object.entries(demos)) {
  const button=document.createElement("button");
  button.type="button";
  button.textContent=spec.title;
  button.setAttribute("aria-pressed","false");
  button.addEventListener("click",()=>select(name));
  buttons.set(name,button);
  get("tasks").append(button);
}
play.addEventListener("click",()=>{
  if (frame!==undefined) {
    pause();
    status.textContent="Paused";
    return;
  }
  if(time>=trial.spec.duration) {trial.reset();time=0;}
  play.textContent="Pause";
  status.textContent="Running";
  frame=requestAnimationFrame(tick);
});
reset.addEventListener("click",()=>{pause();time=0;trial.reset();draw();status.textContent="Ready";});

async function benchmarks() {
  const response=await fetch("./baselines.json");
  if (!response.ok) throw new Error("Could not load benchmark results");
  const data=await response.json();
  for (const row of data.results) {
    const cell=get("baseline").insertRow();
    const heading=document.createElement("th");
    heading.scope="row";
    heading.textContent=demos[row.task].title;
    cell.append(heading);
    cell.insertCell().textContent="Reference";
    const m=row.metrics;
    cell.insertCell().textContent=row.robot==="go2"
      ? (100*m.minimumBodyHeightM).toFixed(1)+" cm min height · "+m.finalFootContacts+"/4 feet at end"
      : (100*m.parcelDisplacementM).toFixed(1)+" cm moved · "+(m.robotParcelContact?"contact":"no contact");
  }
}
for (const key of ["a","b"]) {
  const group=document.createElement("div");
  const label=document.createElement("dt");
  const value=document.createElement("dd");
  label.id="metric-"+key+"-label";
  value.id="metric-"+key;
  group.append(label,value);
  get("metrics").append(group);
}
try { viewer=createViewer(get("viewport")); }
catch(error) {
  console.warn("Could not initialize 3D rendering",error);
  get("viewport").textContent="WebGL 2 is needed for 3D. The metrics still run.";
}
benchmarks().catch(error=>{ console.error(error);window.MossFailed(get("error")); });
select("crouch");
