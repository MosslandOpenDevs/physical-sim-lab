import assert from "node:assert/strict";
import { test } from "node:test";
import { minutesPerStep, overhangs, rayBlocked, simulateDay, solarDirection } from "./public/solar/model.js";

const building = simulateDay();
const at = hour => hour * 60 / minutesPerStep;
const lowerWest = building.find(room => room.id === "1W");

test("window rays hit boxes in front of the glass and ignore boxes behind it", () => {
  const box = { min: [1, 0, -1], max: [2, 2, 1] };
  assert.equal(rayBlocked([0, 1, 0], [1, 0, 0], [box]), true);
  assert.equal(rayBlocked([0, 1, 0], [-1, 0, 0], [box]), false);
  assert.equal(rayBlocked([0, 3, 0], [1, 0, 0], [box]), false);
});

test("the Seoul sun moves from east to west and falls below the horizon overnight", () => {
  assert.ok(solarDirection(9 * 60)[0] > 0);
  assert.ok(solarDirection(15 * 60)[0] < 0);
  assert.ok(solarDirection(2 * 60)[1] < 0);
  assert.equal(lowerWest.baseline[at(2)].plane, 0);
  assert.equal(lowerWest.actual[at(2)].plane, 0);
});

test("unobstructed cases agree and the wing shades the lower west window", () => {
  const clear = simulateDay([]);
  for (const room of clear) {
    assert.deepEqual(room.daily[0], room.daily[1]);
  }
  const overhangOnly = simulateDay(overhangs).find(room => room.id === "1W");
  assert.equal(overhangOnly.actual[at(14)].visible, 0.375);
  assert.equal(lowerWest.actual[at(14)].visible, 0.265625);
});

test("cooling and irradiance comparisons stay consistent across the day", () => {
  assert.equal(building.length, 4);
  for (const room of building) {
    assert.equal(room.baseline.length, 288);
    for (const [index, frame] of room.actual.entries()) {
      assert.ok(frame.plane >= 0 && frame.plane <= room.baseline[index].plane);
      assert.ok(frame.load >= 0 && frame.load <= room.baseline[index].load + 1e-12);
    }
    const [baseline, shaded] = room.daily;
    assert.ok(shaded.solar < baseline.solar && shaded.cooling < baseline.cooling);
    assert.ok(shaded.peak < baseline.peak);
  }
  assert.equal(lowerWest.baseline[at(20)].plane, 0);
  assert.ok(lowerWest.baseline[at(20)].load > lowerWest.actual[at(20)].load);
  assert.equal(lowerWest.baseline[at(14)].load.toFixed(2), "2.48");
  assert.equal(lowerWest.actual[at(14)].load.toFixed(2), "1.72");
});
