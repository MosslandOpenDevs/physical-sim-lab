import {test} from "node:test";
import assert from "node:assert/strict";
import {align,axis,eventFrame,settingsFrom,windowFor} from "./public/lab/timing.js";
import {compareSaved,tracesCsv} from "./public/lab/traces.js";
import {indexAt} from "./public/lab/trace-plot.js";
import {replay,verify} from "./verify-fr3-comparison.js";

const runs=[2.416,1.866].map((peakTime,i)=>({summary:{peakTime,contactTime:i?1.864:null},
  trace:[{attempt:0},{attempt:i}]}));
test("Arrival, peak and retry clocks require an event in each trace",()=>{
  assert.equal(align(runs,"contact"),null);
  assert.equal(align(runs,"retry"),null);
  assert.equal(eventFrame(runs[1],"retry"),1);
  assert.equal(align(runs,"bad"),null);
  const ab=align(runs,"peak"),ba=align([...runs].reverse(),"peak");
  assert.deepEqual(ab,{event:"peak",anchors:[1208,933],delta:-275,start:275,end:2000});
  assert.equal(ba.delta,275);assert.equal(ba.end,1725);
  assert.deepEqual(windowFor(ab,0,100),{lo:275,hi:2000});
  assert.deepEqual(windowFor(ba,40,2000),{lo:1705,hi:1725});
  const visible=windowFor(ab,40,1208);
  assert.deepEqual(visible,{lo:1188,hi:1228});
  assert.equal(indexAt(44,1000,visible),1188);
  assert.equal(indexAt(968,1000,visible),1228);
  const bad=settingsFrom(new URLSearchParams("signal=__proto__&sync=random&span=-40&center=-1&frame=4000&speed=50"));
  assert.deepEqual(bad,{event:"elapsed",spanMs:0,speed:1,frame:2000,signal:"load",center:2000});
});
const query=new URLSearchParams("sync=peak&frame=1208&signal=load&span=40&center=1208&speed=0.1");
const inputs=["Direct","Search"].map(controller=>({offset:3.2,timeMs:20,controller}));
test("2 ms peak comparison reproduces two independent clocks and 4,002 raw samples",async()=>{
  const bundle=await replay("insertion",inputs,query);
  const restored=JSON.parse(JSON.stringify(bundle));
  const csv=tracesCsv(bundle);
  assert.equal(csv.trim().split("\r\n").length,4003);
  assert.deepEqual(bundle.timeline.frames,[1208,933]);
  assert.deepEqual(bundle.runs.map(r=>r.state),["Outside tolerance","Seated"]);
  const result=await verify(restored,csv);
  assert.ok(result.csvChecked);
  assert.equal(result.samples,4002);
  const clock=align(bundle.runs,"peak");
  for(const signal of ["load","depth","lateral"]){
    const scale=axis(bundle.runs,clock,bundle.timeline.windows[0],signal);
    for(const [i,run] of bundle.runs.entries()){
      const {lo,hi}=bundle.timeline.windows[i];
      for(const sample of run.trace.slice(lo,hi+1)){
        const value=sample[signal]*(signal==="load"?1:1000);
        assert.ok(value>=scale.min&&value<=scale.max);
      }
    }
  }
  const damaged=structuredClone(restored);
  damaged.runs[1].trace[933].q[4]+=.001;
  assert.equal(compareSaved(damaged,bundle),"sample");
  restored.runs[0].summary.seated=true;
  assert.equal(compareSaved(restored,bundle),"summary");
  restored.runs[0].trial.sha256="invalid";
  assert.equal(compareSaved(restored,bundle),"source");
  restored.runs[1].settings.controller="Other";
  await assert.rejects(verify(restored),/Unsupported controller/);
});
test("Local replay rejects unapproved study names, conditions and model identifiers",async()=>{
  await assert.rejects(replay("toString",inputs,query),/Unsupported controller/);
  await assert.rejects(replay("insertion",inputs.map(s=>({...s,offset:12.3})),query),/absent/);
  await assert.rejects(replay("seeds",inputs.map(s=>({...s,controller:"Flow 999"})),query),/Unsupported controller/);
  await assert.rejects(replay("policy",inputs.map(s=>({...s,controller:"Fixed",bias:5})),query),/Unknown centroid/);
});

