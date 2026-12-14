import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {createSocket,duration} from "./public/robots/socket/model.js";
import {predict,policies} from "./public/lab/feedback/policy.js";
import {readTrials} from "./public/lab/feedback/data.js";

const data=name=>readFile(new URL("./public/lab/feedback/"+name,import.meta.url));
const bytes=await data("../../robots/assets/fr3-socket.mjb");
const weights=JSON.parse(await data("weights.json"));
const train=await data("train.csv");
const demonstrations=readTrials(String(train));
const continuous=readTrials(String(await data("continuous.csv")));
const nominal=readTrials(String(await data("test.csv")));
const biased=readTrials(String(await data("bias.csv")));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+" does not match "+b);

test("Only successful, triggered corrections train the two models",()=>{
  assert.equal(createHash("sha256").update(train).digest("hex"),weights.trainSha256);
  assert.equal(demonstrations.length,186);
  const selected=demonstrations.filter(r=>r.correctionMm!==null&&r.seated);
  assert.equal(selected.length,183);
  assert.equal(selected.length,weights.count);
  for(const r of selected)assert.equal(r.correctionMm,-r.offset);
});

test("Held-out time constants and offsets do not leak across the split",()=>{
  const offsets=new Set(demonstrations.map(row=>row.offset));
  const constants=new Set(demonstrations.map(row=>row.timeMs));
  for(const [index,table] of [nominal,biased].entries()){
    const ids=new Set();
    for(const r of table){
      assert.ok(!offsets.has(r.offset)&&!constants.has(r.timeMs));
      ids.add([r.timeMs,r.offset,r.controller].join("/"));
      assert.equal(r.seated,r.depthMm>=24&&r.lateralMm<=2);
      if(r.attempt){
        assert.ok(r.triggerN>5);
        close(r.correctionMm,predict(r.controller,weights,{centroidMm:r.centroidMm,loadN:r.triggerN},index*.75));
      }else{
        assert.equal(r.offset,2.05);
        assert.equal(r.correctionMm,null);
      }
    }
    assert.equal(ids.size,300);
    assert.equal(table.length,300);
    for(const [i,p] of policies.entries()){
      const trials=table.filter(row=>row.controller===p);
      assert.equal(trials.length,100);
      assert.equal(trials.filter(row=>row.seated).length,[70,98,98][i]);
      const error=trials.reduce((n,r)=>n+r.lateralMm,0)/trials.length;
      assert.equal(error.toFixed(3),[["1.410","0.238","0.115"],["1.410","1.354","1.441"]][index][i]);
    }
  }
});

test("Changing only the withdrawal waypoint preserves seating while moving peak loads both ways",async()=>{
  const {rows}=JSON.parse(await data("../study.json"));
  const search=rows.filter(r=>r.controller==="Search");
  assert.equal(continuous.length,303);
  continuous.forEach((r,i)=>{
    assert.equal(r.timeMs,search[i].timeMs);
    assert.equal(r.offset,search[i].offset);
    assert.equal(r.seated,true);
  });
  assert.equal(continuous.filter((r,i)=>r.peakN<search[i].peakN-.001).length,123);
  assert.equal(continuous.filter((r,i)=>r.peakN>search[i].peakN+.001).length,57);
});

test("Replaying corrections in the physics engine reproduces the held-out summaries",async()=>{
  for(const [table,bias] of [[nominal,0],[biased,.75],[continuous,0]]){
    const samples=table.filter(r=>table===continuous?r.timeMs===20&&[-3.3,2.1,3.3].includes(r.offset):
      (r.timeMs===25&&[6.85,2.05].includes(r.offset))||(r.timeMs===15&&r.offset===-5.85));
    for(const r of samples){
      const correct=table===continuous?null:input=>{
        assert.deepEqual(Object.keys(input),["centroidMm","loadN"]);
        return predict(r.controller,weights,input,bias);
      };
      const run=await createSocket(bytes,r.offset,{timeMs:r.timeMs,search:true,continuous:true,record:true,correct});
      try{
        run.advanceTo(duration);
        const m=run.metrics();
        assert.equal(m.seated,r.seated);
        assert.equal(m.attempt,r.attempt);
        close(m.peak,r.peakN);close(m.lateral*1000,r.lateralMm);close(m.depth*1000,r.depthMm);
        if(correct&&m.attempt)close(run.feedback().correction,r.correctionMm);
        run.reset();
        assert.deepEqual(run.feedback(),{observation:null,correction:null});
      }finally{run.dispose();}
    }
  }
});
