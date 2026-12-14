import { palette } from "../ui/colors.js";
import { minutesPerStep, simulateDay } from "./model.js";
import { createBuildingView } from "./view.js";

const get = id => document.getElementById(id);
const data = simulateDay();
const rounds = data[0].baseline.length;
const limit = 50 * Math.ceil(Math.max(...data[0].baseline.map(frame => frame.plane)) / 50);
const slider = get("time");
const canvas = get("profile");
slider.max = rounds - 1;
get("irradiance-max").textContent = `${limit} W/m²`;

let selected = data.find(room => room.id === "1W");
let step = Number(slider.value);
let metric = "load";
let ticker;
let left, right;

function timeAt(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function updateChart() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const dpi = Math.min(window.devicePixelRatio, 2);
  canvas.width = width * dpi;
  canvas.height = height * dpi;
  const context = canvas.getContext("2d");
  context.scale(dpi, dpi);
  const unit = metric === "load" ? "kW" : "W/m²";
  const max = metric === "load" ? Math.ceil(selected.daily[0].peak) : limit;
  const plot = { left: 38, right: width - 22, top: 23, bottom: height - 27 };
  const xAt = minute => plot.left + minute / 1440 * (plot.right - plot.left);
  const yAt = value => plot.bottom - value / max * (plot.bottom - plot.top);
  context.font = "10px system-ui";
  context.fillStyle = palette.muted;
  context.fillText(unit, 11, 12);
  for (let i = 0; i <= 3; i++) {
    const y = yAt(max * i / 3);
    context.strokeStyle = palette.line;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(plot.left, y);
    context.lineTo(plot.right, y);
    context.stroke();
    context.fillText((max * i / 3).toFixed(metric === "load" ? 1 : 0), 11, y + 4);
  }
  context.textAlign = "center";
  for (const hour of [0, 6, 12, 18, 24]) context.fillText(timeAt(hour * 60), xAt(hour * 60), height - 9);
  const activeX = xAt(step * minutesPerStep);
  context.strokeStyle = "#6f8f98";
  context.beginPath();
  context.moveTo(activeX, plot.top);
  context.lineTo(activeX, plot.bottom);
  context.stroke();
  for (const [frames, color] of [[selected.baseline, palette.reference], [selected.actual, palette.shaded]]) {
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = 2.2;
    context.beginPath();
    frames.forEach((frame, index) => {
      const x = xAt(frame.minute);
      const y = yAt(frame[metric]);
      if (index) context.lineTo(x, y);
      else context.moveTo(x, y);
    });
    context.stroke();
    context.beginPath();
    context.arc(activeX, yAt(frames[step][metric]), 3.7, 0, 2 * Math.PI);
    context.fill();
  }
}

function display(prefix, frame) {
  get(`${prefix}-solar`).textContent = `${Math.round(frame.plane)} W/m²`;
  get(`${prefix}-load`).textContent = `${frame.load.toFixed(2)} kW`;
  const lit = frame.visible ?? Number(frame.beam > 0);
  get(`${prefix}-beam`).textContent = `${Math.round(lit * 100)}% of glass in direct sun`;
}

function renderTime() {
  const label = timeAt(step * minutesPerStep);
  slider.value = step;
  slider.setAttribute("aria-valuetext", `${label} Korea Standard Time`);
  get("clock").textContent = label;
  display("baseline", selected.baseline[step]);
  display("shaded", selected.actual[step]);
  left?.update(data, step, selected.id);
  right?.update(data, step, selected.id);
  updateChart();
}

const table = get("room-table");
const roomButtons = new Map();
for (const room of data) {
  const row = table.insertRow();
  const heading = document.createElement("th");
  heading.scope = "row";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = room.name;
  button.dataset.room = room.id;
  button.addEventListener("click", () => selectRoom(room.id));
  heading.append(button);
  row.append(heading);
  roomButtons.set(room.id, button);
  for (const [key, decimals] of [["solar", 2], ["peak", 2], ["cooling", 1]]) {
    row.insertCell().textContent = room.daily.map(summary => summary[key].toFixed(decimals)).join(" → ");
  }
}

function selectRoom(id) {
  selected = data.find(room => room.id === id);
  for (const [room, button] of roomButtons) button.setAttribute("aria-pressed", room === id);
  get("selected-room").textContent = selected.name;
  get("scene-room").textContent = selected.name;
  get("peak-time").textContent = `Peak time for ${selected.name} · ${selected.daily.map(day => timeAt(day.peakMinute)).join(" → ")} KST`;
  renderTime();
}

function setMetric(name) {
  metric = name;
  get("load-tab").setAttribute("aria-pressed", name === "load");
  get("solar-tab").setAttribute("aria-pressed", name === "plane");
  updateChart();
}
get("load-tab").addEventListener("click", () => setMetric("load"));
get("solar-tab").addEventListener("click", () => setMetric("plane"));
slider.addEventListener("input", () => {
  step = Number(slider.value);
  renderTime();
});
const play = get("play");
play.addEventListener("click", () => {
  if (ticker === undefined) {
    ticker = setInterval(() => {
      step = (step + 1) % rounds;
      renderTime();
    }, 125);
    play.textContent = "Pause";
  } else {
    clearInterval(ticker);
    ticker = undefined;
    play.textContent = "Play";
  }
});
new ResizeObserver(updateChart).observe(canvas);

try {
  left = createBuildingView(get("baseline-view"), false, limit, selectRoom, pose => right?.syncCamera(pose));
  right = createBuildingView(get("shaded-view"), true, limit, selectRoom, pose => left.syncCamera(pose));
} catch (error) {
  console.warn("Could not initialize a 3D view", error);
  get("view-error").hidden = false;
}
selectRoom(selected.id);
window.addEventListener("moss:display", updateChart);
