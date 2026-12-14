// Exhaustive, read-only check of the three signed sweeps against browser-style traces.
// Run separately from the faster representative tests.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {createSocket,duration} from "./public/robots/socket/model.js";
import {classify,readTrials} from "./public/lab/feedback/data.js";
import {directionalPairs} from "./public/lab/pairs.js";
const asset=name=>readFileSync(new URL("./public/"+name,import.meta.url));
const bytes=asset("robots/assets/fr3-socket.mjb");
const report=JSON.parse(asset("lab/study.json"));
assert.equal(createHash("sha256").update(bytes).digest("hex"),report.modelSha256);
const trials=report.rows.concat(readTrials(String(asset("lab/feedback/continuous.csv")))
  .map(row=>({...row,state:classify(row)})));
const maxError={depthMm:0,lateralMm:0,peakN:0};
let checked=0;
for(const controller of ["Direct","Search","Continuous"]){
  for(const timeMs of [10,20,30]){
    const group=trials.filter(r=>r.controller===controller&&r.timeMs===timeMs);
    const pairs=directionalPairs(group,controller,timeMs);
    assert.equal(group.length,101);
    assert.equal(group.filter(r=>!r.offset).length,1);
    for(const row of group){
      const run=await createSocket(bytes,row.offset,{timeMs,record:true,
        search:controller!=="Direct",continuous:controller==="Continuous"});
      try{
        run.advanceTo(duration);
        const context=[controller,timeMs,row.offset].join(" ");
        const end=run.metrics(),trace=run.trace;
        const measured={depthMm:end.depth*1000,lateralMm:end.lateral*1000,peakN:end.peak};
        assert.equal(trace.length,1+duration/report.stepSeconds,context);
        assert.equal(end.contactTime,trace.find(sample=>sample.load>.05)?.time??null,context);
        assert.equal(end.peak,Math.max(...trace.map(s=>s.load)),context);
        assert.equal(end.peakTime,end.peak>0?trace.find(s=>s.load===end.peak).time:null,context);
        assert.equal(end.attempt,row.attempt,context);
        assert.equal(classify({...measured,...end}),row.state,context);
        for(const key of ["contactTime","peakTime"])if(key in row)assert.equal(end[key],row[key],context);
        for(const key of Object.keys(maxError)){
          const error=Math.abs(measured[key]-row[key]);
          assert.ok(error<1e-6,context+" "+key+" "+error);
          maxError[key]=Math.max(maxError[key],error);
        }
        checked++;
      }finally{run.dispose();}
    }
    console.log(JSON.stringify({controller,timeMs,checked:group.length,
      changedCategory:pairs.filter(p=>p.different).length,changedSeat:pairs.filter(p=>p.seatChanged).length,
      changedAttempts:pairs.filter(({a,b})=>a.attempt!==b.attempt).length}));
  }
}
assert.equal(checked,909);
console.log(JSON.stringify({checked,maxError,engine:report.engine,modelSha256:report.modelSha256}));
