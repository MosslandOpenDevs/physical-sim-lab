import { initial, permalink } from "../landing-grid/selection.js";
import { createViewer } from "../view.js";
import { createLanding, protocol, references, validateEntry } from "./challenge.js";

const get=id=>document.getElementById(id);
const play=get("play");
const reset=get("reset");
const evaluate=get("evaluate");
const download=get("download");
const state=get("state");
let viewer, trial, bytes, frame, last, time=0, generation=0, downloadUrl;
const parameters = [["kp",0,100],["kd",0,10],["offset",-0.30,0.30]];
const fields = new Map();
for (const [name,min,max] of parameters) {
  const row=get("params").insertRow();
  const heading=document.createElement("th");
  heading.scope="row";
  heading.textContent=name;
  row.append(heading);
  fields.set(name,["hip","thigh","calf"].map(joint=>{
    const input=document.createElement("input");
    input.type="number";
    input.step="any";
    input.min=min;
    input.max=max;
    input.required=true;
    input.setAttribute("aria-label",name+" "+joint);
    row.insertCell().append(input);
    return input;
  }));
}

function gridLink(){
  const link=get("take-grid");
  try{
    const root=document.documentElement;
    const entry={name:"Go2"};
    for(const [key,inputs] of fields)entry[key]=inputs.map(element=>element.valueAsNumber);
    const state={...initial(),rollDeg:8,ms:166,entry,zoom:innerWidth<850};
    link.href=permalink(new URL("../landing-grid/",location.href),state,root.lang||"en",root.dataset.theme||"dark");
    link.hidden=false;
  }catch{link.hidden=true;}
}
get("controller").addEventListener("input",gridLink);
window.addEventListener("moss:display",gridLink);
function fill(entry) {
  get("name").value=entry.name;
  for (const [key,inputs] of fields) inputs.forEach((element,i)=>element.value=entry[key][i]);
  gridLink();
}

function entryFromForm() {
  const entry={name:get("name").value.trim()};
  for (const [key,inputs] of fields) entry[key]=inputs.map(element=>element.valueAsNumber);
  return validateEntry(entry);
}

function clearDownload() {
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl=undefined;
  download.removeAttribute("href");
  download.setAttribute("aria-disabled","true");
}

function setupDownload(entry) {
  clearDownload();
  downloadUrl=URL.createObjectURL(new Blob([JSON.stringify(entry,null,2)+"\n"],{type:"application/json"}));
  download.href=downloadUrl;
  download.removeAttribute("aria-disabled");
}

function pause() {
  if (frame!==undefined) cancelAnimationFrame(frame);
  frame=last=undefined;
  play.textContent="Play";
}

function draw() {
  viewer?.draw();
  const metrics=trial.metrics();
  get("clock").textContent=metrics.time.toFixed(2)+" s / "+protocol.duration.toFixed(2)+" s";
  get("feet").textContent=metrics.support+" / 4";
  get("tilt").textContent=metrics.tilt.toFixed(1)+"°";
  get("settle").textContent=!metrics.complete?"—":metrics.failure?"Failed":metrics.score.toFixed(3)+" s";
  if (metrics.complete) state.textContent=metrics.failure ? "Failed · "+metrics.failure
    : "Stabilized · "+metrics.score.toFixed(3)+" s";
}

function tick(now) {
  if (last!==undefined) time=Math.min(protocol.duration,time+Math.min(100,now-last)/1000);
  last=now;
  trial.advanceTo(time);
  draw();
  if (time===protocol.duration) pause();
  else frame=requestAnimationFrame(tick);
}

function playRun() {
  if (time===protocol.duration) {trial.reset();time=0;}
  state.textContent="Running";
  play.textContent="Pause";
  frame=requestAnimationFrame(tick);
}

async function select(entry,run=false) {
  const request=++generation;
  pause();
  play.disabled=reset.disabled=true;
  try {
    const next=await createLanding(bytes,entry);
    if (request!==generation) {next.dispose();return;}
    const old=trial;
    trial=next;
    viewer?.load(next);
    old?.dispose();
    time=0;
    draw();
    play.disabled=reset.disabled=false;
    state.textContent="Ready · "+entry.name;
    if (run) playRun();
  } catch(error) {
    console.error(error);
    get("error").hidden=false;
  }
}

play.addEventListener("click",()=>{
  if (frame!==undefined) {pause();state.textContent="Paused";}
  else playRun();
});
reset.addEventListener("click",()=>{pause();trial.reset();time=0;draw();state.textContent="Ready";});
get("controller").addEventListener("input",clearDownload);
get("controller").addEventListener("submit",event=>{
  event.preventDefault();
  try {
    const entry=entryFromForm();
    setupDownload(entry);
    get("form-note").textContent="Local run · download the entry to submit via GitHub";
    select(entry,true);
    get("watch").disabled=false;
  } catch(error) {get("form-note").textContent=error.message;}
});

const showReplay=()=>document.querySelector(".workbench").scrollIntoView();
get("watch").addEventListener("click",showReplay);

function renderBoard(entries) {
  for (const item of entries) {
    const row=get("board").insertRow();
    row.insertCell().textContent=item.rank??"—";
    const button=document.createElement("button");
    button.type="button";
    button.textContent=item.entry.name;
    button.addEventListener("click",()=>{
      clearDownload();
      fill(item.entry);
      get("form-note").textContent="Replaying "+item.entry.name;
      select(item.entry,true);
      showReplay();
    });
    row.insertCell().append(button);
    row.insertCell().textContent=item.source==="reference"?"Reference":"Community · "+item.id;
    row.insertCell().textContent=item.score===null?"—":item.score.toFixed(3)+" s";
    row.insertCell().textContent=item.failure??"Valid";
  }
}

async function fetchData(path) {
  const response=await fetch(path);
  if (!response.ok) throw new Error("Could not load "+path);
  return response;
}
try {
  viewer=createViewer(get("viewport"));
} catch (error) {
  console.warn("Could not initialize 3D rendering",error);
  get("viewport").textContent="WebGL 2 is needed for 3D. The metrics still run.";
}
try {
  const [model,board] = await Promise.all([
    fetchData("../assets/go2.mjb").then(response=>response.arrayBuffer()),
    fetchData("./leaderboard.json").then(response=>response.json()),
  ]);
  bytes=new Uint8Array(model);
  renderBoard(board.results);
  fill(references[0]);
  evaluate.disabled=false;
  await select(references[0]);
} catch(error) {
  console.error(error);
  get("error").hidden=false;
  state.textContent="Unavailable";
}
