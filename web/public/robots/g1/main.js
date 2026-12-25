import { createViewer } from "../view.js";
import { showDownload } from "../download.js";
import { createWalker, duration } from "./physics.js";
import { joints, protocol, references, validateEntry } from "./challenge.js";

const byId=(id)=>document.getElementById(id);
const play=byId("play"), reset=byId("reset"), status=byId("status");
const freeComparison=byId("free-comparison"), evaluate=byId("evaluate");
const name=byId("entry-name"), entryNote=byId("entry-note");
let sides, elapsed=0, previous=null, frame, challenger=null;
const baseline=references[0];
const params=joints.map((joint,index)=>{
  const row=byId("params").insertRow();
  const label=document.createElement("th");
  label.scope="row";
  label.textContent=joint;
  row.append(label);
  return [["scale",0,1.5,baseline.scale[index]],["offset",-0.15,0.15,baseline.offset[index]]]
    .map(([key,min,max,value])=>{
      const input=document.createElement("input");
      input.type="number"; input.step="any"; input.required=true;
      input.min=min; input.max=max; input.value=value;
      input.setAttribute("aria-label",joint+" "+key);
      row.insertCell().append(input);
      return input;
    });
});
function readEntry() {
  return validateEntry({name:name.value,
    scale:params.map(([scale])=>scale.valueAsNumber),
    offset:params.map(([,offset])=>offset.valueAsNumber),
  });
}
function showEntry(entry) {
  name.value=entry.name;
  for (const [index,[scale,offset]] of params.entries()) {
    scale.value=entry.scale[index];
    offset.value=entry.offset[index];
  }
}
const units=(value,unit)=>value===null?"—":`${value.toFixed(3)} ${unit}`;

function draw() {
  byId("clock").textContent=`${elapsed.toFixed(2)} / ${duration.toFixed(2)} s`;
  for (const {id,walker,viewer} of sides) {
    const {forwardSpeed,distance,drift,rmse,fallTime,unstable}=walker.metrics();
    byId(`${id}-outcome`).textContent=unstable?"Unstable":fallTime!==null?`Fell at ${fallTime.toFixed(2)} s`:elapsed===duration?"Completed":elapsed?"Upright":"Ready";
    const metrics=[
      ["Forward speed",units(forwardSpeed,"m/s")],["Forward distance",units(distance,"m")],
      ["Lateral displacement",units(drift,"m")],["Speed RMSE",units(rmse,"m/s")],
    ];
    for (const [index,[,value]] of metrics.entries()) byId(`${id}-metrics`).children[2*index+1].textContent=value;
    if (!unstable) viewer.draw();
  }
}
function pause() {
  cancelAnimationFrame(frame);
  frame=undefined;
  previous=null;
  play.textContent=elapsed===duration?"Replay both":"Play both";
}
function restart() {
  pause();
  elapsed=0;
  for (const {id,walker,command} of sides) {
    const tuning=id==="right"&&challenger?challenger:baseline;
    command.disabled=Boolean(challenger);
    if (challenger) command.value=protocol.command.toFixed(2);
    byId(`${id}-title`).textContent=challenger?tuning.name:(id==="left"?"Left run":"Right run");
    walker.reset(Number(command.value),tuning);
  }
  play.textContent="Play both";
  draw();
}
function tick(timestamp) {
  elapsed=Math.min(duration,elapsed+(previous===null?0:Math.min(0.05,(timestamp-previous)/1000)));
  previous=timestamp;
  for (const {walker} of sides) walker.advanceTo(elapsed);
  draw();
  if (elapsed<duration) frame=requestAnimationFrame(tick);
  else {
    pause();
    if (challenger) {
      const {rmse,fallTime,unstable}=sides[1].walker.metrics();
      const outcome=unstable?"Unstable simulation":fallTime!==null?`Fall at ${fallTime.toFixed(3)} s`:"Upright";
      entryNote.textContent=`${challenger.name} · ${outcome} · Speed RMSE ${unstable?"—":units(rmse,"m/s")}`;
    }
  }
}
function replay(entry) {
  challenger=entry;
  restart();
  entryNote.textContent=`Evaluating ${entry.name} at ${protocol.command.toFixed(2)} m/s…`;
  byId("watch").disabled=false;
  play.click();
}

