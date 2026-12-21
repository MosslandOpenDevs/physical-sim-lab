const {test} = require("node:test");
const assert = require("node:assert/strict");
const oscillator = require("./sampling.js");

test("undamped quarter-period peak and half-period aliasing", () => {
  const model = oscillator(0);
  assert.equal(model.peak, 0.25);
  assert.equal(model.samplingError(1, 250).loss, 0);
  assert.ok(model.samplingError(1, 500).percent > 99.999999);
  assert.equal(model.samplingError(0, 10).percent, null);
});

for (const z of [0.05, 0.4]) test("nested grids at damping " + z, () => {
  const model = oscillator(z);
  const v = 0.21;
  const exact = 1000 * v * Math.exp(-2 * Math.PI * z * model.peak) / (2 * Math.PI);
  let previous = Infinity;
  for (const step of [100, 50, 10, 1]) {
    const result = model.samplingError(v, step);
    assert.ok(Math.abs(result.exact - exact) < 1e-10);
    assert.ok(result.sampled <= exact + 1e-10 && result.loss <= previous);
    assert.equal(result.sampled, model.samplingError(-v, step).sampled);
    previous = result.loss;
  }
  assert.ok(previous < 0.001);
});

test("reject invalid intervals and damping", () => {
  for (const step of [0, -5, 1.5, 6001, NaN])
    assert.throws(() => oscillator(0.4).samplingError(1, step), RangeError);
  assert.throws(() => oscillator(1), RangeError);
});
