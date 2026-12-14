import {test} from "node:test";
import assert from "node:assert/strict";
import {asset,manifest,bytes,models} from "./fr3-probe-files.js";
import {createProbe,stepSeconds} from "./public/lab/probe/physics.js";
import {measurePose,corners,section} from "./public/lab/probe/geometry.js";
import {evaluate,infer,motion} from "./public/lab/probe/policy.js";
import {clearances,policies,learned,seeds,fittingFixtures,evaluationFixtures} from "./public/lab/probe/protocol.js";
import {verify,parseResults,keyOf,groupResults,summarize,pairedCounts} from "./public/lab/probe/results.js";

const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,a+" ≠ "+b);
const observations=JSON.parse(asset("observations.json"));
const fixtures=String(asset("fixtures.csv",manifest.inputs["fixtures.csv"])).trim().split("\n");
const fields=fixtures.shift().split(",");
const training=fixtures.map(s=>Object.fromEntries(s.split(",").map((v,i)=>[fields[i],
  fields[i]==="split"?v:v===""?null:Number(v)])));
const windows=asset("windows.bin",manifest.inputs["windows.bin"]);
const used=training.filter(row=>row.windowIndex!==null);
function samples(index,active){
  const base=(index*2+Number(active))*25;
  return Array.from({length:25},(_,step)=>Array.from({length:6},(_,k)=>
    windows.readFloatLE(((base+step)*6+k)*4)));
}

test("The plug envelope considers only the inserted segment, including tilted rim crossings",()=>{
  const identity=[1,0,0,0,1,0,0,0,1];
  assert.equal(measurePose([3,1,-21],identity,.5).margin,null);
  const centered=measurePose([0,0,5],identity,.25);
  assert.equal(centered.seated,true);
  near(centered.margin,.25);
  assert.equal(measurePose([.26,0,5],identity,.25).seated,false);
  assert.equal(measurePose([0,.4,3],identity,.5).seated,false);
  const angle=Math.PI/60,c=Math.cos(angle),s=Math.sin(angle);
  const tilted=[c,0,s,0,1,0,-s,0,c];
  const center=[-.8,0,-18];
  const rim=section(corners(center,tilted));
  assert.equal(rim.length,4);
  const minX=-.8+18*s/c-5/c;
  near(Math.min(...rim.map(p=>p[0])),minX);
  near(measurePose(center,tilted,1).margin,6-(-.8+5*c+20*s));
  assert.equal(section(corners([0,0,30],identity)).length,0);
});

test("Fitting uses disjoint XY pairs and keeps every test coordinate and time unseen",()=>{
  assert.deepEqual(observations.files,manifest.inputs);
  assert.equal(observations.modelSha256,manifest.modelSha256);
  assert.equal(used.length,5076);
  assert.equal(windows.byteLength,used.length*2*25*6*4);
  assert.equal(training.length,5184);
  assert.deepEqual(fittingFixtures(),training.map(({id,split,clearanceMm,timeMs,dxMm,dyMm})=>
    ({id,split,clearanceMm,timeMs,dxMm,dyMm})));
  const test=evaluationFixtures();
  assert.equal(test.length,1734);
  assert.equal(new Set(test.map(keyOf)).size,test.length);
  assert.equal(new Set(training.map(r=>r.dxMm+"/"+r.dyMm)).size,training.length);
  assert.equal(used.filter(row=>row.split==="train").length,4511);
  const heldOut=new Set(test.map(row=>row.dxMm));
  for(const r of training){
    assert.ok(!heldOut.has(r.dxMm)&&!heldOut.has(r.dyMm));
    assert.ok(![15,25].includes(r.timeMs));
    assert.equal(r.windowIndex===null,r.triggerTime===null);
    if(r.windowIndex!==null){
      assert.equal(used[r.windowIndex],r);
      assert.equal(r.labelX,-r.dxMm);
      assert.equal(r.labelY,-r.dyMm);
    }
  }
});

