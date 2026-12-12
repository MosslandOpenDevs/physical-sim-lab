export const duration = 48;
export const stepSeconds = 0.25;

export const events = [
  { time: 0, label: "Normal operation", reference: "AHU running. Return path open.", fault: "Same initial state." },
  { time: 8, label: "Fire signal", reference: "AHU stop and return damper close commands issued.", fault: "Same commands. The return blade stays open." },
  { time: 12, label: "AHU stopped", reference: "Zero fan speed reported.", fault: "Zero fan speed reported." },
  { time: 13, label: "Closure expected", reference: "Return damper closed feedback.", fault: "Return damper open feedback." },
  { time: 14, label: "Feedback check", reference: "Return position confirmed. Exhaust damper opens.", fault: "Close command disagrees with open feedback. Exhaust damper opens." },
  { time: 16, label: "Exhaust starts", reference: "Exhaust fan ramps up. Vestibule damper opens.", fault: "Same fan and damper commands." },
  { time: 18, label: "Pressurization starts", reference: "Vestibule fan ramps up.", fault: "Same fan command. Return path still open." },
  { time: 26, label: "Fans at full speed", reference: "Return path isolated in this model.", fault: "Return path remains connected. Feedback alarm stays active." },
];

export const equipment = [
  { id: "ahu", label: "General AHU fan", circuit: "hvac", kind: "fan" },
  { id: "return", label: "Return isolation damper", circuit: "return", kind: "damper" },
  { id: "exhaustDamper", label: "Smoke exhaust damper", circuit: "exhaust", kind: "damper" },
  { id: "exhaust", label: "Smoke exhaust fan", circuit: "exhaust", kind: "fan" },
  { id: "vestibuleDamper", label: "Vestibule supply damper", circuit: "pressure", kind: "damper" },
  { id: "vestibuleFan", label: "Vestibule supply fan", circuit: "pressure", kind: "fan" },
];

function ramp(time, starts, finishes) {
  return Math.min(1, Math.max(0, (time - starts) / (finishes - starts)));
}

const exterior = { fire: 0.035, corridor: 0.035, vestibule: 0.014 };
const closedDoor = { fire: 0.005, vestibule: 0.018 };
const openReturn = 0.045;

export function airBalance(returnOpening, exhaustFlow, supplyFlow, doorG = closedDoor.vestibule) {
  // Signed dry-air balance. Each passive path carries G × (P_from − P_to).
  // The general AHU is balanced within each served zone in this example.
  const returnG = openReturn * returnOpening;
  const fireToCorridor = closedDoor.fire + returnG;
  const fireG = exterior.fire + fireToCorridor;
  const vestibuleG = exterior.vestibule + doorG;
  const corridor = (-fireToCorridor * exhaustFlow / fireG + doorG * supplyFlow / vestibuleG)
    / (exterior.corridor + fireToCorridor * exterior.fire / fireG
      + doorG * exterior.vestibule / vestibuleG);
  const fire = (fireToCorridor * corridor - exhaustFlow) / fireG;
  const vestibule = (doorG * corridor + supplyFlow) / vestibuleG;
  return {
    fire, corridor, vestibule,
    differential: vestibule - corridor,
    doorFlow: doorG * (vestibule - corridor),
    returnFlow: returnG * (corridor - fire),
  };
}

export function stateAt(time, stuckOpen = false) {
  const closing = 1 - ramp(time, 8, 13);
  const actual = {
    ahu: 1 - ramp(time, 8, 12),
    return: stuckOpen ? 1 : closing,
    exhaustDamper: ramp(time, 14, 16),
    exhaust: ramp(time, 16, 22),
    vestibuleDamper: ramp(time, 16, 18),
    vestibuleFan: ramp(time, 18, 26),
  };
  const command = {
    ahu: time < 8, return: time < 8,
    exhaustDamper: time >= 14, exhaust: time >= 16,
    vestibuleDamper: time >= 16, vestibuleFan: time >= 18,
  };
  const exhaustFlow = 0.85 * actual.exhaustDamper * actual.exhaust;
  const supplyFlow = 0.62 * actual.vestibuleDamper * actual.vestibuleFan;
  return {
    actual, command, exhaustFlow, supplyFlow,
    alarm: time >= 8,
    mismatch: time >= 14 && !command.return && actual.return > 0,
    ...airBalance(actual.return, exhaustFlow, supplyFlow),
  };
}

export function feedback(equipmentItem, value, command) {
  if (equipmentItem.kind === "fan") {
    if (value === 0) return "Stopped";
    if (value === 1) return "Running";
    return `${command ? "Starting" : "Stopping"} · ${Math.round(100 * value)}%`;
  }
  if (value === 0) return "Closed";
  if (value === 1) return "Open";
  return `${command ? "Opening" : "Closing"} · ${Math.round(100 * value)}%`;
}
