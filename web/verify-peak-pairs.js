// node web/verify-peak-pairs.js [optional-new-output-directory]
// Rerun the browser policies as well as the solver, then compare the results
// with the independent native phase table. This is slower than the unit tests.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {createRig} from "./public/lab/shapes/physics.js";
import {decode} from "./public/lab/shapes/policy.js";
import {parseTable} from "./public/lab/shapes/records.js";
import {pairedRecording,inspection,peakCSV} from "./public/lab/shapes/comparison.js";

const root=new URL("./public/lab/shapes/",import.meta.url);
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
function read(file,sha){
  const data=readFileSync(new URL(file,root));
  if(sha)assert.equal(digest(data),sha,file);
  return data;
}
const meta=JSON.parse(read("data/evaluation.json"));
const fits=JSON.parse(read("fits/fits.json",meta.fitsSha256));
const rows=parseTable(String(read("data/runs.csv",meta.files["runs.csv"].sha256)));
const phaseBytes=read("../../../../docs/fr3-recording/evidence/phases.csv");
const native=new Map();
for(const line of String(phaseBytes).trim().split(/\r?\n/).slice(1)){
  const [id,s,t,n,v]=line.split(",");
  const peak=+v>+n?{us:3998000+(+s),n:+v}:{us:t===""?null:+t,n:+n};
  assert.ok(!native.has(id+"@"+s));
  native.set(id+"@"+s,peak);
}
assert.equal(native.size,5184);
const inputs=new Map();
for(const r of rows.values()){
  if(r.block!=="primary"||r.freezeMs!==0)continue;
  if(!inputs.has(r.packet))inputs.set(r.packet,[]);
  if(r.signals==="joints")inputs.get(r.packet).push(r);
}
assert.equal(inputs.size,54);
const controllers=new Map();
const stats={engine:"MuJoCo 4.1.0 WASM",node:process.version,os:process.platform,arch:process.arch,
  modelSha256:meta.modelSha256,fitsSha256:meta.fitsSha256,runsSha256:meta.files["runs.csv"].sha256,
  nativePhasesSha256:digest(phaseBytes),pairs:0,recordings:0,poses:0,missing:0,
  absent:{peak:0,first:0,retry:0},maxWallErrorN:0,maxWristErrorN:0,maxNativePeakErrorN:0,changedNativePeakTimes:0,
  nativeReversals:[],browserReversals:[],differentOrder:0};
const rig=await createRig(Uint8Array.from(read("../../robots/assets/fr3-probe.mjb",meta.modelSha256)));
const reversal=values=>Math.min(...values)<0&&Math.max(...values)>0;
const csv=["idA,idB,heldA,heldB,minNativeDeltaN,maxNativeDeltaN,minBrowserDeltaN,maxBrowserDeltaN,nativeReversal,browserReversal"];
let example;
const trace=["timeUs,wallAN,wallBN,loggedAt0,loggedAt500"];
try{
  for(const batch of inputs.values()){
    assert.equal(batch.length,6);
    const packet=rig.prepare(batch[0],{dense:true,inspectable:true});
    for(const a of batch){
      const b=rows.get(a.id.replace(/-joints$/,"-both"));
      for(const k of ["packet","demo","freezeMs","seed","family","clearanceMm","xMm","yMm","block"])
        assert.equal(a[k],b[k],k);
      const pair=[a,b];
      const data=pair.map(row=>{
        if(!controllers.has(row.policy)){
          const bytes=read("fits/"+row.policy+".bin",fits.policies[row.policy].sha256);
          controllers.set(row.policy,decode(Uint8Array.from(bytes).buffer,row.signals));
        }
        const run=rig.finish(controllers.get(row.policy)(packet,row.freezeMs));
        assert.equal(run.summary.outcome,row.outcome,row.id);
        return run;
      });
      const report=pairedRecording(data.map(r=>r.fine),{every:2000});
      assert.equal(report.phases.length,8);
      const nativeDiff=[],browserDiff=[];
      for(const selected of report.phases){
        const saved=pair.map((row,i)=>{
          const key=row.id+"@"+selected.phase;
          const ref=native.get(key);
          assert.ok(ref,key);native.delete(key);stats.recordings++;
          if(selected.sides[i].peakUs!==ref.us)stats.changedNativePeakTimes++;
          stats.maxNativePeakErrorN=Math.max(stats.maxNativePeakErrorN,Math.abs(ref.n-selected.sides[i].peakN));
          return ref.n;
        });
        nativeDiff.push(saved[1]-saved[0]);browserDiff.push(selected.deltaN);
        if(Math.sign(nativeDiff.at(-1))!==Math.sign(selected.deltaN))stats.differentOrder++;
        for(const event of ["peak","first","retry"]){
          const plan=inspection({...report,selected},{event,sync:"each"});
          for(const [i,time] of plan.instants.entries()){
            if(time===null){stats.missing++;stats.absent[event]++;continue;}
            assert.equal(time%report.every,selected.phase);
            const {fine,checkpoint}=data[i],{sample}=rig.inspect(checkpoint,time);
            assert.ok(sample.us===time&&sample.active&&sample.point?.every(Number.isFinite));
            const value=selected.sides[i][event+"N"];
            stats.maxWallErrorN=Math.max(stats.maxWallErrorN,Math.abs(value-sample.load));
            stats.maxWristErrorN=Math.max(stats.maxWristErrorN,Math.abs(fine.wrist[time/fine.us]-sample.wrist));
            stats.poses++;
          }
        }
      }
      if(reversal(nativeDiff))stats.nativeReversals.push(a.id);
      if(reversal(browserDiff))stats.browserReversals.push(a.id);
      if(a.id==="primary-square-400--1600-0-17-straight-joints"){
        example=peakCSV(report,[a.id,b.id]);
        const center=report.phases.find(r=>r.phase===500).sides[1].peakUs;
        for(let t=center-8000;t<=center+8000;t+=report.us){
          trace.push([t,...data.map(r=>r.fine.wall[t/report.us]),+(t%2000===0),+(t%2000===500)].join(","));
        }
      }
      csv.push([a.id,b.id,+(a.outcome==="held"),+(b.outcome==="held"),Math.min(...nativeDiff),Math.max(...nativeDiff),
        Math.min(...browserDiff),Math.max(...browserDiff),+reversal(nativeDiff),+reversal(browserDiff)].join(","));
      stats.pairs++;
    }
    if(stats.pairs%54===0)console.error(stats.pairs,"/ 324 pairs");
  }
}finally{rig.dispose();}
console.log(JSON.stringify(stats,null,2));
assert.equal(native.size,0);assert.equal(stats.pairs,324);assert.equal(stats.recordings,5184);
assert.equal(stats.poses+stats.missing,15552);
assert.ok(stats.maxWallErrorN<1e-6&&stats.maxWristErrorN<1e-6);
assert.deepEqual(stats.nativeReversals,["primary-square-400--1600-0-17-straight-joints"]);
assert.deepEqual(stats.browserReversals,stats.nativeReversals);
assert.equal(stats.changedNativePeakTimes,0);assert.equal(stats.differentOrder,0);
assert.ok(stats.maxNativePeakErrorN<.02);
if(process.argv[2]){
  const folder=process.argv[2];
  mkdirSync(folder,{recursive:true});
  for(const [file,body] of [["pairs.csv",csv.join("\n")+"\n"],["example.csv",example],["window.csv",trace.join("\n")+"\n"],
    ["check.json",JSON.stringify(stats,null,2)+"\n"]])writeFileSync(join(folder,file),body,{flag:"wx"});
}