import {splitFrames} from "./public/lab/splits.js";
test("paired splits use the first shared elapsed sample after contact",()=>{
  const point=(load,depth)=>({load,depth});
  const a=[point(.05,.025),point(.06,0),point(0,.001),point(0,.024)];
  const b=a.map(()=>point(0,0));
  const expected={contact:1,gap:2,depth:3};
  assert.deepEqual(splitFrames(a,b),expected);
  assert.deepEqual(splitFrames(b,a),expected);
  assert.deepEqual(splitFrames(a,b.slice(1)),{...expected,depth:null});
  assert.deepEqual(splitFrames(a,a),{contact:null,gap:null,depth:null});
});

import {limits} from "./public/lab/rails.js";
test("both rails include withdrawal, seating depth and a one-sample load peak",()=>{
  const a=[{depth:-.0031,load:0},{depth:.0248,load:14.9}];
  const b=[{depth:0,load:0},{depth:.0006,load:148.7},{depth:0,load:0}];
  assert.deepEqual(limits([a,b]),{min:-4,max:25,load:149});
  assert.deepEqual(limits([b,a]),limits([a,b]));
  assert.deepEqual(limits([[b[0]]]),{min:0,max:24,load:1});
});

import {largestLoadGap} from "./public/lab/splits.js";
test("same-time load gaps include the last frame and keep the first tie",()=>{
  const a=Array.from({length:2001},(_,i)=>({time:i*.002,load:4}));
  const b=a.slice();
  assert.deepEqual(largestLoadGap(a,b),{index:0,gap:0});
  b[2000]={time:4,load:1};
  assert.deepEqual(largestLoadGap(a,b),{index:2000,gap:3});
  b[20]={time:.04,load:7};
  assert.deepEqual(largestLoadGap(b,a),{index:20,gap:3});
  assert.equal(largestLoadGap(a,b.slice(1)),null);
  for(const row of [undefined,{time:0,load:4},{time:.04,load:null},{time:.04,load:NaN}]){
    b[20]=row;
    assert.equal(largestLoadGap(a,b),null);
  }
});

import {loadIntervals} from "./public/lab/splits.js";
test("strict overload runs count completed steps and stop at gaps or the last sample",()=>{
  const trace=[200,140,142,140,141,142,142,NaN,145].map(load=>({load}));
  assert.deepEqual(loadIntervals(trace,140,6),[
    {start:2,peak:2,end:2,ms:2,sustained:false},
    {start:4,peak:5,end:6,ms:6,sustained:true},
    {start:8,peak:8,end:8,ms:2,sustained:false}
  ]);
  assert.deepEqual(loadIntervals(trace,145,2),[]);
});

import {intervalContext} from "./public/lab/splits.js";
test("a load return need not mean separation; the final frame never invents a return",()=>{
  const a=Array.from({length:30},()=>({load:1}));
  const b=a.slice();
  b[23]={load:.05};
  const result=intervalContext({start:1,end:3},a,b);
  assert.equal(result.before,0);
  assert.equal(result.recovery,4);
  assert.equal(result.divergence,23);
  assert.equal(intervalContext({start:1,end:2},a,b).divergence,null);
  assert.equal(intervalContext({start:1,end:29},a,a).recovery,null);
  assert.equal(intervalContext({start:1,end:29},a,a).divergence,null);
});

import {excessHistory} from "./public/lab/splits.js";
test("excess impulse uses step ends, counts returns across equality and keeps the first half crossing",()=>{
  const trace=[999,11,13,10,9,14].map(load=>({load}));
  const result=excessHistory(trace,10);
  assert.equal(result.total,.016);
  assert.equal(result.halfway,2);
  assert.equal(result.ms,6);
  assert.equal(result.reentries,1);
  assert.equal(result.cumulative[4],.008);
  const none=excessHistory(trace,14);
  assert.equal(none.total,0);
  assert.equal(none.halfway,null);
  assert.equal(none.reentries,0);
  assert.equal(excessHistory([...trace,undefined],10),null);
});
