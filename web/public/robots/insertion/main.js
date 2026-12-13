import {createViewer} from "../view.js";
import {createReach} from "../reach/physics.js";
import {protocol as insertion,references,validateEntry} from "./challenge.js";

const byId=id=>document.getElementById(id);
const timeline=byId("timeline"), play=byId("play"), column=byId("column"), reset=byId("reset");
const labels=["Minimum column clearance","Tool advance","Stop or completion time"];
const timeOf=index=>index*insertion.duration/insertion.samples;

const note=byId("entry-note"), form=byId("entry-form");
let entry=references[1];
function readEntry() {
  return validateEntry({name:byId("entry-name").value,joint3:byId("joint").valueAsNumber,prep:byId("prep").valueAsNumber});
}
byId("download-entry").addEventListener("click",()=>{
  try {
    const url=URL.createObjectURL(new Blob([JSON.stringify(readEntry(),null,2)+"\n"],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;
    link.download="fr3-entry.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    note.textContent="Rename the JSON to your GitHub handle and submit it under web/fr3-entries/ in a pull request.";
  } catch (error) {note.textContent=error.message;}
});

async function loadBoard(replay) {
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
      button.addEventListener("click",()=>replay(result.entry));
      row.insertCell().append(button);
      row.insertCell().textContent=`${result.clearanceMm.toFixed(4)} mm`;
      row.insertCell().textContent=result.outcome;
      row.insertCell().textContent=`${result.stopTime.toFixed(3)} s`;
    }
    byId("board-note").textContent="Choose an entry to replay it at 15 cm alongside the straight approach.";
  } catch {byId("board-note").textContent="Leaderboard unavailable. You can still compare routes locally.";}
}

try {
  const response=await fetch("../assets/fr3-post.mjb");
  if (!response.ok) throw new Error(`FR3 model HTTP ${response.status}`);
  const reach=await createReach(new Uint8Array(await response.arrayBuffer()));
  const views=["direct","detour"].map((id,index)=>{
    const viewer=createViewer(byId(`${id}-view`));
    viewer.load(index?reach.freeView:reach.lockedView);
    const readings=byId(`${id}-metrics`);
    const values=labels.map(label=>{
      const term=document.createElement("dt"), value=document.createElement("dd");
      term.textContent=label;
      readings.append(term,value);
      return value;
    });
    return {id,viewer,values};
  });
  let plan,request=null,started=null,playing=false;

  function draw() {
    const index=Number(timeline.value);
    byId("clock").textContent=`${timeOf(index).toFixed(2)} / ${insertion.duration.toFixed(2)} s`;
    const current=views.map(({id})=>plan[id].samples[Math.min(index,plan[id].samples.length-1)]);
    reach.displayInsertion(...current);
    views.forEach(({id,viewer,values},side)=>{
      const route=plan[id], sample=current[side];
      const last=route.samples.length-1;
      const finished=index>=last;
      const minimum=finished?route.minClearance:Math.min(...route.samples.slice(0,index+1).map(point=>point.clearance));
      byId(`${id}-outcome`).textContent=finished?route.outcome:index?"Approaching":"Ready";
      values[0].textContent=`${(minimum*1000).toFixed(2)} mm`;
      values[1].textContent=`${(sample.depth*1000).toFixed(1)} / 120 mm`;
      values[2].textContent=finished?`${timeOf(last).toFixed(2)} s`:"—";
      viewer.showSocket(plan.socket,plan.axis,insertion.approach,sample.clearance<=0);
      viewer.draw();
    });
  }
  function pause() {
    cancelAnimationFrame(request);
    playing=false;
    started=null;
    play.textContent=Number(timeline.value)===insertion.samples?"Replay both":"Play both";
  }
  function tick(now) {
    started ??= now-timeOf(Number(timeline.value))*1000;
    timeline.value=Math.min(insertion.samples,Math.floor((now-started)*insertion.samples/(1000*insertion.duration)));
    draw();
    if (Number(timeline.value)===insertion.samples) pause();
    else request=requestAnimationFrame(tick);
  }
  function restart() {
    timeline.value=0;
    pause();
    plan=reach.planInsertion(Number(column.value)/100,entry);
    draw();
  }
  play.addEventListener("click",()=>{
    if (playing) {pause();return;}
    if (Number(timeline.value)===insertion.samples) timeline.value=0;
    playing=true;
    play.textContent="Pause both";
    request=requestAnimationFrame(tick);
  });
  reset.addEventListener("click",restart);
  column.addEventListener("change",restart);
  timeline.addEventListener("input",()=>{pause();draw();});
  function replay(selected) {
    entry=selected;
    byId("entry-name").value=entry.name;
    byId("joint").value=entry.joint3;
    byId("prep").value=entry.prep;
    column.value=String(insertion.defaultOffset*100);
    restart();
    const trial=plan.detour;
    note.textContent=`${entry.name} · ${trial.outcome} · minimum clearance ${(trial.minClearance*1000).toFixed(2)} mm`;
    play.scrollIntoView();
    play.focus({preventScroll:true});
    play.click();
  }
  form.addEventListener("submit",event=>{
    event.preventDefault();
    try {replay(readEntry());}
    catch (error) {note.textContent=error.message;}
  });
  restart();
  loadBoard(replay);
  for (const control of [timeline,play,column,reset,byId("evaluate")]) control.disabled=false;
  byId("status").textContent="MuJoCo 4.1.0 · 121 path samples · same start and socket";
} catch (error) {
  byId("status").textContent="The insertion simulation could not load. Try a WebGL 2 browser.";
  console.error(error);
}
