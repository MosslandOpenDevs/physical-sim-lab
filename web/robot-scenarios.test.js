import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {gunzipSync} from "node:zlib";
import {createSlip,duration as slipDuration} from "./public/robots/slip/model.js";
import {createStairs,duration as stairDuration} from "./public/robots/stairs/model.js";
import {createCart,duration as cartDuration} from "./public/robots/cart/model.js";

const asset=path=>readFile(new URL(`./public/robots/${path}`,import.meta.url));

async function replay(create,duration) {
  const results=[];
  for(const adaptive of [false,true]){
    const run=await create(adaptive);
    try {
      run.advanceTo(duration);
      results.push(run.metrics());
      run.reset();
      assert.equal(run.metrics().time,0);
    } finally {run.dispose();}
  }
  return results;
}

test("G1 shorter-step controller clears the fixed low-grip strip upright",async()=>{
  const [compressed,raw]=await Promise.all([asset("g1/g1-slip.mjb.gz"),asset("g1/policy.f32")]);
  const bytes=gunzipSync(compressed);
  const weights=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
  const [constant,adaptive]=await replay(mode=>createSlip(bytes,weights,mode),slipDuration);
  assert.ok(constant.enter>0&&constant.fallTime>constant.enter);
  assert.equal(constant.exit,null);
  assert.equal(adaptive.fallTime,null);
  assert.ok(Math.abs(adaptive.exit-4.58)<0.04);
  assert.ok(adaptive.distance>6);
});

test("Go2 lift-first swings clear all risers without sampled foot overlaps",async()=>{
  const bytes=await asset("assets/go2-stairs.mjb");
  const [fixed,terrain]=await replay(mode=>createStairs(bytes,mode),stairDuration);
  assert.equal(fixed.passed,3);
  assert.ok(fixed.hits>0);
  assert.equal(terrain.passed,3);
  assert.equal(terrain.hits,0);
  assert.ok(terrain.finished>6&&terrain.finished<6.2);
});

test("load-aware cart clears the doorway and makes the right-angle delivery",async()=>{
  const [fixed,adaptive]=await replay(createCart,cartDuration);
  assert.equal(fixed.finished,null);
  assert.ok(fixed.peak>100);
  assert.equal(adaptive.peak,0);
  assert.equal(adaptive.dropped,null);
  assert.ok(Math.abs(adaptive.finished-8.92)<0.05);
});
