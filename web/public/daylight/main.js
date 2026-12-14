import { palette } from "../ui/colors.js";
import { minutesPerStep } from "../solar/model.js";
import { compareDesign, designs, floorFootprint } from "./model.js";
import { createSection } from "./view.js";

const get = id => document.getElementById(id);
const slider = get("time");
const roomSelect = get("room");
const play = get("play");

const cases = designs.map(compareDesign).map((design, index) => {
  const card = get("design").content.firstElementChild.cloneNode(true);
  card.classList.add(index ? "shaded" : "reference");
  const label = design.depth.toFixed(2) + " m overhang";
  card.querySelector("h3").textContent = label;
  const viewport = card.querySelector(".viewport");
  viewport.dataset.label = label + " room cutaway";
  get("designs").append(card);
  return { ...design, card, viewport, label };
});
for (const room of cases[0].rooms) roomSelect.add(new Option(room.name, room.id));
const query = new URLSearchParams(location.search);
roomSelect.value = cases[0].rooms.some(room => room.id === query.get("room")) ? query.get("room") : "1E";
const selected = query.get("step") ?? "";
let step = /^\d{1,3}$/.test(selected) && Number(selected) <= Number(slider.max) ? Number(selected) : Number(slider.value);
let timer;

function saveView() {
  const url = new URL(location.href);
  url.searchParams.set("room", roomSelect.value);
  url.searchParams.set("step", String(step));
  history.replaceState(history.state, "", url);
}
function timeAt(minute) {
  return String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
}

function chart(canvas, key, unit) {
  const colors = [palette.reference, palette.shaded];
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const rooms = cases.map(item => item.rooms.find(room => room.id === roomSelect.value));
  const dpi = Math.min(devicePixelRatio, 2);
  canvas.width = width * dpi;
  canvas.height = height * dpi;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpi, dpi);
  const max = Math.ceil(Math.max(...rooms.flatMap(room => room.actual.map(frame => frame[key]))));
  const x = minute => 38 + (width - 59) * minute / 1440;
  const y = value => height - 24 - (height - 74) * value / max;
  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.font = "10px system-ui";
  ctx.fillStyle = palette.muted;
  ctx.fillText(unit, 7, 30);
  ctx.strokeStyle = palette.line;
  for (let tick = 0; tick <= 3; tick++) {
    const value = max * tick / 3;
    ctx.fillText(value.toFixed(key === "load" ? 1 : 0), 7, y(value) + 3);
    line(x(0), y(value), x(1440), y(value));
  }
  ctx.textAlign = "center";
  for (const hour of [0, 6, 12, 18, 24]) ctx.fillText(timeAt(hour * 60), x(hour * 60), height - 8);
  ctx.strokeStyle = "#7392a0";
  line(x(step * minutesPerStep), y(0), x(step * minutesPerStep), y(max));
  ctx.textAlign = "left";
  rooms.forEach((room, i) => {
    ctx.strokeStyle = ctx.fillStyle = colors[i];
    ctx.fillText(window.MossI18n?.t(cases[i].label) ?? cases[i].label, 12 + 120 * i, 15);
    ctx.lineWidth = 2;
    ctx.beginPath();
    room.actual.forEach((frame, j) => j ? ctx.lineTo(x(frame.minute), y(frame[key])) : ctx.moveTo(x(0), y(frame[key])));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x(step * minutesPerStep), y(room.actual[step][key]), 3, 0, 2 * Math.PI);
    ctx.fill();
  });
}

function drawCharts() {
  chart(get("solar-chart"), "plane", "W/m²");
  chart(get("load-chart"), "load", "kW");
}

function update() {
  const clock = timeAt(step * minutesPerStep);
  slider.value = step;
  slider.setAttribute("aria-valuetext", clock + " Korea Standard Time");
  get("clock").textContent = clock;
  for (const item of cases) {
    const room = item.rooms.find(room => room.id === roomSelect.value);
    const frame = room.actual[step];
    const daily = room.daily[1];
    const solarPeak = room.actual.reduce((peak, frame) => frame.plane > peak.plane ? frame : peak);
    const footprint = floorFootprint(room, frame.direction, item.obstructions);
    item.card.querySelector(".area").textContent = footprint.area.toFixed(2) + " m²";
    item.card.querySelector(".solar").textContent = Math.round(frame.plane) + " W/m²";
    item.card.querySelector(".energy").textContent = daily.solar.toFixed(2) + " kWh/m²";
    item.card.querySelector(".solar-peak").textContent = Math.round(solarPeak.plane) + " W/m² · " + timeAt(solarPeak.minute);
    item.card.querySelector(".peak").textContent = daily.peak.toFixed(2) + " kW · " + timeAt(daily.peakMinute);
    item.view?.update(room, footprint);
  }
  drawCharts();
}

roomSelect.addEventListener("change", () => { update(); saveView(); });
slider.addEventListener("input", () => { step = Number(slider.value); update(); });
slider.addEventListener("change", saveView);
play.addEventListener("click", () => {
  if (timer !== undefined) {
    clearInterval(timer);
    timer = undefined;
    play.textContent = "Play";
    saveView();
    return;
  }
  play.textContent = "Pause";
  timer = setInterval(() => { step = (step + 1) % 288; update(); }, 125);
});
const observer = new ResizeObserver(drawCharts);
observer.observe(get("solar-chart"));
observer.observe(get("load-chart"));
try {
  cases.forEach((item, index) => {
    item.view = createSection(item.viewport, item.depth, pose => cases[1 - index].view?.sync(pose));
  });
} catch (error) {
  console.warn("Could not initialize a 3D view", error);
  get("view-error").hidden = false;
}
update();
window.addEventListener("moss:display", drawCharts);
