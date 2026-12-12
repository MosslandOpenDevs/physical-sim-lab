export const targetML = 180;
export const duration = 9;
export const cupRadius = 34;
export const streamRadius = 14;
const rateML = 30;

function captureFraction(offset) {
  const d = Math.abs(offset);
  const r = streamRadius;
  const R = cupRadius;
  if (d <= R - r) return 1;
  if (d >= R + r) return 0;
  const a = (d * d + r * r - R * R) / (2 * d);
  const b = d - a;
  const segment = (radius, x) => radius ** 2 * Math.acos(x / radius) - x * Math.sqrt(radius ** 2 - x ** 2);
  return (segment(r, a) + segment(R, b)) / (Math.PI * r * r);
}

export function snapshot(time, offset, reposition) {
  const starts = reposition ? 2.2 : 0.6;
  const finish = starts + targetML / rateML;
  const move = Math.min(1, Math.max(0, (time - 0.75) / 1.2));
  const cupOffset = offset * (reposition ? 1 - move * move * (3 - 2 * move) : 1);
  const dispensed = Math.min(targetML, Math.max(0, (time - starts) * rateML));
  const inCup = dispensed * captureFraction(reposition ? 0 : offset);
  return {
    cupOffset, inCup, dispensed,
    spill: dispensed - inCup,
    error: targetML - inCup,
    finish: time >= finish ? finish : null,
    pouring: time >= starts && time < finish,
    phase: time >= finish ? "Pour finished" : time >= starts ? "Pouring"
      : !reposition ? "Ready to pour" : time < 0.75 ? "Check cup position"
      : move < 1 ? "Move cup under nozzle" : "Ready to pour",
  };
}
