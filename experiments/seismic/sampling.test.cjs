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

test("half-period sampling switches from nodes to extrema at fixed velocity", () => {
  const model = oscillator(0);
  assert.equal(model.samplingError(1, 500, 0.5).loss, 0);
  assert.ok(model.samplingError(1, 500, 0).percent > 99.999999);
  assert.equal(model.sampleSeries(1, 500).points.length, 13);
  const {points} = model.sampleSeries(1, 500, 0.5);
  assert.equal(points.length, 12);
  assert.equal(points[0].ms, 250);
  assert.equal(points.at(-1).ms, 5750);
});

test("offset boundaries, zero input and near-critical damping", () => {
  for (const z of [0, 0.05, 0.4, 0.99, 1 - Number.EPSILON]) {
    const model = oscillator(z);
    for (const step of [1, 17, 500, 6000]) {
      for (const phase of [0, 0.123, 0.999]) {
        const result = model.samplingError(-0.21, step, phase);
        assert.ok(result.percent >= 0 && result.percent <= 100);
        assert.deepEqual(model.samplingError(0, step, phase),
          {exact:0, sampled:0, loss:0, percent:null});
      }
    }
    assert.ok(model.samplingError(0.21, 500, model.peak * 2).loss < 1e-10);
  }
  for (const phase of [-0.01, 1, Infinity, NaN])
    assert.throws(() => oscillator(0).sampleSeries(1, 1, phase), RangeError);
  assert.throws(() => oscillator(0).sampleSeries(Number.MAX_VALUE, 1), RangeError);
});
