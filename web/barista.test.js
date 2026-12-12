import assert from "node:assert/strict";
import { test } from "node:test";
import { snapshot, targetML } from "./public/barista/model.js";

test("the same dispensed volume yields different captured volumes for an offset cup", () => {
  const fixed = snapshot(9, 34, false);
  const corrected = snapshot(9, 34, true);
  assert.equal(fixed.dispensed, targetML);
  assert.equal(corrected.dispensed, targetML);
  assert.equal(fixed.spill.toFixed(1), "97.9");
  assert.equal(fixed.error, fixed.spill);
  assert.equal(fixed.finish, 6.6);
  assert.equal(corrected.spill, 0);
  assert.equal(corrected.error, 0);
  assert.equal(corrected.finish, 8.2);
});

test("aligned cups capture the whole pour and sufficiently offset cups miss it", () => {
  assert.equal(snapshot(9, 0, false).inCup, targetML);
  assert.equal(snapshot(9, 55, false).inCup, 0);
  assert.equal(snapshot(1, 34, true).dispensed, 0);
  assert.ok(snapshot(1, 34, true).cupOffset < 34);
  assert.equal(snapshot(2.2, 34, true).cupOffset, 0);
  for (const offset of [0, 20, 35, 48, 55]) {
    const state = snapshot(3, offset, false);
    assert.ok(Math.abs(state.inCup + state.spill - state.dispensed) < 1e-10);
    assert.ok(state.spill >= 0 && state.spill <= state.dispensed);
  }
});
