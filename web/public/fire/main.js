import { palette } from "../ui/colors.js";
import { duration, stepSeconds, events, equipment, stateAt, feedback } from "./model.js";
import { createFloorView } from "./view.js";

const get = id => document.getElementById(id);
const slider = get("time");
const play = get("play");
const canvas = get("pressure-chart");
const count = duration / stepSeconds + 1;
const cases = [false, true].map(fault => Array.from({ length: count }, (_, i) => stateAt(i * stepSeconds, fault)));
let index = Number(slider.value) / stepSeconds;
let timer;
let left, right;
let section = false;
let selected;
const feedbackTime = events.find(event => event.label === "Feedback check").time;
const circuitLabels = { hvac: "General supply", return: "Common return", exhaust: "Smoke exhaust", pressure: "Vestibule supply" };

function focusReturn(enabled) {
  section = enabled;
  left?.section(enabled);
  right?.section(enabled);
  get("cutaway").setAttribute("aria-pressed", enabled);
  get("cutaway").textContent = enabled ? "Exit cutaway" : "14 s cutaway";
}

function selectCircuit(circuit, group = null) {
  selected = { circuit, group };
  update();
}

function inspect() {
  pause();
  index = feedbackTime / stepSeconds;
  focusReturn(true);
  selectCircuit("return");
}

for (const button of document.querySelectorAll("[data-circuit]")) {
  button.addEventListener("click", () => selectCircuit(button.dataset.circuit));
}
get("cutaway").addEventListener("click", () => {
  if (section) { focusReturn(false); update(); }
  else inspect();
});

const fields = equipment.map(item => {
  const row = get("equipment").insertRow();
  const title = document.createElement("th");
  title.scope = "row";
  title.textContent = item.label;
  title.className = item.circuit;
  row.append(title);
  const cells = cases.map(() => {
    const cell = row.insertCell();
    const actual = document.createElement("strong");
    const command = document.createElement("span");
    command.className = "command";
    cell.append(actual, command);
    return { cell, actual, command };
  });
  return { item, cells };
});

const jumps = events.map(event => {
  const row = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = event.time + " s";
  button.setAttribute("aria-label", button.textContent + " · " + event.label);
  button.addEventListener("click", () => {
    if (event.time === feedbackTime) return inspect();
    pause();
    index = event.time / stepSeconds;
    update();
  });
  const summary = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = event.label;
  summary.append(title);
  for (const [name, message] of [["Normal", event.reference], ["Stuck open", event.fault]]) {
    const line = document.createElement("p");
    line.textContent = name + " · " + message;
    if (name === "Stuck open") line.className = "fault-text";
    summary.append(line);
  }
  row.append(button, summary);
  get("events").append(row);
  return button;
});

function chart() {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const dpi = Math.min(devicePixelRatio, 2);
  canvas.width = width * dpi;
  canvas.height = height * dpi;
  const context = canvas.getContext("2d");
  context.scale(dpi, dpi);
  const values = cases.flatMap(frames => frames.map(frame => frame.differential));
  const low = Math.floor(Math.min(...values) / 5) * 5;
  const high = Math.ceil(Math.max(...values) / 5) * 5;
  const x = time => 35 + time / duration * (width - 54);
  const y = pressure => height - 25 - (pressure - low) / (high - low) * (height - 45);
  function line(x1, y1, x2, y2) {
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }
  context.font = "10px system-ui";
  context.fillStyle = palette.muted;
  context.fillText("Pa", 10, 12);
  context.strokeStyle = palette.line;
  for (let tick = low; tick <= high; tick += 5) {
    line(x(0), y(tick), x(duration), y(tick));
    context.fillText(tick, 10, y(tick) + 3);
  }
  context.textAlign = "center";
  for (const time of [0, 12, 24, 36, 48]) context.fillText(time + " s", x(time), height - 8);
  context.strokeStyle = "#8ca2b5";
  line(x(index * stepSeconds), y(low), x(index * stepSeconds), y(high));
  cases.forEach((frames, group) => {
    context.strokeStyle = context.fillStyle = group ? palette.fault : palette.normal;
    const featured = selected && (selected.group === null || selected.group === group);
    context.globalAlpha = selected && !featured ? 0.55 : 1;
    context.lineWidth = featured ? 3 : 2;
    context.setLineDash(group ? [4, 3] : []);
    context.beginPath();
    frames.forEach((frame, i) => i ? context.lineTo(x(i * stepSeconds), y(frame.differential))
      : context.moveTo(x(0), y(frame.differential)));
    context.stroke();
    context.beginPath();
    context.arc(x(index * stepSeconds), y(frames[index].differential), 3.5, 0, Math.PI * 2);
    context.fill();
  });
}

