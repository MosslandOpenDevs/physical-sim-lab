import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createLanding, references} from "./public/robots/landing/challenge.js";
import {heights,rolls,measure,readGrid,resultCode,toCsv,samples} from "./public/robots/landing/probes.js";

const bytes=await readFile(new URL("./public/robots/assets/go2.mjb",import.meta.url));
const csv=await readFile(new URL("./public/robots/landing/recovery.csv",import.meta.url),"utf8");
const grid=readGrid(csv);

test("Go2 recovery covers each PD pair once at every signed pose",()=>{
  assert.equal(createHash("sha256").update(bytes).digest("hex"),"e043ddc38513dfb1478a79ef77161f75eaa543976dc06439478b7169516766fd");
  assert.equal(grid.size,780);
  assert.equal(heights.length*rolls.length,grid.size);
  const counts={};
  for(const pair of grid.values()){
    const code=resultCode(...pair);
    counts[code]=(counts[code]||0)+1;
    for(const row of pair){
      assert.ok(row.firstFootMs>0&&row.firstFootMs<=3000);
      assert.equal(row.stableMs===null,!!row.failure);
      assert.equal(row.nonFootMs!==null,row.failure==="Non-foot floor contact");
      if(!row.failure)assert.ok(row.stableMs>=row.fourFeetMs&&row.stableMs<=2600);
    }
  }
  assert.deepEqual(counts,{neither:28,fasterA:114,tie:4,fasterB:628,onlyA:6});
  assert.equal(toCsv([...grid.values()].flat()),csv);
  assert.throws(()=>readGrid(csv.replace("36,-32,1,","36,-32,0,")),/Duplicate/);
});

test("recorded challenge, reversal, single and double failures agree with fresh 2 ms traces",async()=>{
  for(const [h,r] of [[40,8],[40,28],[48,31],[48,-31],[80,32]]){
    for(const i of [0,1]){
      const {summary,trace,run,pose}=await measure(bytes,h,r,i,true);
      try{
        assert.deepEqual(summary,grid.get(h+"/"+r)[i]);
        assert.equal(trace.length,samples);
        assert.equal(trace[0].feet,0);
        assert.equal(trace.findIndex(x=>x.feet)*2,summary.firstFootMs);
        assert.equal(trace.findIndex(x=>x.fallen),summary.nonFootMs===null?-1:summary.nonFootMs/2);
        pose(0);
        assert.equal(run.data.qpos[2],h/100);
        pose(217);
        assert.deepEqual(run.data.qpos,trace[217].qpos);
      }finally{run.dispose();}
    }
  }
  await assert.rejects(measure(bytes,40,34,0),RangeError);
});

test("an extra launch argument cannot change the public Go2 challenge",async()=>{
  const trial=await createLanding(bytes,references[1],{height:0.48,rollDeg:31});
  try{
    assert.equal(trial.data.qpos[2],.4);
    trial.advanceTo(3);
    assert.equal(trial.metrics().score,.31);
  }finally{trial.dispose();}
});
