import { createExperiment } from "../cable-physics.js";
import { createView } from "../cable-view.js";

const get = id => document.getElementById(id);
const replay = get("replay");
const pause = get("pause");
const duration = 8;
const slots = ["Straight insertion", "Automatic retry"].map((name, index) => {
  const [card, details] = get("case").content.cloneNode(true).children;
  card.querySelector("h3").textContent = name;
  get("views").append(card);
  get("details").append(details);
  return { card, details, name, retry: index === 1 };
});
const signed = value => (value > 0 ? "+" : "") + value;
let selected, activeButton, tabStop, ready = false, pending = false;
let frame, last, time = 0;

function display() {
  get("progress").value = time;
  get("clock").textContent = time.toFixed(2) + " s";
  for (const slot of slots) {
    slot.view.draw();
    const result = slot.experiment.result();
    const status = slot.card.querySelector(".run-status");
    const message = time === duration ? (result.seated ? "Seated" : "Not seated")
      : time === 0 ? "Ready" : result.phase;
    if (status.textContent !== message) status.textContent = message;
    if (time === duration) status.dataset.seated = result.seated;
    else delete status.dataset.seated;
    slot.details.querySelector(".count").textContent = result.retries;
    slot.details.querySelector(".depth").textContent = result.depth.toFixed(1) + " mm";
  }
}

function status(label) {
  get("phase").textContent = label;
  pause.textContent = frame === undefined && time > 0 ? "Resume" : "Pause";
  pause.disabled = !ready || time === 0 || time === duration;
}

function tick(now) {
  time = Math.min(duration, time + (last === undefined ? 0 : Math.min(100, now - last) / 1000));
  last = now;
  for (const slot of slots) slot.experiment.advanceTo(time);
  display();
  frame = time === duration ? undefined : requestAnimationFrame(tick);
  status(time === duration ? "Run complete" : "Running");
}

function stop() {
  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = last = undefined;
}

function run() {
  stop();
  time = 0;
  for (const slot of slots) slot.experiment.reset(selected);
  display();
  frame = requestAnimationFrame(tick);
  status("Running");
}

function setTabStop(button) {
  if (tabStop) tabStop.tabIndex = -1;
  tabStop = button;
  tabStop.tabIndex = 0;
}

function choose(cell, button, start) {
  activeButton?.setAttribute("aria-pressed", "false");
  activeButton = button;
  button.setAttribute("aria-pressed", "true");
  setTabStop(button);
  selected = cell;
  get("setting").textContent = "Initial alignment " + signed(cell.offset) + " mm · Slack change " + signed(cell.slack) + " mm";
  if (start) {
    const url = new URL(location.href);
    url.searchParams.set("cell", cell.offset + "_" + cell.slack);
    history.replaceState(null, "", url);
    if (ready) run();
    else pending = true;
  }
}

function makeHeatmap(cells) {
  const offsets = [...new Set(cells.map(cell => cell.offset))].sort((a, b) => a - b);
  const slacks = [...new Set(cells.map(cell => cell.slack))].sort((a, b) => b - a);
  const lookup = new Map(cells.map(cell => [cell.offset + "_" + cell.slack, cell]));
  const wanted = new URLSearchParams(location.search).get("cell");
  const initial = lookup.get(lookup.has(wanted) ? wanted : "30_0");
  const table = get("heatmap");
  const top = table.tHead.insertRow();
  top.insertCell();
  function label(row, value, scope, visible) {
    const th = document.createElement("th");
    th.scope = scope;
    th.textContent = visible ? signed(value) : "";
    if (!visible) th.setAttribute("aria-label", signed(value));
    row.append(th);
  }
  const buttons = [];
  offsets.forEach(value => label(top, value, "col", value % 15 === 0));
  slacks.forEach((slack, y) => {
    const row = table.tBodies[0].insertRow();
    label(row, slack, "row", slack % 20 === 0);
    buttons[y] = offsets.map((offset, x) => {
      const cell = lookup.get(offset + "_" + slack);
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.className = "cell " + cell.outcome;
      button.title = "Offset " + signed(offset) + " mm, slack change " + signed(slack) + " mm";
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => choose(cell, button, true));
      button.addEventListener("keydown", event => {
        const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (!direction) return;
        event.preventDefault();
        const next = buttons[y + direction[1]]?.[x + direction[0]];
        if (next) { setTabStop(next); next.focus(); }
      });
      row.insertCell().append(button);
      if (cell === initial) choose(cell, button, false);
      return button;
    });
  });
}

replay.addEventListener("click", run);
pause.addEventListener("click", () => {
  if (frame !== undefined) {
    stop();
    status("Paused");
  } else {
    frame = requestAnimationFrame(tick);
    status("Running");
  }
});

async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Could not load " + path);
  return response;
}

let loaded = false;
try {
  const [data, xml] = await Promise.all([
    load("../sweep.json").then(response => response.json()),
    load("../rack-cable.xml").then(response => response.text()),
  ]);
  makeHeatmap(data.cells);
  await Promise.all(slots.map(async slot => {
    slot.experiment = await createExperiment(xml, {
      ...data, insertionSeconds: duration - data.setupSeconds, retry: slot.retry,
    });
  }));
  loaded = true;
  slots.forEach((slot, index) => {
    slot.view = createView(slot.card.querySelector(".viewport"), slot.experiment, slot.name,
      pose => slots[1 - index].view?.syncCamera(pose));
    slot.experiment.reset(selected);
  });
  ready = true;
  replay.disabled = false;
  if (pending) run();
  else { display(); status("Ready"); }
} catch (error) {
  console.error(error);
  status("Simulation unavailable");
  get("error").textContent = loaded ? "The 3D simulation could not load. Reload using a browser with WebGL 2 support."
    : "The simulation data could not be loaded. Reload the page to try again.";
  get("error").hidden = false;
}
