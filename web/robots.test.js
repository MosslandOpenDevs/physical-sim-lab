import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { evaluate } from "./run-robot-bench.js";

test("the published model baselines are reproducible and distinguish contact tasks", async () => {
  const expected=JSON.parse(await readFile(new URL("./public/robots/baselines.json",import.meta.url),"utf8"));
  const actual=await evaluate();
  assert.deepEqual(actual,expected);
  const [crouch,landing,push,sweep]=actual.results.map(row=>row.metrics);
  assert.ok(crouch.minimumBodyHeightM < crouch.finalBodyHeightM);
  assert.ok(landing.firstFootContactS > 0 && landing.finalFootContacts === 4);
  assert.equal(push.robotParcelContact,true);
  assert.ok(push.parcelDisplacementM > 0.2);
  assert.equal(sweep.robotParcelContact,false);
  assert.ok(sweep.parcelDisplacementM < 0.001);
});

test("a replacement controller runs on each physics step of its selected task", async () => {
  let calls=0;
  const actual=await evaluate({sweep({task,data}) {
    assert.equal(task,"sweep");
    calls++;
    data.ctrl[0]=0;
  }});
  assert.equal(calls,1750);
  assert.equal(actual.results.at(-1).controller,"custom");
  assert.equal(actual.results[2].controller,"reference");
});
