import { createViewer } from "../view.js";
import { createWalker, duration } from "./physics.js";

const byId=(id)=>document.getElementById(id);
const play=byId("play"), reset=byId("reset"), status=byId("status");
let sides, elapsed=0, previous=null, frame;
const units=(value,unit)=>value===null?"—":`${value.toFixed(3)} ${unit}`;

function draw() {
  byId("clock").textContent=`${elapsed.toFixed(2)} / ${duration.toFixed(2)} s`;
  for (const {id,walker,viewer} of sides) {
    const {forwardSpeed,distance,drift,rmse,fallTime}=walker.metrics();
    byId(`${id}-outcome`).textContent=fallTime!==null?`Fell at ${fallTime.toFixed(2)} s`:elapsed===duration?"Completed":elapsed?"Upright":"Ready";
    const metrics=[
      ["Forward speed",units(forwardSpeed,"m/s")],["Forward distance",units(distance,"m")],
      ["Lateral displacement",units(drift,"m")],["Speed RMSE",units(rmse,"m/s")],
    ];
    for (const [index,[,value]] of metrics.entries()) byId(`${id}-metrics`).children[2*index+1].textContent=value;
    viewer.draw();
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
  for (const {walker,command} of sides) walker.reset(Number(command.value));
  play.textContent="Play both";
  draw();
}
function tick(timestamp) {
  elapsed=Math.min(duration,elapsed+(previous===null?0:Math.min(0.05,(timestamp-previous)/1000)));
  previous=timestamp;
  for (const {walker} of sides) walker.advanceTo(elapsed);
  draw();
  if (elapsed<duration) frame=requestAnimationFrame(tick);
  else pause();
}
async function fetchAsset(name,gzip=false) {
  const response=await fetch(new URL(name,import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);
  return gzip?new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer():response.arrayBuffer();
}
try {
  const [compressedModel,policy]=await Promise.all([fetchAsset("g1.mjb.gz",true),fetchAsset("policy.f32")]);
  sides=await Promise.all(["left","right"].map(async(id)=>{
    const walker=await createWalker(new Uint8Array(compressedModel),new Float32Array(policy));
    const viewer=createViewer(byId(`${id}-view`),{track:true});
    viewer.load(walker);
    const command=byId(`${id}-command`);
    const metrics=byId(`${id}-metrics`);
    for (const label of ["Forward speed","Forward distance","Lateral displacement","Speed RMSE"]) {
      const term=document.createElement("dt");
      term.textContent=label;
      metrics.append(term,document.createElement("dd"));
    }
    command.disabled=false;
    command.addEventListener("change",restart);
    return {id,walker,viewer,command};
  }));
  restart();
  status.textContent="MuJoCo 4.1.0 · 12 actuated leg joints · 8-second test";
  reset.disabled=play.disabled=false;
  reset.addEventListener("click",restart);
  play.addEventListener("click",()=>{
    if (frame!==undefined) {pause();return;}
    if (elapsed===duration) restart();
    play.textContent="Pause both";
    frame=requestAnimationFrame(tick);
  });
} catch (error) {
  status.textContent="The G1 simulation could not load. Try reloading in a WebGL 2 browser.";
  console.error(error);
}
