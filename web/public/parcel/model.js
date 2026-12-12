export const cycle = 5;
export const deck = 0.83;
export const parcelHeight = 0.46;
export const parcels = [0, 0.27, 0, -0.24, 0.49, 0];
export const duration = parcels.length * cycle;

const gripTolerance = 0.11;
const reach = 0.36;
const releaseTime = 0.92;
const fallHeight = 0.32;
const gravity = 9.81;
const impactAfter = Math.sqrt(2 * fallHeight / gravity);
const impactAt = releaseTime + impactAfter;
const slideTime = 0.38;
const retryAt = 2.35;
const normalDone = 2.95;
const retryDone = 4.65;

const clamp = value => Math.min(1, Math.max(0, value));
const lerp = (a, b, fraction) => a + (b - a) * fraction;

function parcelRun(time, slip, rescan, direction) {
  const source = -2.65 * direction;
  const destination = 2.65 * direction;
  const floor = deck + parcelHeight / 2;
  const target = rescan ? Math.max(-reach, Math.min(reach, slip)) : 0;
  const recovered = Math.abs(slip - target) <= gripTolerance;
  const drops = slip !== 0 && time >= impactAt ? 1 : 0;
  const retries = slip !== 0 && time >= retryAt ? 1 : 0;
  const done = slip === 0 ? normalDone : recovered ? retryDone : Infinity;
  let box = [source, floor, 0];
  let grip = [source, floor + 0.52, 0];
  let phase = "Approach";
  let observed = false;

  function transfer(start, finish, lateral) {
    const p = clamp((time - start) / (finish - start));
    const x = lerp(source, destination, clamp((p - 0.16) / 0.68));
    box = [x, floor + 0.55 * Math.sin(Math.PI * p), lerp(lateral, 0, p)];
    grip = [x, box[1] + 0.11, box[2]];
    phase = time >= finish ? "Transferred" : "Carry to destination";
  }

  if (slip === 0 && time >= 0.62) {
    transfer(0.62, normalDone, 0);
  } else if (slip !== 0 && time >= 0.62) {
    const fall = Math.max(0, time - releaseTime);
    const slide = clamp((time - impactAt) / slideTime);
    // Fall from the open gripper, then decelerate along the catch deck.
    const airShare = 0.57;
    const z = slip * (airShare * Math.min(1, fall / impactAfter) + (1 - airShare) * (2 * slide - slide ** 2));
    const y = time < releaseTime
      ? floor + fallHeight * clamp((time - 0.62) / (releaseTime - 0.62))
      : floor + Math.max(0, fallHeight - 0.5 * gravity * fall ** 2);
    box = [source, y, z];
    const approach = clamp((time - 1.8) / (retryAt - 1.8));
    grip = [source, time < releaseTime ? y + 0.11 : lerp(floor + 0.53, floor + 0.11, approach), target * approach];
    observed = rescan && time >= 1.72;
    phase = time < releaseTime ? "Lift" : time < impactAt ? "Slipping"
      : time < 1.72 ? "Landed on catch deck" : time < retryAt ? (rescan ? "Recheck box position" : "Reuse original aim")
      : "Retry missed · staged";
    if (time >= retryAt && recovered) transfer(retryAt, retryDone, slip);
  } else {
    grip[1] = lerp(floor + 0.52, floor + 0.11, clamp(time / 0.62));
  }
  return { box, grip, target, observed, phase, drops, retries, completed: Number(time >= done) };
}

export function snapshot(time, rescan, mode = "unload") {
  const clock = Math.min(duration, Math.max(0, time));
  const active = Math.min(parcels.length - 1, Math.floor(clock / cycle));
  const direction = mode === "load" ? -1 : 1;
  const state = parcelRun(clock - active * cycle, parcels[active], rescan, direction);
  const totals = parcels.slice(0, active + 1).reduce((sum, slip, i) => {
    const frame = i === active ? state : parcelRun(cycle, slip, rescan, direction);
    return { drops: sum.drops + frame.drops, retries: sum.retries + frame.retries, completed: sum.completed + frame.completed };
  }, { drops: 0, retries: 0, completed: 0 });
  return {
    ...state, ...totals, active: active + 1, direction,
    throughput: clock > 0 ? totals.completed * 3600 / clock : 0,
  };
}
