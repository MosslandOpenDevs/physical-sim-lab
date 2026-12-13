import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRun, courseLength, sample } from "./public/arena/model.js";

test("identical hurdles produce a speed-versus-recovery tradeoff",()=>{
  const pace=buildRun(0.22,false);
  const slow=buildRun(0.22,true);
  assert.equal(pace.falls,2);
  assert.equal(slow.falls,0);
  assert.equal(pace.recovery,4.2);
  assert.ok(slow.finish<pace.finish);
  assert.ok(buildRun(0.12,false).finish<buildRun(0.12,true).finish);
});
test("sampling reports a fall and stops race distance at the finish",()=>{
  const run=buildRun(0.22,false);
  const fall=run.segments.find(segment=>segment.phase==="Fall and recover");
  const state=sample(run,(fall.start+fall.end)/2);
  assert.equal(state.phase,"Fall and recover");
  assert.equal(state.walking,false);
  assert.ok(state.tilt>0 && state.recovery>0);
  assert.equal(sample(run,50).position,courseLength);
  assert.equal(sample(run,50).finish,run.finish);
});
