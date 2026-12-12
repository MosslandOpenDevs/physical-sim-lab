import { duration, snapshot } from "./model.js";
import { createCounter } from "./view.js";

const get = id => document.getElementById(id);
const timeInput = get("time");
const offsetInput = get("offset");
const play = get("play");
const cases = ["Pour as is", "Check and reposition"].map((label,index) => {
  const card = get("case").content.firstElementChild.cloneNode(true);
  card.classList.add(index ? "reference" : "fault");
  card.querySelector("h2").textContent = label;
  get("views").append(card);
  return { card,label };
});
let time=0, frame, last;
function update() {
  timeInput.value=time;
  timeInput.setAttribute("aria-valuetext",time.toFixed(2)+" seconds");
  const offset=Number(offsetInput.value);
  offsetInput.setAttribute("aria-valuetext",offset+" millimeters");
  get("offset-value").textContent=offset+" mm";
  get("clock").textContent=time.toFixed(2)+" s";
  cases.forEach(({card,view},index) => {
    const state=snapshot(time,offset,index===1);
    const data={state:state.phase,volume:state.inCup.toFixed(1)+" mL",spill:state.spill.toFixed(1)+" mL",
      "error-volume":state.error.toFixed(1)+" mL",finish:state.finish===null?"—":state.finish.toFixed(1)+" s"};
    for (const [key,value] of Object.entries(data)) {
      const element=card.querySelector("."+key);
      if (element.textContent!==value) element.textContent=value;
    }
    view?.update(state,offset);
  });
}
function pause() {
  if (frame!==undefined) cancelAnimationFrame(frame);
  frame=last=undefined;
  play.textContent="Play";
}
function tick(now) {
  if (last!==undefined) time=Math.min(duration,time+Math.min(100,now-last)/1000);
  last=now;
  update();
  if (time===duration) pause();
  else frame=requestAnimationFrame(tick);
}
play.addEventListener("click",() => {
  if (frame!==undefined) return pause();
  if (time===duration) time=0;
  play.textContent="Pause";
  frame=requestAnimationFrame(tick);
});
function restart() {pause();time=0;update();}
get("restart").addEventListener("click",restart);
timeInput.addEventListener("input",() => {time=Number(timeInput.value);update();});
offsetInput.addEventListener("input",restart);
try {
  cases.forEach((item,index) => {
    item.view=createCounter(item.card.querySelector(".viewport"),item.label,
      (position,target,zoom)=>cases[1-index].view?.sync(position,target,zoom));
  });
} catch(error) {
  console.warn("Could not initialize a 3D counter",error);
  get("error").hidden=false;
}
update();
