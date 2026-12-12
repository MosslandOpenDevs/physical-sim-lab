import { cycle, duration, parcels, snapshot } from "./model.js";
import { createDock } from "./view.js";

const get = id => document.getElementById(id);
const play = get("play");
const slider = get("time");
let time = 0, mode = "unload", frame, last;
const strategies = ["Same-pose retry", "Recheck position"].map((name, index) => {
  const card = get("strategy").content.firstElementChild.cloneNode(true);
  card.classList.add(index ? "fault" : "reference");
  card.querySelector("h2").textContent = name;
  get("views").append(card);
  const fields = Object.fromEntries(["phase", "completed", "throughput", "drops", "retries"]
    .map(key => [key, card.querySelector("." + key)]));
  return { card, name, fields, rescan: index === 1 };
});

const jumps = parcels.map((slip, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = index + 1;
  button.setAttribute("aria-label", "Parcel " + (index + 1) + (slip ? " · slip case" : ""));
  button.addEventListener("click", () => {
    pause();
    time = index * cycle;
    update();
  });
  get("parcels").append(button);
  return button;
});

function update() {
  slider.value = time;
  slider.setAttribute("aria-valuetext", time.toFixed(2) + " seconds");
  get("clock").textContent = time.toFixed(2) + " s";
  const active = Math.min(parcels.length, Math.floor(time / cycle) + 1);
  get("active").textContent = time === duration ? "Batch complete" : "Parcel " + active + " / " + parcels.length;
  jumps.forEach((button, index) => {
    if (index + 1 === active) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  for (const strategy of strategies) {
    const state = snapshot(time, strategy.rescan, mode);
    const values = {
      phase: time === duration ? "Batch complete" : state.phase,
      completed: state.completed + " / " + parcels.length,
      throughput: Math.round(state.throughput) + " / h",
      drops: String(state.drops),
      retries: String(state.retries),
    };
    for (const [key, value] of Object.entries(values)) {
      if (strategy.fields[key].textContent !== value) strategy.fields[key].textContent = value;
    }
    strategy.view?.update(state);
  }
}

function pause() {
  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = last = undefined;
  play.textContent = "Play";
}
function tick(now) {
  if (last !== undefined) time = Math.min(duration, time + Math.min(now - last, 100) / 1000);
  last = now;
  update();
  if (time === duration) pause();
  else frame = requestAnimationFrame(tick);
}

play.addEventListener("click", () => {
  if (frame !== undefined) return pause();
  if (time === duration) time = 0;
  play.textContent = "Pause";
  frame = requestAnimationFrame(tick);
});
get("restart").addEventListener("click", () => { pause(); time = 0; update(); });
slider.addEventListener("input", () => { time = Number(slider.value); update(); });
for (const direction of ["load", "unload"]) {
  get(direction).addEventListener("click", () => {
    mode = direction;
    for (const key of ["load", "unload"]) get(key).setAttribute("aria-pressed", key === mode);
    update();
  });
}

try {
  strategies.forEach((strategy, index) => {
    strategy.view = createDock(strategy.card.querySelector(".viewport"), strategy.name,
      pose => strategies[1 - index].view?.sync(pose));
  });
} catch (error) {
  console.warn("Could not initialize a 3D view", error);
  get("view-error").hidden = false;
}
update();