test("All 13 browser fits agree with PyTorch on validation examples and masked channels stay hidden",()=>{
  let count=0;
  for(const mode of [...learned,"Ridge"]){
    assert.equal(models[mode].length,mode==="Ridge"?1:seeds.length);
    for(const [i,model] of models[mode].entries()){
      count++;
      const record=manifest.models[mode][i];
      assert.equal(record.seed,mode==="Ridge"?null:seeds[i]);
      for(const [k,index] of manifest.validationChecks.entries()){
        const row=used[index];
        assert.equal(row.split,"validation");
        const observation={samples:samples(index,motion(mode)==="probe"),clearanceMm:row.clearanceMm};
        const prediction=infer(model,observation);
        near(prediction[0],record.checks[k][0],1e-4);
        near(prediction[1],record.checks[k][1],1e-4);
        if(mode==="Snapshot"||mode==="Axial"){
          for(const [t,s] of observation.samples.entries())for(let j=0;j<6;j++){
            if(mode==="Snapshot"?t>0:j!==2)s[j]=1e4+t;
          }
          assert.deepEqual(infer(model,observation),prediction);
        }
      }
    }
  }
  assert.equal(count,13);
});

test("The fixture moves independently of the arm and the learned interface exposes only sensor history and clearance",async()=>{
  const app=await createProbe(bytes);
  try{
    const row=training[0];
    const trial=app.run(row,{mode:"probe",record:true,correct:input=>{
      assert.deepEqual(Object.keys(input).sort(),["clearanceMm","samples"]);
      assert.deepEqual(input.samples.map(w=>w.map(Math.fround)),samples(row.windowIndex,true));
      return [row.labelX,row.labelY];
    }});
    assert.equal(trial.trace.length,2001);
    assert.equal(trial.summary.triggerTime,row.triggerTime);
    assert.equal(trial.window.length,25);
    assert.deepEqual(trial.window,trial.trace.filter((s,i)=>{
      const step=i-Math.round(row.triggerTime/stepSeconds);
      return step>=0&&step<=120&&step%5===0;
    }).map(s=>s.wrench));
    near(trial.summary.peakN,Math.max(...trial.trace.map(s=>s.forceN)));
    near(trial.summary.impulseNs,trial.trace.reduce((sum,s)=>sum+s.forceN*stepSeconds,0));
    assert.equal(trial.summary.held,trial.trace.slice(1900).every(s=>s.seated));
    const center=app.run({dxMm:0,dyMm:0,clearanceMm:.25,timeMs:25},{mode:"hold",record:true,
      correct:()=>{throw new Error("Aligned trial should have no correction");}});
    assert.equal(center.summary.held,true);
    assert.equal(center.summary.triggerTime,null);
    assert.deepEqual(center.trace[0].q,trial.trace[0].q);
    assert.deepEqual(center.trace[850].q,trial.trace[850].q);
    near(trial.trace[0].tip[0]-center.trace[0].tip[0],row.dxMm);
    near(trial.trace[0].tip[1]-center.trace[0].tip[1],row.dyMm);
    near(trial.trace[0].tip[2],center.trace[0].tip[2]);
    const hold=app.run(row,{mode:"hold",observeOnly:true});
    assert.deepEqual(hold.window.map(w=>w.map(Math.fround)),samples(row.windowIndex,false));
    assert.deepEqual(trial.window[0],hold.window[0]);
    assert.notDeepEqual(trial.window.at(-1),hold.window.at(-1));
    assert.throws(()=>app.run({...row,timeMs:1}));
    assert.throws(()=>app.run(row,{mode:"probe",correct:()=>[6,0]}));
  }finally{app.dispose();}
});

