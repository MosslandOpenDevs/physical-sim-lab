import { createExperiment } from "./cable-physics.js";
import { createView } from "./cable-view.js";

const byId = id => document.getElementById(id);
const heatmap = byId("heatmap");
const viewport = byId("viewport");
const replay = byId("replay");
const pause = byId("pause");
const clock = byId("clock");
const phase = byId("phase");
const signed = new Intl.NumberFormat("en", { signDisplay: "exceptZero", maximumFractionDigits: 1 });
const displayMM = value => `${signed.format(value)} mm`;
const outcomes = {
  seated: "Seated",
  "blocked-at-mouth": "Blocked at socket mouth",
  "taut-before-stop": "Cable taut before backstop",
  unclassified: "Unclassified",
};

let experiment, draw, selected, activeButton, tabStop, frameID;
let pendingPlay = false;
let targetTime = 0;
let lastFrame;

function updatePlayback() {
  clock.textContent = `${experiment.elapsed.toFixed(2)} s`;
  phase.textContent = experiment.complete ? "Run complete"
    : experiment.elapsed < experiment.setupSeconds ? "Settling" : "Inserting";
  pause.textContent = frameID === undefined && !experiment.complete ? "Resume" : "Pause";
  pause.disabled = experiment.complete;
}

function frame(now) {
  if (lastFrame !== undefined) targetTime += Math.min(100, now - lastFrame) / 1000;
  lastFrame = now;
  experiment.advanceTo(targetTime);
  draw();
  frameID = experiment.complete ? undefined : requestAnimationFrame(frame);
  updatePlayback();
}

function run() {
  cancelAnimationFrame(frameID);
  experiment.reset(selected);
  targetTime = 0;
  lastFrame = undefined;
  frameID = requestAnimationFrame(frame);
  draw();
  updatePlayback();
}

function setTabStop(button) {
  if (tabStop) tabStop.tabIndex = -1;
  tabStop = button;
  button.tabIndex = 0;
}

function select(cell, button, play = false) {
  if (activeButton) activeButton.setAttribute("aria-pressed", "false");
  selected = cell;
  activeButton = button;
  setTabStop(button);
  button.setAttribute("aria-pressed", "true");
  byId("offset").textContent = displayMM(cell.offset);
  byId("slack").textContent = displayMM(cell.slack);
  byId("depth").textContent = `${cell.depth.toFixed(1)} mm`;
  byId("available-slack").textContent = displayMM(cell.availableSlack);
  const outcome = byId("outcome");
  outcome.className = `outcome ${cell.outcome}`;
  outcome.textContent = outcomes[cell.outcome];
  if (play) {
    if (experiment) run();
    else pendingPlay = true;
  }
}

function drawHeatmap(cells) {
  const offsets = [...new Set(cells.map(cell => cell.offset))].sort((a, b) => a - b);
  const slacks = [...new Set(cells.map(cell => cell.slack))].sort((a, b) => b - a);
  const lookup = new Map(cells.map(cell => [`${cell.offset},${cell.slack}`, cell]));
  const header = heatmap.tHead.insertRow();
  header.insertCell();
  function addLabel(row, scope, value, show) {
    const label = document.createElement("th");
    label.scope = scope;
    label.textContent = show ? signed.format(value) : "";
    if (!show) label.setAttribute("aria-label", signed.format(value));
    row.append(label);
  }
  offsets.forEach(value => addLabel(header, "col", value, value % 15 === 0));
  const buttons = [];
  slacks.forEach((slack, y) => {
    const row = heatmap.tBodies[0].insertRow();
    addLabel(row, "row", slack, slack % 20 === 0);
    buttons[y] = offsets.map((offset, x) => {
      const cell = lookup.get(`${offset},${slack}`);
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.setAttribute("aria-pressed", "false");
      button.className = `cell ${cell.outcome}`;
      button.title = `Offset ${displayMM(offset)}, slack change ${displayMM(slack)} · ${outcomes[cell.outcome]}, ${cell.depth.toFixed(1)} mm inserted`;
      button.setAttribute("aria-label", button.title);
      const normalized = Math.min(1, cell.depth / 140);
      button.style.setProperty("--depth-color", `hsl(${264 - 208 * normalized} ${52 + 34 * normalized}% ${27 + 28 * normalized}%)`);
      button.addEventListener("click", event => {
        select(cell, button, true);
        if (event.detail && window.matchMedia("(max-width: 960px)").matches) {
          viewport.closest("section").scrollIntoView({ block: "start" });
        }
      });
      button.addEventListener("keydown", event => {
        const movement = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (!movement) return;
        event.preventDefault();
        const next = buttons[y + movement[1]]?.[x + movement[0]];
        if (!next) return;
        setTabStop(next);
        next.focus();
      });
      row.insertCell().append(button);
      if (offset === 0 && slack === 0) select(cell, button);
      return button;
    });
  });
}

const outcomeMode = byId("outcome-mode");
const depthMode = byId("depth-mode");
function setDepthMode(enabled) {
  heatmap.classList.toggle("depth-mode", enabled);
  outcomeMode.setAttribute("aria-pressed", !enabled);
  depthMode.setAttribute("aria-pressed", enabled);
  byId("outcome-legend").hidden = enabled;
  byId("depth-legend").hidden = !enabled;
}
outcomeMode.addEventListener("click", () => setDepthMode(false));
depthMode.addEventListener("click", () => setDepthMode(true));
replay.addEventListener("click", run);
pause.addEventListener("click", () => {
  if (frameID === undefined) {
    lastFrame = undefined;
    frameID = requestAnimationFrame(frame);
    updatePlayback();
  } else {
    cancelAnimationFrame(frameID);
    frameID = undefined;
    updatePlayback();
    phase.textContent = "Paused";
  }
});

async function get(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response;
}

try {
  const data = await (await get("./sweep.json")).json();
  drawHeatmap(data.cells);
  const xml = await (await get("./rack-cable.xml")).text();
  const loaded = await createExperiment(xml, data);
  draw = createView(viewport, loaded);
  experiment = loaded;
  replay.disabled = false;
  experiment.reset(selected);
  draw();
  phase.textContent = "Ready";
  // Honor a cell selected while the physics engine was still loading.
  if (pendingPlay) run();
} catch (error) {
  console.error(error);
  phase.textContent = "Simulation unavailable";
  const notice = byId("error");
  notice.textContent = "The 3D simulation could not load. Reload using a browser with WebGL 2 support.";
  notice.hidden = false;
}