function showReplay() {
  byId("replay").scrollIntoView();
  play.focus({preventScroll:true});
}
byId("watch").addEventListener("click",showReplay);

const form=byId("entry-form");
form.addEventListener("submit",event=>{
  event.preventDefault();
  try {replay(readEntry());}
  catch (error) {entryNote.textContent=error.message;}
});
byId("download-entry").addEventListener("click",()=>{
  try {
    const entry=readEntry();
    const url=URL.createObjectURL(new Blob([JSON.stringify(entry,null,2)+"\n"],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;
    link.download="g1-entry.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    entryNote.textContent="Rename the JSON to your GitHub handle and add it to web/g1-entries/ in a pull request.";
  } catch (error) {entryNote.textContent=error.message;}
});

async function loadBoard() {
  const note=byId("board-note");
  try {
    const response=await fetch("./leaderboard.json",{cache:"no-cache"});
    if (!response.ok) throw new Error("Board unavailable");
    const {results}=await response.json();
    for (const result of results) {
      const row=byId("board").insertRow();
      row.insertCell().textContent=result.rank??"—";
      const button=document.createElement("button");
      button.type="button";
      button.textContent=result.entry.name;
      button.disabled=true;
      button.addEventListener("click",()=>{showEntry(result.entry);replay(result.entry);showReplay();});
      row.insertCell().append(button);
      row.insertCell().textContent=result.source==="reference"?"Reference":result.id;
      row.insertCell().textContent=result.rmse?.toFixed(protocol.scoreDecimals)??"—";
      row.insertCell().textContent=result.outcome==="fall"?`Fall at ${result.fallTime.toFixed(3)} s`:
        result.outcome==="upright"?"Upright":"Unstable simulation";
    }
    note.textContent="Choose a controller to replay its trial against the Unitree reference.";
  } catch {
    note.textContent="Leaderboard unavailable. Local evaluation is available once the model loads.";
  }
}
const boardReady=loadBoard();

async function fetchAsset(name,gzip=false) {
  const response=await fetch(new URL(name,import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);
  return gzip?new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer():response.arrayBuffer();
}
for (const id of ["left","right"])
  for (const label of ["Forward speed","Forward distance","Lateral displacement","Speed RMSE"]) {
    const term=document.createElement("dt"),value=document.createElement("dd");
    term.textContent=label;value.textContent="—";
    byId(`${id}-metrics`).append(term,value);
  }
try {
  showDownload(status);
  const [compressedModel,policy]=await Promise.all([fetchAsset("g1.mjb.gz",true),fetchAsset("policy.f32")]);
  sides=await Promise.all(["left","right"].map(async(id)=>{
    const walker=await createWalker(new Uint8Array(compressedModel),new Float32Array(policy));
    const viewer=createViewer(byId(`${id}-view`),{track:true});
    viewer.load(walker);
    const command=byId(`${id}-command`);
    command.addEventListener("change",restart);
    return {id,walker,viewer,command};
  }));
  restart();
  status.hidden=true;
  reset.disabled=play.disabled=evaluate.disabled=freeComparison.disabled=false;
  freeComparison.addEventListener("click",()=>{
    challenger=null;
    sides[0].command.value="0.50";
    sides[1].command.value="1.00";
    restart();
  });
  boardReady.then(()=>byId("board").querySelectorAll("button").forEach(button=>{button.disabled=false;}));
  reset.addEventListener("click",restart);
  play.addEventListener("click",()=>{
    if (frame!==undefined) {pause();return;}
    if (elapsed===duration) restart();
    play.textContent="Pause both";
    frame=requestAnimationFrame(tick);
  });
} catch (error) {
  window.MossFailed(status);
  console.error(error);
}
