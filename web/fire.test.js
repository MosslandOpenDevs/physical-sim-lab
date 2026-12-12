import assert from "node:assert/strict";
import { test } from "node:test";
import { stateAt } from "./public/fire/model.js";

test("one fire signal stops the AHU while the return feedback distinguishes the scenarios", () => {
  assert.equal(stateAt(0).actual.ahu, 1);
  assert.equal(stateAt(8).command.return, false);
  assert.equal(stateAt(10).actual.ahu, 0.5);
  assert.equal(stateAt(12).actual.ahu, 0);
  assert.equal(stateAt(13).actual.return, 0);
  assert.equal(stateAt(13, true).actual.return, 1);
  assert.equal(stateAt(13, true).mismatch, false);
  assert.equal(stateAt(14, true).mismatch, true);
});

test("dedicated fan flows follow the dampers and the open return changes pressure", () => {
  assert.equal(stateAt(15).exhaustFlow, 0);
  assert.equal(stateAt(14, true).returnFlow, 0);
  assert.equal(stateAt(17).returnFlow, 0);
  assert.ok(stateAt(17, true).returnFlow > 0);
  assert.equal(stateAt(18).supplyFlow, 0);
  const normal = stateAt(26);
  const fault = stateAt(26, true);
  assert.equal(normal.returnFlow, 0);
  assert.ok(fault.returnFlow > 0);
  assert.equal(normal.differential.toFixed(1), "17.1");
  assert.equal(fault.differential.toFixed(1), "20.4");
  for (const state of [normal, fault]) {
    const outdoorFlow = 0.035 * state.fire + 0.035 * state.corridor + 0.014 * state.vestibule;
    assert.ok(Math.abs(outdoorFlow - (state.supplyFlow - state.exhaustFlow)) < 1e-10);
  }
});
