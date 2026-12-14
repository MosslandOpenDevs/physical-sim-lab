import assert from "node:assert/strict";
import test from "node:test";
import {asset,checkPredictions,manifest,models} from "./fr3-step-files.js";
import {sha} from "./fr3-weights.js";
import {caseKey,modelKey,passes,scenarios,study,seeds,learned,weightsFor,group} from "./public/lab/step/protocol.js";
import {sensitivity,thresholds,heldAt} from "./public/lab/step/sensitivity.js";
import {fixtureAt,checkAnalysis,indexOf,paired,variants,buildStudy,idOf} from "./public/lab/step/analysis.js";
import {cases,query,parse,preset,nearestSplit,start,updateFixture} from "./public/lab/step/selection.js";
import {prepare,predict,decode} from "./public/lab/step/policy.js";
import {traceCSV} from "./public/lab/step/exports.js";
import {parseResults} from "./public/lab/probe/results.js";
import {verify,reproduce,localStudy} from "./verify-fr3-step.js";
import {benchmark} from "./public/lab/step/benchmark.js";

const report=JSON.parse(asset("report.json"));
const info=JSON.parse(asset("evaluation.json"));
const packet=asset("evaluation.bin",info.files["evaluation.bin"]);
const inputs=(index,coarse=false)=>({
  clearanceMm:fixtureAt[index].clearanceMm,
  samples:Array.from({length:25},(_,j)=>Array.from({length:6},(_,k)=>
    packet.readFloatLE(4*(150*(index+(coarse?1024:0))+6*j+k)))),
});

test("FR3 agenda has disjoint test coordinates and exactly 1,024 round-trip settings",()=>{
  assert.equal(fixtureAt.length,1024);
  const fitting=String(asset("../../transfer/data/fixtures.csv")).trim().split("\n");
  const fields=fitting.shift().split(",");
  const train=new Set(fitting.map(line=>{
    const row=line.split(",");
    return Number(row[fields.indexOf("dxMm")])+"/"+Number(row[fields.indexOf("dyMm")]);
  }));
  assert.equal(train.size,5184);
  assert.equal(info.sharedXYWithFitting,0);
  for(const [index,f] of fixtureAt.entries()){
    assert.equal(indexOf(f),index);
    assert.ok(!train.has(f.dxMm+"/"+f.dyMm));
    const v={...start,index,camera:[39,41,99],at:28,cross:6};
    assert.deepEqual(parse(query(v)),v);
  }
  assert.equal(updateFixture(start,"x",fixtureAt[141].dxMm),141);
  assert.deepEqual(parse(new URLSearchParams("a=toString&rb=file&sb=999&x=9&frame=2001&camera=0,0,0&cross=7")),start);
  assert.equal(parse(new URLSearchParams("zoom=1&frame=0")).frame,924);
  for(const key of Object.keys(cases)){
    const v=preset(key);
    const {a,b,ra,rb,index,sa,sb}=v;
    const code=(c,r,s)=>report.layers[r][idOf({controller:c,seed:s})].codes[index]==="H";
    assert.notEqual(code(a,ra,sa),code(b,rb,sb),key);
    assert.notEqual(nearestSplit(v,report.layers),null);
  }
  assert.equal(nearestSplit({...start,a:start.b},report.layers),null);
});

test("FR3 freeze changes just five samples in the controller copy",()=>{
  const observation=inputs(592);
  const original=structuredClone(observation);
  const clean=prepare(observation),frozen=prepare(observation,true);
  assert.equal(clean.length,151);
  assert.deepEqual(original,observation);
  assert.deepEqual(frozen.slice(0,120),clean.slice(0,120));
  assert.notDeepEqual(frozen,clean);
  for(let i=20;i<25;i++)assert.deepEqual(frozen.slice(6*i,6*i+6),clean.slice(114,120));
  assert.equal(frozen[150],clean[150]);
  observation.samples.forEach(a=>a.push(1000,Infinity));
  assert.deepEqual(prepare(observation),clean);
  assert.throws(()=>prepare({samples:[]}));
  observation.samples[0][0]=Infinity;
  assert.throws(()=>prepare(observation));
});

test("FR3 networks match training checks, satisfy call counts and share flow weights",()=>{
  const checked=checkPredictions();
  assert.equal(checked.n,120);assert.ok(checked.maxAbsMm<.00001);
  assert.equal(models.size,12);
  assert.equal(weightsFor("Flow1"),weightsFor("Flow16"));
  assert.throws(()=>decode("Flow",new ArrayBuffer(10),manifest));
  for(const c of learned)for(const s of seeds){
    const model=models.get(modelKey(c,s)),path=[];
    const cmd=predict(model,c,prepare(inputs(141)),path);
    assert.equal(path.length,passes(c)+1);
    assert.deepEqual(path[0],[0,0]);
    assert.ok(cmd.every((v,j)=>Math.abs(v)<=5&&Math.abs(v-Math.max(-5,Math.min(5,path.at(-1)[j])))<1e-12));
  }
  for(const c of ["Mean","Aligned"])for(const entry of manifest.models[c]){
    const {rms,scaleRms,samples}=entry.derivativeCheck;
    assert.equal(samples,64);assert.ok(rms/scaleRms<.002);
  }
});

