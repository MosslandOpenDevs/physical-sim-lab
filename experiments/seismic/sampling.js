"use strict";

// One-hertz free vibration. Velocity in m/s, time in seconds, displacement in mm.
function seismicOscillator(z) {
  if (!(Number.isFinite(z) && z >= 0 && z < 1)) throw new RangeError("damping");
  const omega = 2 * Math.PI;
  const wd = omega * Math.sqrt(1 - z * z);
  const peak = Math.acos(z) / wd;
  const response = (v, t) => 1000 * v * Math.exp(-z * omega * t) * Math.sin(wd * t) / wd;

  function samplingError(v, stepMs) {
    if (!Number.isFinite(v) || !Number.isInteger(stepMs) || stepMs < 1 || stepMs > 6000)
      throw new RangeError("velocity or sample interval");
    const exact = Math.abs(response(v, peak));
    let sampled = 0;
    for (let ms = 0; ms <= 6000; ms += stepMs)
      sampled = Math.max(sampled, Math.abs(response(v, ms / 1000)));
    const loss = Math.max(0, exact - sampled);
    return {exact, sampled, loss, percent: exact ? 100 * loss / exact : null};
  }
  return {peak, response, samplingError};
}

if (typeof module !== "undefined") module.exports = seismicOscillator;
