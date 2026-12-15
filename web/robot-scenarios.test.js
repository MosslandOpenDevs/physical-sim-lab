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

test("G1 shortened low-grip course runs with the same selectable controller",async()=>{
  const {cases}=await import("./public/robots/slip/challenge.js");
  const [compressed,raw]=await Promise.all([asset("g1/g1-slip-short.mjb.gz"),asset("g1/policy.f32")]);
  const bytes=gunzipSync(compressed);
  const weights=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
  const run=await createSlip(bytes,weights,true,cases.find(course=>course.id==="short"));
  try {
    run.advanceTo(slipDuration);
    const {exit,fallTime}=run.metrics();
    assert.ok(exit>3.4&&exit<3.5);
    assert.equal(fallTime,null);
  } finally {run.dispose();}
});

test("Go2 unassisted stair dynamics advances a free base under gravity and records a fall",async()=>{
  const {createDynamicStairs,duration}=await import("./public/robots/stairs-dynamics/model.js");
  const bytes=await asset("assets/go2-stairs.mjb");
  const [fixed,aware]=await replay(mode=>createDynamicStairs(bytes,mode,.075),duration);
  assert.equal(fixed.finish,null);
  assert.ok(fixed.slip>0.5);
  assert.equal(aware.finish,null);
  assert.ok(aware.fall>0&&aware.fall<duration);
});

test("physical FR3 plug seats aligned and jams at five millimetres",async()=>{
  const {createSocket,duration}=await import("./public/robots/socket/model.js");
  const bytes=await asset("assets/fr3-socket.mjb");
  const [aligned,shifted]=await replay(mode=>createSocket(bytes,mode?5:0),duration);
  assert.equal(aligned.seated,true);
  assert.equal(aligned.peak,0);
  assert.equal(shifted.seated,false);
  assert.ok(shifted.depth<.003);
  assert.ok(shifted.peak>100);
});

test("G1 can leave the low-grip patch upright and fall 182 ms later",async()=>{
  const {cases,lateFall,trialSummary,postExitMs}=await import("./public/robots/slip/challenge.js");
  const [compressed,raw]=await Promise.all([asset("g1/g1-slip.mjb.gz"),asset("g1/policy.f32")]);
  const model=gunzipSync(compressed),weights=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
  const run=await createSlip(model,weights,true,{...cases[0],...lateFall});
  try{
    run.advanceTo(4.32);
    assert.equal(run.metrics().exit,4.32);
    run.advanceTo(4.500);
    assert.equal(run.metrics().fallTime,null);
    run.advanceTo(4.502);
    assert.equal(run.metrics().fallTime,4.502);
    run.advanceTo(8);
    const trial=trialSummary(cases[0],run.metrics());
    assert.equal(trial.outcome,"Fall");
    assert.equal(postExitMs(trial),182);
    run.reset();run.advanceTo(8);
    assert.deepEqual(trialSummary(cases[0],run.metrics()),trial);
  }finally{run.dispose();}
});

test("G1 pelvis height crosses the fall threshold on the exact step linked from the board",async()=>{
  const {cases,reference,lateFall,postExitMs}=await import("./public/robots/slip/challenge.js");
  const {protocol}=await import("./public/robots/g1/challenge.js");
  const [compressed,raw]=await Promise.all([asset("g1/g1-slip.mjb.gz"),asset("g1/policy.f32")]);
  const bytes=gunzipSync(compressed),weights=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
  for(const [id,entry,ms,gap,before,after] of [
    ["reference",lateFall,4502,182,"3.77","-0.13"],
    ["slick",reference,4250,30,"1.25","-2.69"],
    ["fast",reference,4314,194,"1.07","-2.84"],
  ]){
    const course=cases.find(c=>c.id===id);
    const trial=await createSlip(bytes,weights,true,{...course,...entry});
    const delta=()=>((trial.data.qpos[2]-protocol.fallHeight)*1000).toFixed(2);
    try{
      trial.advanceTo(ms/1000-protocol.step);
      assert.equal(delta(),before);
      assert.equal(trial.metrics().fallTime,null);
      trial.advanceTo(ms/1000);
      assert.equal(delta(),after);
      assert.equal(trial.metrics().fallTime,ms/1000);
      assert.equal(postExitMs(trial.metrics()),gap);
    }finally{trial.dispose();}
  }
});
