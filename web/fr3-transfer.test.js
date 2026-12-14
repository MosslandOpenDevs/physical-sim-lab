import assert from "node:assert/strict";
import {test} from "node:test";
import {loadFiles} from "./fr3-weights.js";
import {createProbe,clockStep,stepSeconds} from "./public/lab/probe/physics.js";
import {evaluate,infer} from "./public/lab/probe/policy.js";
import {groupResults,parseResults,verify,keyOf} from "./public/lab/probe/results.js";
import {fittingFixtures,evaluationFixtures,study,seeds,streams,learned,policies} from "./public/lab/transfer/protocol.js";

const {bytes,asset,models,manifest}=loadFiles("transfer");
const fitting=fittingFixtures(),evaluation=evaluationFixtures();
const observations=JSON.parse(asset("observations.json"));
const windows=asset("windows.bin",manifest.inputs["windows.bin"]);
const lines=String(asset("fixtures.csv",manifest.inputs["fixtures.csv"])).trim().split("\n");
const fields=lines.shift().split(",");
const close=(a,b,epsilon=1e-8)=>assert.ok(Math.abs(a-b)<epsilon,a+" ≠ "+b);
const rows=name=>parseResults(String(asset(name+".csv")));
const read=(index,mixed=0)=>Array.from({length:25},(_,i)=>Array.from({length:20},(_,j)=>
  windows.readFloatLE(4*(index*1000+500*mixed+20*i+j))));

test("The scheduled study balances every split and holds out position, clearance, time and 250 µs",()=>{
  assert.equal(observations.study,study);
  assert.deepEqual(observations.channels,streams);
  assert.equal(observations.modelSha256,manifest.modelSha256);
  assert.deepEqual(observations.files,manifest.inputs);
  assert.deepEqual(observations.shape,[5184,2,25,20]);
  assert.equal(windows.length,5184*2*25*20*4);
  assert.equal(fitting.length,5184);
  assert.equal(evaluation.length,1024);
  assert.equal(new Set(evaluation.map(keyOf)).size,1024);
  assert.equal(new Set(fitting.map(f=>f.dxMm+"/"+f.dyMm)).size,5184);
  assert.deepEqual(fields,Object.keys({...fitting[0],windowIndex:0,labelX:0,labelY:0}));
  for(const [i,f] of fitting.entries()){
    assert.equal(lines[i],Object.values({...f,windowIndex:i,labelX:-f.dxMm,labelY:-f.dyMm}).join(","));
    assert.ok([500,1000,2000].includes(f.mixedUs));
    if(f.mixedUs===2000)assert.deepEqual(read(i,1),read(i));
    for(const axis of [f.dxMm,f.dyMm])assert.notEqual(axis*4%1,0);
  }
  for(const key of ["dxMm","dyMm","timeMs","clearanceMm"]){
    const training=new Set(fitting.map(f=>f[key]));
    assert.ok(evaluation.every(f=>!training.has(f[key])));
  }
  for(const [split,total] of [["train",4608],["validation",576]]){
    const subset=fitting.filter(f=>f.split===split);
    assert.equal(subset.length,total);
    for(const step of [500,1000,2000])assert.equal(subset.filter(f=>f.mixedUs===step).length,total/3);
    for(const gap of [.25,.5,1])for(const tau of [10,20,30]){
      const group=subset.filter(f=>f.clearanceMm===gap&&f.timeMs===tau);
      const n=[500,1000,2000].map(dt=>group.filter(f=>f.mixedUs===dt).length);
      assert.ok(Math.max(...n)-Math.min(...n)<=1);
    }
  }
});

test("18 fits agree with all 108 PyTorch predictions and ignore excluded signals",()=>{
  let checks=0,maximum=0;
  for(const mode of learned){
    assert.equal(models[mode].length,seeds.length);
    for(const [i,model] of models[mode].entries()){
      const saved=manifest.models[mode][i];
      assert.equal(saved.seed,seeds[i]);
      assert.equal(saved.epoch,saved.validationCurve.reduce((a,b)=>a[1]<=b[1]?a:b)[0]);
      assert.equal(saved.validationCurve.length,20);
      assert.equal(model.mean.length,501);
      for(const [k,index] of manifest.validationChecks.entries()){
        const row=fitting[index];
        assert.equal(row.split,"validation");
        const observation={samples:read(index),clearanceMm:row.clearanceMm};
        const predicted=infer(model,observation);
        for(const j of [0,1])maximum=Math.max(maximum,Math.abs(predicted[j]-saved.checks[k][j]));
        for(const sample of observation.samples){
          if(mode.startsWith("Wrench"))sample.fill(NaN,6);
          if(mode.startsWith("Joints"))sample.fill(NaN,0,6);
        }
        assert.deepEqual(infer(model,observation),predicted);
        checks++;
      }
    }
  }
  assert.equal(checks,108);
  assert.ok(maximum<1e-4);
});

