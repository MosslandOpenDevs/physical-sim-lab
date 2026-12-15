// Check the shared conditions in the catalog against the same tables a
// reader downloads. A matching condition by itself says nothing about a fit.
import assert from "node:assert/strict";
import {openIndex,loadTable} from "./verify-rows.js";
import {matchFixtures,matchKeys} from "./public/lab/data/split.js";

const index=openIndex(process.argv[2]||"_site");
const study=k=>index.studies.get(k);
const meta=k=>study(k).metadata;
const records=(k,file)=>loadTable(index,study(k),file).records;
const claims=new Map(Array.from(index.studies,([k,v])=>[k,[...v.metadata.overlap]]));
function check(k,peer,n,unit){
  const list=claims.get(k);
  const i=list.findIndex(x=>x.with===peer&&x.unit===unit);
  assert.ok(i>=0,k+" · "+unit);
  assert.equal(list.splice(i,1)[0].count,n);
  console.log(k,peer,n,unit);
}
function raw(k,path){
  const file=meta(k).artifacts.find(f=>f.path===path);
  return index.raw(study(k).c.base+path,file.sha256);
}
function keyed(rows,fields){
  const result=new Map();
  for(const r of rows){
    const key=fields.split(" ").map(k=>r[k]).join("|");
    assert.ok(!result.has(key),"Non-unique key "+key);
    result.set(key,r);
  }
  return result;
}
function same(a,b,key){
  const x=keyed(a,key),y=keyed(b,key);
  assert.equal(x.size,y.size);
  for(const k of x.keys())assert.ok(y.has(k),"No match for "+k);
  return x.size;
}
check("insertion","insertion",same(records("insertion","feedback/test.csv"),records("insertion","feedback/bias.csv"),
  "timeMs offset controller"),"paired controller trials");

const left=records("probe","fixtures.csv"),right=records("transfer","fixtures.csv");
const summary=Object.keys(matchKeys).map(key=>{
  const comparison=matchFixtures(left,right,key);
  const {fields,pairs,different,cross,windows,train,validation}=comparison;
  assert.ok(pairs.every(({a,b})=>a.id===b.id));
  if(key==="xy"){
    assert.equal(cross[0].a.row,4609);assert.equal(cross[0].b.row,4592);
    assert.ok(cross.every(pair=>!pair.exact));
  }
  return {fields,pairs:pairs.length,differentConditions:different.length,differentSplits:cross.length,
    withBothWindows:windows,trainingPairs:train,validationPairs:validation};
});
for(const id of ["probe","transfer"])assert.deepEqual(meta(id).fixtureMatching.results,summary);
check("probe","transfer",summary[2].pairs,"matching fitting or validation fixtures");
check("transfer","probe",summary[0].pairs,"shared XY offsets");

const key="clearanceMm timeMs dxMm dyMm";
let reused=0;
for(const [file,step] of [["full","clean"],["tail","frozen"]]){
  const a=records("wrist",file+".csv").filter(r=>r.controller==="Dense");
  const b=records("step",step+".csv").filter(r=>r.controller==="Regressor");
  reused+=same(a,b,key+" seed shiftX shiftY held depthMm marginMm peakN");
  const grid=records("step","grid.csv");
  const common=same(a.filter(r=>r.seed==="1731"),grid,key);
  if(file==="full")check("step","wrist",common,"shared evaluation fixtures");
}
check("wrist","step",reused,"earlier dense-model trials");
let disagreements=0,paired=0;
for(const name of ["clean","frozen","coarse"]){
  const fields=key+" controller seed";
  const a=keyed(records("step",name+".csv"),fields),b=keyed(records("step","native/"+name+".csv"),fields);
  assert.equal(a.size,b.size);
  for(const [k,r] of a){
    assert.ok(b.has(k));
    disagreements+=r.held!==b.get(k).held;
    paired++;
  }
}
assert.equal(disagreements,7);
check("step","step",paired,"matched controller trials");
const pushes=records("balance","sweep.csv");
for(const tick of [2000,1000,500,250]){
  const native=records("balance","native/dt-"+tick+"us.csv");
  assert.equal(native.filter(r=>+r.impulseNs===0).length,1);
  same(pushes,native.filter(r=>+r.impulseNs>0),"durationMs phaseMs directionDeg impulseNs");
}
check("balance","balance",pushes.length,"paired push conditions");

const rigs=JSON.parse(raw("foothold","rigs.json"));
const ankle=rigs.modes.indexOf("AnkleUpright");
let drops=0;
for(const step of rigs.dtUs){
  const timing=raw("clocks","physics-"+step+"-feedback-"+step+".bin");
  let offset=0;
  for(const terrain of rigs.terrains){
    const size=terrain.sites*rigs.draws.length*rigs.fields.length*4;
    const native=raw("foothold","records/"+terrain.name+"-"+step+".bin");
    assert.ok(timing.subarray(offset,offset+size).equals(native.subarray(size*ankle,size*(ankle+1))));
    offset+=size;drops+=terrain.sites*rigs.draws.length;
  }
  assert.equal(offset,timing.length);
}
for(const [a,b] of [["clocks","foothold"],["foothold","clocks"]])check(a,b,drops,"drops");

const reruns=records("landing","margins/native.csv").filter(r=>r.mode==="reference");
let poses=0;
for(const [id,table] of [["A","reference"],["B","damped"],["C","example"]]){
  const a=records("landing","data/"+table+".csv").map(r=>({...r,heightCm:r.baseCm}));
  poses+=same(a,reruns.filter(r=>r.id===id),"heightCm rollDeg stableMs failure");
}
check("landing","landing",poses,"matched launch and controller pairs");
const commands=records("shapes","data/runs.csv"),refs=records("shapes","data/references.csv");
const measurements=records("shapes","data/sampling.csv");
check("shapes","shapes",same([...commands,...refs],measurements,"id packet integrationUs"),"additional measurements");
const noWrist=commands.filter(r=>r.signals==="joints");
const unique=r=>r.freezeMs==="0";
check("shapes","shapes",same(noWrist.filter(unique),noWrist.filter(r=>!unique(r)),
  "packet seed demo shiftXmm shiftYmm peakContactN contactImpulseNs depthMm outcome"),"masked pairs");
for(const [id,remain] of claims)assert.equal(remain.length,0,"Unchecked overlap for "+id);
