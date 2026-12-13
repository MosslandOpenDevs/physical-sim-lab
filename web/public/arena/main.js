import { buildRun, sample } from "./model.js";
import { createLane } from "./view.js";

const get = id => document.getElementById(id);
const slider = get("time");
const heightInput = get("height");
const play = get("play");
const cases = ["Maintain pace", "Slow at hurdles"].map((label,index)=>{
  const card=get("case").content.firstElementChild.cloneNode(true);
  card.classList.add(index?"reference":"fault");
  card.querySelector("h2").textContent=label;
  get("views").append(card);
  return {card,label,cautious:index===1};
});
let time=0, duration, height, frame, last;
function update() {
  slider.value=time;
  slider.setAttribute("aria-valuetext",time.toFixed(2)+" seconds");
  get("clock").textContent=time.toFixed(2)+" s";
  for (const item of cases) {
    const state=sample(item.run,time);
    const fields={state:state.phase,distance:state.position.toFixed(1)+" m",falls:state.falls,
      recovery:state.recovery.toFixed(2)+" s",finish:state.finish===null?"—":state.finish.toFixed(2)+" s"};
    for (const [key,value] of Object.entries(fields)) {
      const element=item.card.querySelector("."+key);
      if (element.textContent!==String(value)) element.textContent=value;
    }
    item.view?.update(state,height);
  }
}
function pause() {
  if (frame!==undefined) cancelAnimationFrame(frame);
  frame=last=undefined;
  play.textContent="Play";
}
function setup() {
  pause();
  time=0;
  height=Number(heightInput.value)/100;
  heightInput.setAttribute("aria-valuetext",heightInput.value+" centimeters");
  get("height-value").textContent=heightInput.value+" cm";
  for (const item of cases) item.run=buildRun(height,item.cautious);
  duration=Math.ceil(Math.max(...cases.map(item=>item.run.finish)));
  slider.max=duration;
  get("ticks").replaceChildren(...[0,duration/2,duration].map(value=>{
    const span=document.createElement("span");
    span.textContent=value+" s";
    return span;
  }));
  update();
}
function tick(now) {
  if (last!==undefined) time=Math.min(duration,time+Math.min(100,now-last)/1000);
  last=now;
  update();
  if (time===duration) pause();
  else frame=requestAnimationFrame(tick);
}
play.addEventListener("click",()=>{
  if (frame!==undefined) return pause();
  if (time===duration) time=0;
  play.textContent="Pause";
  frame=requestAnimationFrame(tick);
});
slider.addEventListener("input",()=>{time=Number(slider.value);update();});
heightInput.addEventListener("input",setup);
get("restart").addEventListener("click",setup);
try {
  cases.forEach((item,index)=>{
    item.view=createLane(item.card.querySelector(".viewport"),item.label,item.cautious,
      (position,target,zoom)=>cases[1-index].view?.sync(position,target,zoom));
  });
} catch(error) {
  console.warn("Could not initialize a 3D lane",error);
  get("error").hidden=false;
}
setup();
