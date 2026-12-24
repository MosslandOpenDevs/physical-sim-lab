import { createExperiment } from "../cable-physics.js";
import { createView } from "../cable-view.js";

const byId = id => document.getElementById(id);
const heatmap = byId("heatmap");
const replay = byId("replay");
const pause = byId("pause");
const clock = byId("clock");
const phase = byId("phase");
const progress = byId("progress");
const signed = new Intl.NumberFormat("en", { signDisplay: "exceptZero", maximumFractionDigits: 1 });
const displayMM = value => `${signed.format(value)} mm`;
const outcomes = {
  seated: "Seated",
  "blocked-at-mouth": "Blocked at socket mouth",
  "taut-before-stop": "Cable taut before backstop",
  unclassified: "Partly inserted",
};

function createSlot(label, start) {
  const [card, details] = byId("case-view").content.cloneNode(true).children;
  card.setAttribute("aria-label", `Case ${label}`);
  card.dataset.case = label;
  const picker = byId(`choose-${label.toLowerCase()}`);
  const contact = details.querySelector(".contact-button");
  const note = details.querySelector(".contact-note");
  card.querySelector(".case-tag").textContent = label;
  contact.setAttribute("aria-label", `First contact for case ${label}`);
  byId("views").append(card);
  byId("details").append(details);
  return { label, start, card, details, picker, contact, note };
}

const slots = [createSlot("A", "15_0"), createSlot("B", "20_0")];
let active = slots[0];
let tabStop, frameID, lastFrame, section, sharedCamera;
let ready = false;
let pendingPlay = false;
let targetTime = 0;

function setActive(slot) {
  active = slot;
  for (const item of slots) item.picker.setAttribute("aria-pressed", item === slot);
}

function updatePlayback(status) {
  const experiment = slots[0].experiment;
  clock.textContent = `${experiment.elapsed.toFixed(3)} s`;
  progress.value = experiment.elapsed;
  const nextPhase = status ?? (experiment.complete ? "Run complete"
    : experiment.elapsed < experiment.setupSeconds ? "Settling" : "Inserting");
  if (phase.textContent !== nextPhase) phase.textContent = nextPhase;
  const paused = frameID === undefined;
  pause.textContent = paused && !experiment.complete && status !== "Ready" ? "Resume" : "Pause";
  pause.disabled = experiment.complete || status === "Ready";
}

function stopPlayback() {
  if (frameID !== undefined) cancelAnimationFrame(frameID);
  frameID = undefined;
  lastFrame = undefined;
}

function frame(now) {
  if (lastFrame !== undefined) targetTime += Math.min(100, now - lastFrame) / 1000;
  lastFrame = now;
  for (const slot of slots) {
    slot.experiment.advanceTo(targetTime);
    slot.view.draw();
  }
  frameID = slots[0].experiment.complete ? undefined : requestAnimationFrame(frame);
  updatePlayback();
}

function resetCases() {
  for (const slot of slots) slot.experiment.reset(slot.cell);
}

function clearSection() {
  if (!section) return;
  section.view.clearSection();
  if (sharedCamera) section.view.syncCamera(sharedCamera);
  section.contact.setAttribute("aria-pressed", "false");
  section.contact.textContent = "First contact";
  section.contact.setAttribute("aria-label", `First contact for case ${section.label}`);
  contactNote(section);
  section = undefined;
}

function run() {
  stopPlayback();
  clearSection();
  resetCases();
  targetTime = 0;
  for (const slot of slots) slot.view.draw();
  frameID = requestAnimationFrame(frame);
  updatePlayback();
}

function setTabStop(button) {
  if (tabStop) tabStop.tabIndex = -1;
  tabStop = button;
  button.tabIndex = 0;
}

function contactNote(slot) {
  const time = slot.cell.contactSeconds;
  slot.contact.disabled = !ready || time === null;
  slot.note.textContent = time === null ? "No plug–socket contact during the run"
    : `${time.toFixed(3)} s after insertion starts`;
}

function updateCellBadge(button) {
  if (!button) return;
  const cases = slots.filter(slot => slot.button === button).map(slot => slot.label);
  button.dataset.cases = cases.join("");
  button.setAttribute("aria-pressed", Boolean(cases.length));
  button.setAttribute("aria-label", cases.length
    ? `${button.dataset.description} · Case ${cases.join(" and ")}` : button.dataset.description);
}

function assign(slot, cell, button) {
  const previous = slot.button;
  slot.cell = cell;
  slot.button = button;
  updateCellBadge(previous);
  updateCellBadge(button);
  slot.card.querySelector(".case-offset").textContent = `${displayMM(cell.offset)} offset`;
  slot.card.querySelector(".case-slack").textContent = `${displayMM(cell.slack)} slack change`;
  slot.details.querySelector(".case-depth").textContent = `${cell.depth.toFixed(1)} mm`;
  slot.details.querySelector(".case-available").textContent = displayMM(cell.availableSlack);
  const outcome = slot.card.querySelector(".outcome");
  outcome.className = `outcome ${cell.outcome}`;
  outcome.textContent = outcomes[cell.outcome]
    + (cell.outcome === "unclassified" ? ` · ${cell.depth.toFixed(1)} mm` : "");
  contactNote(slot);
}

