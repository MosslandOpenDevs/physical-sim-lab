import assert from "node:assert/strict";
import { test } from "node:test";
import { doorState, editDoor, example, openAt } from "./public/door/model.js";

test("recorded opening and closing replay at the chosen times", () => {
  assert.equal(openAt(example, 7.75), false);
  assert.equal(openAt(example, 8), true);
  assert.equal(openAt(example, 16), false);
  const opened = editDoor([], 3);
  const closed = editDoor(opened, 5);
  assert.equal(openAt(closed, 4), true);
  assert.equal(openAt(closed, 5), false);
  assert.deepEqual(editDoor(example, 10), [{ time: 8, open: true }, { time: 10, open: false }]);
});

test("opening the door reduces differential pressure and increases flow toward the corridor", () => {
  const closed = doorState(false);
  const open = doorState(true);
  assert.equal(closed.differential.toFixed(1), "17.1");
  assert.equal(open.differential.toFixed(1), "1.7");
  assert.ok(closed.doorFlow > 0 && open.doorFlow > closed.doorFlow);
  for (const state of [open, closed]) {
    assert.ok(Math.abs(state.supplyFlow - 0.014 * state.vestibule - state.doorFlow) < 1e-12);
  }
});
