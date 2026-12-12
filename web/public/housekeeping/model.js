export const duration = 10;
export const target = [[-0.85,-1.05],[0.85,-1.05],[-0.85,1.05],[0.85,1.05]];
const start = [[-0.63,-0.91],[0.59,-0.83],[-0.46,0.44],[0.46,0.39]];
const snag = [[-0.83,-1.02],[0.83,-1.02],[-0.80,0.98],[0.54,0.60]];
const relaxed = [...snag.slice(0,3), [0.50,0.48]];

function blend(from, to, fraction) {
  const t = Math.max(0, Math.min(1, fraction));
  return from.map((point,i) => point.map((value,j) => value + (to[i][j] - value) * t));
}
export function snapshot(time, recover) {
  let corners, phase, retry = 0, lift = 0;
  if (time < 3) {
    corners = blend(start, snag, time / 3);
    phase = "Pulling the sheet";
  } else if (!recover) {
    corners = snag;
    phase = time < duration ? "Corner caught · hold" : "Hand off to staff";
  } else if (time < 4.25) {
    corners = blend(snag, relaxed, (time - 3) / 1.25);
    phase = "Release tension";
  } else if (time < 7) {
    retry = 1;
    const fraction = (time - 4.25) / 2.75;
    corners = blend(relaxed, target, fraction);
    lift = 0.22 * Math.sin(Math.PI * fraction);
    phase = "Regrasp and smooth";
  } else {
    corners = target;
    retry = 1;
    phase = "Aligned";
  }
  const rms = Math.sqrt(corners.reduce((sum, [x,z], i) =>
    sum + (x-target[i][0]) ** 2 + (z-target[i][1]) ** 2, 0) / 4);
  return { corners, phase, retry, lift, rms, complete: recover && time >= 7, handoff: !recover && time >= duration };
}
