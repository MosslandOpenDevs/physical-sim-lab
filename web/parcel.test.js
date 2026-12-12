import assert from "node:assert/strict";
import { test } from "node:test";
import { deck, duration, parcelHeight, snapshot } from "./public/parcel/model.js";

test("both strategies see the same slipping parcel, then aim at different positions", () => {
  const duringFall = snapshot(6.05, false);
  assert.equal(duringFall.phase, "Slipping");
  assert.ok(duringFall.box[1] > deck + parcelHeight / 2);
  assert.deepEqual(duringFall.box, snapshot(6.05, true).box);
  const fixed = snapshot(7.1, false);
  const recheck = snapshot(7.1, true);
  assert.deepEqual(fixed.box, recheck.box);
  assert.equal(fixed.target, 0);
  assert.equal(recheck.target, 0.27);
  assert.equal(fixed.drops, 1);
  assert.equal(recheck.retries, 0);
});

test("rechecking recovers two of three drops and transfer direction mirrors the batch", () => {
  for (const mode of ["load", "unload"]) {
    const fixed = snapshot(duration, false, mode);
    const recheck = snapshot(duration, true, mode);
    assert.deepEqual([fixed.completed, fixed.throughput, fixed.drops, fixed.retries], [3, 360, 3, 3]);
    assert.deepEqual([recheck.completed, recheck.throughput, recheck.drops, recheck.retries], [5, 600, 3, 3]);
    assert.equal(Math.sign(recheck.box[0]), mode === "load" ? -1 : 1);
    assert.equal(snapshot(24.9, true, mode).phase, "Retry missed · staged");
  }
});
