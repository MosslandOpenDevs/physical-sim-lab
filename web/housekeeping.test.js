import assert from "node:assert/strict";
import { test } from "node:test";
import { snapshot, duration } from "./public/housekeeping/model.js";

test("the two strategies share the same initial sheet and snag", () => {
  assert.deepEqual(snapshot(2, false), snapshot(2, true));
  assert.deepEqual(snapshot(3, false).corners, snapshot(3, true).corners);
});

test("regrasp recovers the snag and the hold case reaches handoff", () => {
  const hold = snapshot(duration, false);
  const recovery = snapshot(duration, true);
  assert.equal(hold.handoff, true);
  assert.equal(hold.rms.toFixed(3), "0.278");
  assert.equal(hold.retry, 0);
  assert.equal(snapshot(6.95, true).complete, false);
  assert.equal(snapshot(7, true).complete, true);
  assert.equal(recovery.retry, 1);
  assert.equal(recovery.rms, 0);
});