test("FR3 paired summaries are recovered from all 50,176 rows and match native trial identities",()=>{
  const groups={},audit=JSON.parse(asset("native/checks.json"));
  let changed=0,total=0,mismatches=0;
  for(const [name,spec] of Object.entries(scenarios)){
    const check=audit.runs[name];
    const rows=parseResults(String(asset(spec.file,report.files[spec.file])));
    const native=parseResults(String(asset("native/"+spec.file,check.sha256)));
    assert.equal(rows.length,native.length);
    assert.equal(check.sameWindowActions,15360);
    assert.ok(check.sameWindowMaxAbsMm<.00001);
    groups[name]=group(name,rows,spec.frozen?[...groups.clean.values()]:[]);
    total+=rows.length;
    let count=0;
    for(const [j,r] of rows.entries()){
      const other=native[j];
      assert.equal(caseKey(r),caseKey(other));
      if(r.held!==other.held)count++;
      if(r.seated!==other.seated)mismatches++;
    }
    assert.equal(count,check.changedHeld);changed+=count;
  }
  assert.equal(total,50176);assert.equal(changed,7);assert.equal(mismatches,92);
  assert.deepEqual(checkAnalysis(buildStudy(groups)),report.layers);
  const set=report.layers.clean;
  assert.deepEqual(paired(set["Flow1-1731"].codes,set["Flow16-1731"].codes),[447,30,144,403]);
  assert.equal(variants.length,17);
  assert.deepEqual(seeds.map(s=>set["Regressor-"+s].held),[638,553,589]);
  assert.equal(set.Repeat.held,20);assert.equal(set.Oracle.held,1024);
  assert.equal(localStudy().hashes["models.json"],report.modelsSha256);
});

test("FR3 command exchange checks all 101 final samples for all seven hold disagreements",()=>{
  const data=JSON.parse(asset("native/cross.json"));
  assert.equal(data.study,study);assert.equal(data.rows.length,7);
  assert.equal(sha(asset("native/checks.json")),data.nativeChecksSha256);
  for(const r of data.rows){
    const entries=[r.wasmReplay.wasm,r.wasmReplay.native,r.nativeReplay.wasm,r.nativeReplay.native];
    for(const s of entries){
      assert.equal(s.seated.length,101);
      for(let j=0;j<101;j++)assert.equal(s.seated[j]==="1",s.depthMm[j]>=24&&s.gapMm[j]!==null&&s.gapMm[j]>=0);
    }
    assert.equal(r.first,[...entries[0].seated].findIndex((a,i)=>a!==entries[3].seated[i]));
    assert.equal(r.codes,entries.map(s=>s.seated.includes("0")?"0":"1").join(""));
    assert.ok(["0101","1010"].includes(r.codes));
  }
});

test("FR3 threshold rescoring reproduces every browser hold and aggregate native comparison",()=>{
  const study=localStudy(),cfg=JSON.parse(asset("hold.json"));
  const raw=asset("hold.bin"),bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  const score=sensitivity(cfg,bytes,study.hashes);
  assert.equal(heldAt(24,0,0),true);assert.equal(heldAt(24,null,-1),false);
  assert.equal(heldAt(23.999,2,-1),false);assert.equal(heldAt(24,-.001,-1),true);
  assert.throws(()=>sensitivity(cfg,bytes.slice(8),study.hashes));
  for(const [scenario,spec] of Object.entries(scenarios)){
    const total=thresholds.map(um=>({um,wasm:0,native:0,wasmOnly:0,nativeOnly:0}));
    for(const variant of variants){
      const result=score({...variant,scenario});
      const codes=report.layers[scenario][idOf(variant)].codes;
      for(const [j,[s]] of result.rows.entries())assert.equal(heldAt(s.depth,s.gap,0),codes[j]==="H");
      if(spec.frozen&&!passes(variant.controller))continue;
      for(const [i,r] of result.counts.entries()){
        const t=total[i];t.wasm+=r.wasm;t.native+=r.native;t.wasmOnly+=r.onlyWasm;t.nativeOnly+=r.onlyNative;
        if(i)assert.ok(result.counts[i-1].wasm>=r.wasm);
      }
    }
    assert.deepEqual(total,cfg.scenarios[scenario].counts);
  }
});

test("FR3 browser bundle and CSV round-trip, including frozen inputs and a reference",async()=>{
  const pair=await reproduce({...preset("frozen"),a:"Repeat"});
  const csv=traceCSV(pair.fixture,pair.entries);
  assert.equal(csv.trim().split("\n").length,4003);
  assert.equal(pair.entries[0].received,null);
  assert.deepEqual(pair.entries[1].received.slice(120,126),pair.entries[1].received.slice(114,120));
  assert.equal((await verify(pair,csv)).maxAbs,0);
  const invalid=structuredClone(pair);
  invalid.entries[0].trace[1900].seated=!invalid.entries[0].trace[1900].seated;
  await assert.rejects(()=>verify(invalid),/seated/);
  await assert.rejects(()=>verify(pair,csv+"x"),/CSV/);
  pair.query+="&a=bad";
  await assert.rejects(()=>verify(pair),/query/);
});

test("FR3 timing separates setup and records a block average for each method",async()=>{
  const files=Object.fromEntries(Object.entries(manifest.models).map(([key,group])=>{
    const raw=asset(group[0].file);
    return [key,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)];
  }));
  const r=await benchmark(files,manifest,[prepare(inputs(0)),prepare(inputs(64))],()=>{},{rounds:5,calls:2,warmup:1});
  assert.equal(Object.keys(r.setup).length,4);
  assert.equal(Object.keys(r.first).length,5);
  for(const mode of learned){
    assert.equal(r.results[mode].samples.length,5);assert.ok(r.results[mode].p95>=r.results[mode].median);
  }
});
