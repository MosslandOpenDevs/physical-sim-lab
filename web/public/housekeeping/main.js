import { duration, snapshot } from "./model.js";
import { createBed } from "./view.js";

const get = id => document.getElementById(id);
const slider = get("time");
const play = get("play");
const cases = ["Hold original grip","Release and regrasp"].map((label,i) => {
  const card = get("case").content.firstElementChild.cloneNode(true);
  card.classList.add(i ? "fault" : "reference");
  card.querySelector("h2").textContent = label;
  get("views").append(card);
  return { card,label };
});
let time = 0, frame, last;
function update() {
  slider.value = time;
  get("clock").textContent = time.toFixed(2) + " s";
  cases.forEach(({card,view}, i) => {
    const state = snapshot(time,i === 1);
    const fields = { state:state.phase, rms:(state.rms*100).toFixed(1)+" cm", retry:state.retry,
      finish:state.complete ? "7.00 s" : "—", handoff:Number(state.handoff) };
    for (const [key,value] of Object.entries(fields)) card.querySelector("."+key).textContent = value;
    view?.update(state,time);
  });
}
function pause() {
  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = last = undefined;
  play.textContent = "Play";
}
function tick(now) {
  if (last !== undefined) time = Math.min(duration,time+Math.min(100,now-last)/1000);
  last = now;
  update();
  if (time === duration) pause();
  else frame = requestAnimationFrame(tick);
}
play.addEventListener("click",() => {
  if (frame !== undefined) return pause();
  if (time === duration) time = 0;
  play.textContent = "Pause";
  frame = requestAnimationFrame(tick);
});
slider.addEventListener("input",() => {time = Number(slider.value); update();});
get("snag").addEventListener("click",() => {pause(); time = 3; update();});
try {
  cases.forEach((item,i) => {
    item.view = createBed(item.card.querySelector(".viewport"),item.label,
      (position,target,zoom) => cases[1-i].view?.sync(position,target,zoom));
  });
} catch (error) {
  console.warn("Could not initialize a 3D bed view",error);
  get("error").hidden = false;
}
update();
