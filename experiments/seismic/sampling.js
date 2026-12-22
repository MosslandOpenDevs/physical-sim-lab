"use strict";

// One-hertz free vibration. Velocity in m/s, time in seconds, displacement in mm.
function seismicOscillator(z) {
  if (!(Number.isFinite(z) && z >= 0 && z < 1)) throw new RangeError("damping");
  const omega = 2 * Math.PI;
  const wd = omega * Math.sqrt(1 - z * z);
  const peak = Math.acos(z) / wd;
  const response = (v, t) => 1000 * v * Math.exp(-z * omega * t) * Math.sin(wd * t) / wd;

  // Phase is a fraction of one sampling period. The observation window stays fixed.
  function sampleSeries(v, stepMs, phase = 0) {
    if (!Number.isFinite(phase) || phase < 0 || phase >= 1)
      throw new RangeError("sampling phase");
    if (!Number.isFinite(v) || !Number.isInteger(stepMs) || stepMs < 1 || stepMs > 6000)
      throw new RangeError("velocity or sample interval");
    const exact = Math.abs(response(v, peak));
    if (!Number.isFinite(exact)) throw new RangeError("peak overflow");
    const points = [];
    let sampled = 0;
    const start = phase * stepMs;
    for (let i = 0; i * stepMs <= 6000; i++) {
      const ms = start + i * stepMs;
      if (ms > 6000) break;
      const value = Math.abs(response(v, ms / 1000));
      points.push({ms, value});
      sampled = Math.max(sampled, value);
    }
    return {points, exact, sampled};
  }

  function samplingError(v, stepMs, phase = 0) {
    const {exact, sampled} = sampleSeries(v, stepMs, phase);
    const loss = Math.max(0, exact - sampled);
    return {exact, sampled, loss, percent: exact ? 100 * loss / exact : null};
  }
  return {peak, response, sampleSeries, samplingError};
}

if (typeof module !== "undefined") module.exports = seismicOscillator;