test("Time-locked joint inputs use actual pre-step positions and commanded targets throughout the probe",async()=>{
  for(const substeps of [1,2,4]){
    const app=await createProbe(bytes,{substeps});
    try{
      const id=fitting.findIndex(f=>f.mixedUs===2000/substeps);
      const fixture=fitting[id];
      const example=evaluate(app,fixture,"JointsMix",models,true,true,true);
      const {window,trace,inputs,summary}=example;
      close(summary.triggerTime,1.88);
      assert.equal(trace.length,2001);
      assert.equal(trace[clockStep].phase,"Explore");
      assert.equal(trace[clockStep-1].phase,"Approach");
      assert.equal(trace[clockStep+120].phase,"Withdraw");
      assert.deepEqual(window.map(row=>row.map(Math.fround)),read(id,1));
      assert.deepEqual(inputs.q0,trace[0].q);
      for(const [i,sample] of window.entries()){
        const k=clockStep+5*i;
        close(trace[k].time,1.88+i*.01);
        assert.deepEqual(sample,trace[k].wrench.concat(trace[k].joints));
        assert.deepEqual(sample.slice(6,13),inputs.ctrl[k].map((u,j)=>1000*(u-trace[k].q[j])));
      }
      const chronological=trace.slice(0,-1);
      close(summary.peakN,Math.max(...chronological.map(s=>s.forceN)));
      close(summary.impulseNs,chronological.reduce((s,r)=>s+r.forceN*stepSeconds,0));
      assert.deepEqual(app.run(fixture,{clocked:true,mode:"probe",observeOnly:true}).window,window);
    }finally{app.dispose();}
  }
});

test("Matched score grids have eight policies, identical measured histories and the specified hold metric",async()=>{
  for(const [us,name] of [[2000,"scores"],[1000,"dt-1000us"],[500,"dt-500us"],[250,"dt-250us"]]){
    const full=rows(name);
    const groups=groupResults(full,policies);
    assert.equal(full.length,8192);
    assert.equal(groups.length,1024);
    for(const [index,group] of groups.entries()){
      assert.equal(keyOf(group.Repeat),keyOf(evaluation[index]));
      assert.equal(group.Repeat.shiftX,0);
      assert.equal(group.Repeat.shiftY,0);
      assert.equal(group.Oracle.shiftX,-group.Oracle.dxMm);
      assert.equal(group.Oracle.shiftY,-group.Oracle.dyMm);
      for(const policy of policies){
        const r=group[policy];
        close(r.triggerTime,1.88);
        assert.equal(r.seated,r.depthMm>=24&&r.marginMm!==null&&r.marginMm>=0);
        if(r.held)assert.ok(r.seated);
        assert.equal(r.outcome,r.held?"Held":r.seated?"Late":r.depthMm<24?"Shallow":"Interference");
        assert.ok(Math.max(Math.abs(r.shiftX),Math.abs(r.shiftY))<=5);
        assert.ok(r.peakN>0&&r.impulseNs>0&&r.peakTime>=0&&r.peakTime<4);
      }
    }
    const app=await createProbe(bytes,{substeps:2000/us});
    try{
      const n=11+256*Math.log2(2000/us),f=evaluation[n];
      let start;
      for(const controller of policies){
        const {window,summary,trace}=evaluate(app,f,controller,models,true,false,true);
        if(start)assert.deepEqual(window,start);
        start=window;
        verify(groups[n][controller],summary);
        assert.equal(trace.slice(1900).every(t=>t.seated),summary.held);
      }
    }finally{app.dispose();}
  }
});

test("Primary-step ensemble shifts equal the mean of the three re-evaluated seed commands",()=>{
  const all=rows("seeds");
  const full=groupResults(rows("dt-250us"),policies);
  assert.equal(all.length,18432);
  let i=0;
  for(const group of full)for(const name of learned){
    const members=all.slice(i,i+3);
    assert.deepEqual(members.map(r=>r.seed),seeds);
    assert.ok(members.every(r=>r.controller===name&&keyOf(r)===keyOf(group[name])));
    for(const column of ["shiftX","shiftY"]){
      close(group[name][column],members.reduce((s,r)=>s+r[column],0)/3);
    }
    i+=3;
  }
  assert.equal(i,all.length);
});

test("Native open-loop comparisons include all steps, controllers and fixture combinations",()=>{
  const native=JSON.parse(asset("native.json"));
  assert.equal(native.modelSha256,manifest.modelSha256);
  assert.equal(native.rows.length,128);
  for(const dt of [2000,1000,500,250])for(const policy of policies){
    const set=native.rows.filter(r=>r.stepUs===dt&&r.controller===policy);
    assert.equal(new Set(set.map(keyOf)).size,4);
    for(const row of set)assert.ok(evaluation.some(f=>keyOf(row)===keyOf(f)));
  }
  for(const [metric,limit] of Object.entries(native.limits)){
    assert.equal(native.maxAbs[metric],Math.max(...native.rows.map(row=>row[metric])));
    assert.ok(native.maxAbs[metric]<limit);
  }
});
