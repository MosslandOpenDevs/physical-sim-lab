import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {simulate} from "./public/lab/simulate.js";
import {poseAt} from "./public/lab/pose.js";
import {readTrials} from "./public/lab/feedback/data.js";
import {policies} from "./public/lab/feedback/policy.js";
import {times,tilts,offsets,frictionLevels,summarizeTrace,aggregate} from "./public/lab/stress/metrics.js";

const file=name=>readFile(new URL("./public/lab/"+name,import.meta.url));
const bytes=await file("../robots/assets/fr3-socket.mjb");
const weights=JSON.parse(await file("feedback/weights.json"));
const rows=(await Promise.all(frictionLevels.map(async f=>
  readTrials(String(await file("stress/sweep-"+Math.round(100*f)+".csv")))))).flat();
const close=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+" differs from "+b);

test("All tilt, friction and offset pairs are complete and in display order",()=>{
  let n=0;
  for(const friction of frictionLevels)for(const tiltDeg of tilts)for(const timeMs of times){
    for(const offset of offsets)for(const controller of policies){
      const r=rows[n++];
      assert.deepEqual([r.friction,r.tiltDeg,r.timeMs,r.offset,r.controller],[friction,tiltDeg,timeMs,offset,controller]);
      assert.equal(r.seated,r.depthMm>=24&&r.lateralMm<=2);
      assert.equal(r.held,r.stableFrom!==null&&r.stableFrom<=3.8+1e-9);
      assert.equal(r.seated,r.stableFrom!==null);
      assert.ok(r.impulseNs>=0&&r.impulseNs<=r.peakN*4+1e-6);
    }
  }
  assert.equal(n,6390);
  assert.equal(rows.length,n);
});

test("Zero tilt at unit sliding friction recovers the previous 300 policy evaluations",async()=>{
  const previous=readTrials(String(await file("feedback/test.csv")));
  for(const trial of previous){
    const match=rows.find(r=>r.tiltDeg===0&&r.friction===1&&r.controller===trial.controller&&
      r.timeMs===trial.timeMs&&r.offset===trial.offset);
    assert.equal(match.seated,trial.seated);
    close(match.depthMm,trial.depthMm);close(match.lateralMm,trial.lateralMm);close(match.peakN,trial.peakN);
  }
});

test("Final hold and impulse include the last interval and exclude an early seat loss",()=>{
  const samples=Array.from({length:2001},(_,i)=>({time:i*.002,depth:.025,lateral:0,load:i?1:0}));
  samples[1899].lateral=.003;
  close(summarizeTrace(samples).impulseNs,4);
  assert.ok(summarizeTrace(samples).held);
  samples[1900].depth=.02;
  assert.ok(!summarizeTrace(samples).held);
  samples.at(-1).depth=.01;
  assert.equal(summarizeTrace(samples).stableFrom,null);
  const group=aggregate(Array.from({length:20},(_,i)=>({held:i<10,seated:i<11,peakN:i,
    impulseNs:1,stableFrom:1+i*.002})));
  assert.deepEqual(group,{n:20,seated:11,held:10,p95Peak:18,meanImpulse:1,medianStart:1.008});
});

test("Rendered tilt has the commanded sign and held results reproduce from the raw time series",async()=>{
  const cases=rows.filter(r=>r.timeMs===25&&r.offset===6.85&&r.friction===.5&&[-4,0,2].includes(r.tiltDeg));
  assert.equal(cases.length,9);
  for(const r of cases){
    const run=await simulate(bytes,r,weights);
    const mark=summarizeTrace(run.trace);
    const {geom_xmat:rotation}=poseAt(run,0);
    const wall=9*run.geometry.names.indexOf("socket-wall-0-1");
    const plug=9*run.geometry.names.indexOf("plug");
    const tiltSin=[0,3,6].reduce((dot,i)=>dot+rotation[wall+i]*rotation[plug+i+2],0);
    close(Math.asin(tiltSin)*180/Math.PI,r.tiltDeg,.02);
    assert.equal(mark.held,r.held);
    assert.equal(mark.stableFrom,r.stableFrom);
    close(mark.impulseNs,r.impulseNs);close(run.summary.peak,r.peakN);
    close(run.summary.depth*1000,r.depthMm);close(run.summary.lateral*1000,r.lateralMm);
  }
});