function remember() {
  const url = new URL(location.href);
  for (const { label, cell } of slots) url.searchParams.set(label.toLowerCase(), `${cell.offset}_${cell.slack}`);
  history.replaceState(null, "", url);
}

function inspect(slot) {
  if (section === slot) {
    clearSection();
    updatePlayback("Paused");
    return;
  }
  stopPlayback();
  clearSection();
  resetCases();
  targetTime = slot.experiment.setupSeconds + slot.cell.contactSeconds;
  for (const item of slots) {
    item.experiment.advanceTo(targetTime);
    item.view.draw();
  }
  const hits = slot.experiment.plugContacts();
  if (!hits.length) {
    slot.note.textContent = "Could not locate the recorded contact in this replay";
    updatePlayback("Paused");
    return;
  }
  section = slot;
  slot.view.showSection(hits);
  slot.contact.setAttribute("aria-pressed", "true");
  slot.contact.textContent = "Exit cutaway";
  slot.contact.setAttribute("aria-label", `Exit cutaway for case ${slot.label}`);
  const faces = [...new Set(hits.map(hit => hit.face))].join(", ");
  slot.note.textContent = `${slot.cell.contactSeconds.toFixed(3)} s after insertion starts · ${faces}`;
  updatePlayback(`First contact · Case ${slot.label}`);
}

for (const slot of slots) {
  slot.picker.addEventListener("click", () => setActive(slot));
  slot.contact.addEventListener("click", () => inspect(slot));
}

function drawHeatmap(cells) {
  const offsets = [...new Set(cells.map(cell => cell.offset))].sort((a, b) => a - b);
  const slacks = [...new Set(cells.map(cell => cell.slack))].sort((a, b) => b - a);
  const lookup = new Map(cells.map(cell => [`${cell.offset}_${cell.slack}`, cell]));
  // The address keeps both chosen cells as offset_slack.
  const params = new URLSearchParams(location.search);
  for (const slot of slots) {
    const wanted = params.get(slot.label.toLowerCase());
    if (lookup.has(wanted)) slot.start = wanted;
  }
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
      const cell = lookup.get(`${offset}_${slack}`);
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.setAttribute("aria-pressed", "false");
      button.className = `cell ${cell.outcome}`;
      button.title = button.dataset.description = `Offset ${displayMM(offset)}, slack change ${displayMM(slack)} · ${outcomes[cell.outcome]}, ${cell.depth.toFixed(1)} mm inserted`;
      button.setAttribute("aria-label", button.title);
      const normalized = Math.min(1, cell.depth / 140);
      button.style.setProperty("--depth-color", `hsl(${264 - 208 * normalized} ${52 + 34 * normalized}% ${27 + 28 * normalized}%)`);
      button.addEventListener("click", () => {
        clearSection();
        assign(active, cell, button);
        remember();
        setTabStop(button);
        setActive(slots.find(slot => slot !== active));
        if (ready) run();
        else pendingPlay = true;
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
      for (const slot of slots) if (slot.start === `${offset}_${slack}`) {
        assign(slot, cell, button);
        if (slot === active) setTabStop(button);
      }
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
    clearSection();
    frameID = requestAnimationFrame(frame);
    updatePlayback();
  } else {
    stopPlayback();
    updatePlayback("Paused");
  }
});

async function get(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response;
}

let loaded = false;
try {
  const data = await (await get("../sweep.json")).json();
  drawHeatmap(data.cells);
  const xml = await (await get("../rack-cable.xml")).text();
  await Promise.all(slots.map(async slot => {
    slot.experiment = await createExperiment(xml, data);
  }));
  loaded = true;
  for (const slot of slots) {
    const other = slots.find(item => item !== slot);
    slot.view = createView(slot.card.querySelector(".viewport"), slot.experiment, slot.label,
      pose => {
        sharedCamera = pose;
        other.view?.syncCamera(pose);
      });
  }
  ready = true;
  replay.disabled = false;
  progress.max = data.setupSeconds + data.insertionSeconds;
  resetCases();
  for (const slot of slots) {
    slot.view.draw();
    contactNote(slot);
  }
  updatePlayback("Ready");
  if (pendingPlay) run();
} catch (error) {
  console.error(error);
  phase.textContent = "Simulation unavailable";
  const notice = byId("error");
  notice.textContent = loaded ? "The 3D simulation could not load. Reload using a browser with WebGL 2 support."
    : "The simulation data could not be loaded. Reload the page to try again.";
  notice.hidden = false;
}
