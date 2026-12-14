import {test} from "node:test";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {readTrials} from "./public/lab/feedback/data.js";
import {predict} from "./public/lab/feedback/policy.js";
import {replicas,names,loadReplicas,voteCounts} from "./public/lab/seeds/replication.js";
import {simulate} from "./public/lab/simulate.js";
import {frictionLevels,aggregate,summarizeTrace} from "./public/lab/stress/metrics.js";

const lab=new URL("./public/lab/",import.meta.url);
const read=file=>readFile(new URL(file,lab),"utf8");
const weights=JSON.parse(await read("feedback/weights.json"));
const baseline=(await Promise.all(frictionLevels.map(async f=>
  readTrials(await read("stress/sweep-"+Math.round(f*100)+".csv"))))).flat();
const {models,rows}=await loadReplicas(baseline,weights,read);

test("Five fits have independent weights and identical grid, observations and labels",()=>{
  assert.equal(rows.length,10650);
  assert.equal(new Set([...models.values()].map(w=>JSON.stringify(w.layers))).size,5);
  const original=rows.filter(row=>row.controller===names[0]);
  for(const [index,name] of names.entries()){
    const model=models.get(name);
    assert.equal(model.seed,replicas[index]);
    assert.equal(model.trainSha256,weights.trainSha256);
    assert.equal(model.count,183);
    const cases=rows.filter(row=>row.controller===name);
    assert.equal(cases.length,2130);
    for(const [i,r] of cases.entries()){
      for(const key of ["friction","timeMs","tiltDeg","offset","centroidMm","triggerN","attempt"]){
        assert.equal(r[key],original[i][key]);
      }
      if(r.attempt){
        const prediction=predict("Flow",model,{centroidMm:r.centroidMm,loadN:r.triggerN});
        assert.ok(Math.abs(r.correctionMm-prediction)<1e-8);
      }else assert.equal(r.correctionMm,null);
    }
  }
});

test("Hold votes count matched settings independent of row order",()=>{
  const votes=voteCounts(rows);
  assert.deepEqual(voteCounts(rows.slice().reverse()),votes);
  assert.equal(votes.reduce((n,v)=>n+v),2130);
  assert.equal(votes.reduce((n,v,i)=>n+i*v,0),aggregate(rows).held);
  assert.throws(()=>voteCounts(rows.slice(1)),/Incomplete/);
});

test("Each selected seed runs its own correction in MuJoCo",async()=>{
  const bytes=await readFile(new URL("../robots/assets/fr3-socket.mjb",lab));
  for(const name of names){
    const r=rows.find(r=>r.controller===name&&r.offset===6.85&&r.tiltDeg===-4&&r.timeMs===25&&r.friction===.5);
    const run=await simulate(bytes,r,models.get(name));
    assert.equal(run.feedback.correction,r.correctionMm);
    assert.equal(run.summary.seated,r.seated);
    assert.equal(summarizeTrace(run.trace).held,r.held);
    assert.ok(Math.abs(run.summary.depth*1000-r.depthMm)<1e-6);
    assert.ok(Math.abs(run.summary.peak-r.peakN)<1e-6);
  }
});
