import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {gunzipSync} from "node:zlib";
import {createPolicy} from "./public/robots/g1/policy.js";
import {createWalker,duration} from "./public/robots/g1/physics.js";
import {createReach} from "./public/robots/reach/physics.js";

const asset=path=>readFile(new URL(`./public/robots/${path}`,import.meta.url));
async function weights() {
  const buffer=await asset("g1/policy.f32");
  return new Float32Array(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength));
}

test("G1 recurrent inference matches the exported TorchScript reference and resets",async()=>{
  const [raw,policyWeights]=await Promise.all([asset("g1/policy-reference.json"),weights()]);
  const reference=JSON.parse(raw);
  const policy=createPolicy(policyWeights);
  for (let run=0;run<2;run++) {
    policy.reset();
    for (const [index,expected] of reference.outputs.entries()) {
      const input=Float32Array.from(reference.observation,value=>value*(index+1));
      const received=policy.act(input);
      for (const [i,value] of received.entries()) assert.ok(Math.abs(value-expected[i])<0.00001,`step ${index} action ${i}`);
    }
  }
});

test("G1 tracks two commands through the same timed MuJoCo trial",async()=>{
  const [compressed,policyWeights]=await Promise.all([asset("g1/g1.mjb.gz"),weights()]);
  const walker=await createWalker(gunzipSync(compressed),policyWeights);
  try {
    for (const [command,distance,rmse] of [[0.5,3.647,0.036],[1.0,6.893,0.100]]) {
      walker.reset(command);
      walker.advanceTo(duration);
      const score=walker.metrics();
      assert.equal(score.time,duration);
      assert.equal(score.fallTime,null);
      assert.ok(Math.abs(score.distance-distance)<0.02,JSON.stringify(score));
      assert.ok(Math.abs(score.rmse-rmse)<0.01,JSON.stringify(score));
    }
  } finally {walker.dispose();}
});

test("FR3 can clear the column while preserving the same tool pose",async()=>{
  const reach=await createReach(await asset("assets/fr3-post.mjb"));
  try {
    const {locked,free}=reach.compare(0,0.06);
    assert.ok(locked.clearance<-0.06);
    assert.ok(free.clearance>=0.005);
    assert.ok(free.positionError<=0.001);
    assert.ok(free.angleError<=0.2);
    assert.notEqual(free.q[2],locked.q[2]);
    const moved=reach.compare(0,0.24);
    assert.ok(moved.locked.clearance>=0.005);
    assert.deepEqual(moved.locked,moved.free);
  } finally {reach.dispose();}
});