function update() {
  const time = index * stepSeconds;
  const event = events.findLastIndex(item => item.time <= time);
  slider.value = time;
  slider.setAttribute("aria-valuetext", time.toFixed(2) + " seconds");
  get("clock").textContent = time.toFixed(2) + " s";
  get("phase").textContent = events[event].label;
  jumps.forEach((button, i) => {
    if (i === event) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  get("pressure-panel").classList.toggle("linked", Boolean(selected));
  get("chart-context").textContent = selected
    ? circuitLabels[selected.circuit] + (selected.group === null ? "" : selected.group ? " · Stuck open" : " · Normal")
    : "";
  for (const button of document.querySelectorAll("[data-circuit]")) {
    button.setAttribute("aria-pressed", button.dataset.circuit === selected?.circuit);
  }
  cases.forEach((frames, caseIndex) => {
    const state = frames[index];
    const prefix = caseIndex ? "fault" : "normal";
    const badge = get(prefix + "-alarm");
    badge.textContent = state.mismatch ? "Position mismatch"
      : time >= 14 ? "Return closed confirmed" : state.alarm ? "Fire mode" : "Normal operation";
    badge.className = "state" + (state.mismatch ? " warning" : time >= 14 ? " confirmed" : "");
    get(prefix + "-pressure").textContent = state.differential.toFixed(1) + " Pa";
    const flow = Math.abs(state.returnFlow) < 0.0005 ? 0 : state.returnFlow;
    get(prefix + "-airflow").textContent = Math.abs(flow).toFixed(3) + " m³/s"
      + (flow > 0 ? " → fire room" : flow < 0 ? " → corridor" : "");
    for (const { item, cells } of fields) {
      const { id, kind } = item;
      const active = state.command[id];
      const { cell, actual, command } = cells[caseIndex];
      actual.textContent = feedback(item, state.actual[id], active);
      command.textContent = "Command · " + (kind === "fan" ? (active ? "Run" : "Stop") : (active ? "Open" : "Close"));
      cell.classList.toggle("linked-equipment", item.circuit === selected?.circuit);
      cell.classList.toggle("mismatch", id === "return" && state.mismatch);
    }
    (caseIndex ? right : left)?.update(state, time, selected?.circuit);
  });
  chart();
}

function pause() {
  clearInterval(timer);
  timer = undefined;
  play.textContent = "Play";
}

play.addEventListener("click", () => {
  if (timer !== undefined) return pause();
  if (index === count - 1) index = 0;
  update();
  play.textContent = "Pause";
  timer = setInterval(() => {
    index = Math.min(index + 1, count - 1);
    if (index * stepSeconds === feedbackTime) return inspect();
    update();
    if (index === count - 1) pause();
  }, 80);
});
get("restart").addEventListener("click", () => { pause(); index = 0; focusReturn(false); update(); });
slider.addEventListener("input", () => { index = Number(slider.value) / stepSeconds; if (Number(slider.value) === feedbackTime) inspect(); else update(); });
new ResizeObserver(chart).observe(canvas);
try {
  left = createFloorView(get("normal-view"), pose => right?.syncCamera(pose),
    circuit => selectCircuit(circuit, 0));
  right = createFloorView(get("fault-view"), pose => left.syncCamera(pose),
    circuit => selectCircuit(circuit, 1));
} catch (error) {
  console.warn("Could not initialize a 3D view", error);
  get("view-error").hidden = false;
}
update();
window.addEventListener("moss:display", chart);