const files=["scores.csv","dt-1000us.csv","dt-500us.csv","dt-250us.csv"];
const tables=files.map(name=>groupResults(parseResults(asset(name).toString())));
test("All 48,552 runs use the same fixture order, a shared trigger and unrounded geometry",()=>{
  const expected=evaluationFixtures();
  const counts=[[46,987,1032,203,673,192,1722],[46,322,193,181,293,77,1722],
    [46,131,159,165,145,132,1722],[46,121,165,168,126,120,1722]];
  for(const [i,groups] of tables.entries()){
    assert.equal(groups.length,1734);
    for(const [j,group] of groups.entries()){
      for(const name of policies){
        const r=group[name];
        assert.equal(keyOf(r),keyOf(expected[j]));
        assert.equal(r.triggerTime,group.Straight.triggerTime);
        assert.equal(r.seated,r.depthMm>=24&&r.marginMm!==null&&r.marginMm>=0);
        assert.equal(r.held,r.outcome==="Held");
        if(r.held)assert.ok(r.seated);
        if(r.triggerTime===null||name==="Straight")assert.equal(r.shiftX,null);
        else if(name==="Oracle"){
          near(r.shiftX,-r.dxMm);
          near(r.shiftY,-r.dyMm);
        }
      }
    }
    assert.deepEqual(policies.map(name=>summarize(groups.map(g=>g[name])).held),counts[i]);
    assert.equal(groups.filter(g=>g.Dwell.triggerTime!==null).length,1692);
    for(const gap of clearances){
      assert.equal(groups.filter(g=>g.Straight.clearanceMm===gap).length,578);
    }
  }
  assert.deepEqual(pairedCounts(tables[0],"Dwell","Sweep"),[612,449,90,583]);
  assert.deepEqual(policies.map(name=>tables[0].filter((g,i)=>tables.some(t=>t[i][name].held!==g[name].held)).length),
    [0,1061,950,248,629,271,0]);
  const reversals=tables[0].filter(group=>{
    const r=group.Dwell;
    if(r.timeMs!==15||r.held===group.Sweep.held)return false;
    const other=tables[0].find(g=>keyOf(g.Dwell)===keyOf({...r,timeMs:25}));
    return other.Dwell.held!==r.held&&other.Sweep.held!==group.Sweep.held;
  });
  assert.deepEqual(reversals.map(r=>keyOf(r.Dwell)),["0.5/15/1/2"]);
});

test("20,808 seed replays average to the ensemble command, including individual failures",()=>{
  const rows=parseResults(asset("seeds.csv").toString());
  assert.equal(rows.length,20808);
  const counts=Object.fromEntries(learned.map(name=>[name,[0,0,0]]));
  let i=0;
  for(const group of tables[0])for(const name of learned){
    const ensemble=group[name],members=rows.slice(i,i+3);
    i+=3;
    for(const [j,r] of members.entries()){
      assert.equal(keyOf(r),keyOf(ensemble));
      assert.equal(r.controller,name);
      assert.equal(r.seed,seeds[j]);
      if(r.held)counts[name][j]++;
    }
    for(const key of ["shiftX","shiftY"]){
      if(ensemble.triggerTime===null)assert.ok(members.every(r=>r[key]===null));
      else near(ensemble[key],members.reduce((sum,r)=>sum+r[key],0)/3,1e-10);
    }
  }
  assert.deepEqual(counts,{Snapshot:[979,825,984],Dwell:[1005,1045,988],Axial:[203,201,184],Sweep:[648,634,649]});
});

test("Browser trace mode verifies the reference, the tighter clearance and the integration study",async()=>{
  for(const [i,substeps] of [1,2,4,8].entries()){
    const probe=await createProbe(bytes,{substeps});
    try{
      const cases=i===0?["0.5/15/1/2","0.5/25/1/2","0.25/15/0.5/-3","1/25/-4/3.5"]:["0.5/15/1/2","0.5/25/1/2"];
      for(const key of cases){
        const group=tables[i].find(g=>keyOf(g.Dwell)===key);
        const policiesToCheck=i===0?policies:["Dwell","Sweep"];
        for(const controller of policiesToCheck){
          const run=evaluate(probe,group[controller],controller,models,true);
          verify(group[controller],run.summary);
          assert.equal(run.trace.length,2001);
          assert.equal(run.trace[2000].time,4);
          assert.equal(run.trace.slice(1900).every(s=>s.seated),run.summary.held);
          assert.ok(run.trace.every(s=>s.wrench.length===6&&s.wrench.every(Number.isFinite)));
        }
      }
    }finally{probe.dispose();}
  }
});

test("Native open-loop report identifies the same instrumented model and covers four fixtures",()=>{
  const report=JSON.parse(asset("native.json"));
  assert.equal(report.modelSha256,manifest.modelSha256);
  assert.equal(report.rows.length,28);
  assert.equal(new Set(report.rows.map(keyOf)).size,4);
  assert.equal(report.stepsPerReplay,2000);
  for(const [key,limit] of Object.entries(report.limits)){
    assert.equal(report.maxAbs[key],Math.max(...report.rows.map(r=>r[key])));
    assert.ok(report.maxAbs[key]<limit);
  }
});
