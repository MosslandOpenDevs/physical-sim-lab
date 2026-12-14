import { palette } from "../ui/colors.js";
import { createFloorView } from "../fire/view.js";
import { doorState, duration, editDoor, example, openAt } from "./model.js";

const get = id => document.getElementById(id);
const timeInput = get("time");
const play = get("play");
const door = get("door");
const closed = doorState(false);
const opened = doorState(true);
let events = example;
let time = Number(timeInput.value);
let timer, left, right;

function drawChart(canvas, key, unit) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const dpi = Math.min(devicePixelRatio, 2);
  canvas.width = width * dpi;
  canvas.height = height * dpi;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpi, dpi);
  const high = key === "differential" ? 20 : 0.6;
  const x = second => 41 + (width - 62) * second / duration;
  const y = value => height - 26 - (height - 49) * value / high;
  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.font = "10px system-ui";
  ctx.fillStyle = palette.muted;
  ctx.strokeStyle = palette.line;
  ctx.fillText(unit, 9, 13);
  for (let tick = 0; tick <= 4; tick++) {
    const value = high * tick / 4;
    ctx.fillText(Number(value.toFixed(2)), 9, y(value) + 3);
    line(x(0), y(value), x(duration), y(value));
  }
  ctx.textAlign = "center";
  for (const tick of [0, 8, 16, 24]) ctx.fillText(tick + " s", x(tick), height - 8);
  ctx.strokeStyle = "#839bad";
  line(x(time), y(0), x(time), y(high));
  ctx.strokeStyle = palette.normal;
  ctx.lineWidth = 2;
  line(x(0), y(closed[key]), x(duration), y(closed[key]));
  ctx.strokeStyle = palette.fault;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  let value = closed[key];
  ctx.moveTo(x(0), y(value));
  for (const event of events) {
    ctx.lineTo(x(event.time), y(value));
    value = (event.open ? opened : closed)[key];
    ctx.lineTo(x(event.time), y(value));
  }
  ctx.lineTo(x(duration), y(value));
  ctx.stroke();
  ctx.fillStyle = palette.fault;
  ctx.beginPath();
  ctx.arc(x(time), y((openAt(events, time) ? opened : closed)[key]), 3.5, 0, 2 * Math.PI);
  ctx.fill();
}

function drawCharts() {
  drawChart(get("pressure-chart"), "differential", "Pa");
  drawChart(get("flow-chart"), "doorFlow", "m³/s");
}

function update() {
  const actual = openAt(events, time) ? opened : closed;
  timeInput.value = time;
  timeInput.setAttribute("aria-valuetext", time.toFixed(2) + " seconds");
  get("clock").textContent = time.toFixed(2) + " s";
  get("schedule").textContent = actual.doorOpen ? "Door open" : "Door closed";
  door.textContent = actual.doorOpen ? "Close door" : "Open door";
  for (const [prefix, state] of [["closed", closed], ["operable", actual]]) {
    get(prefix + "-pressure").textContent = state.differential.toFixed(1) + " Pa";
    const direction = state.doorFlow > 0 ? " → corridor" : state.doorFlow < 0 ? " → vestibule" : "";
    get(prefix + "-flow").textContent = Math.abs(state.doorFlow).toFixed(3) + " m³/s" + direction;
  }
  left?.update(closed, time);
  right?.update(actual, time);
  drawCharts();
}

function toggleDoor() {
  events = editDoor(events, time);
  update();
}

function pause() {
  clearInterval(timer);
  timer = undefined;
  play.textContent = "Play";
}
play.addEventListener("click", () => {
  if (timer !== undefined) return pause();
  if (time === duration) time = 0;
  play.textContent = "Pause";
  update();
  timer = setInterval(() => {
    time = Math.min(time + 0.25, duration);
    update();
    if (time === duration) pause();
  }, 100);
});
get("example").addEventListener("click", () => {
  pause();
  events = example;
  time = 0;
  update();
});
door.addEventListener("click", toggleDoor);
timeInput.addEventListener("input", () => {
  time = Number(timeInput.value);
  update();
});
const resize = new ResizeObserver(drawCharts);
resize.observe(get("pressure-chart"));
resize.observe(get("flow-chart"));
try {
  left = createFloorView(get("closed-view"), pose => right?.syncCamera(pose), () => {}, true);
  right = createFloorView(get("operable-view"), pose => left.syncCamera(pose), circuit => {
    if (circuit === "door") toggleDoor();
  }, true);
} catch (error) {
  console.warn("Could not initialize a 3D view", error);
  get("view-error").hidden = false;
}
update();
window.addEventListener("moss:display", drawCharts);
