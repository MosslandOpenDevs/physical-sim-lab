// Validate a saved pair using the checked-out study. The file cannot select
// executable code or supply network paths, solver inputs or model weights.
import assert from "node:assert/strict";
import {readFile,stat} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {asset,models,manifest,model} from "./fr3-step-files.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {parseResults,verify as compareReference} from "./public/lab/probe/results.js";
import {run} from "./public/lab/step/policy.js";
import {study,caseKey,modelKey,passes,scenarios,weightsFor} from "./public/lab/step/protocol.js";
import {players,parse,query,fix} from "./public/lab/step/selection.js";
import {traceCSV,record} from "./public/lab/step/exports.js";
import {sha} from "./fr3-weights.js";

function comparison(actual,expected,stats,key="bundle"){
  if(typeof expected==="number"){
    if(!Number.isFinite(actual))throw new Error("Invalid measurement in "+key);
    const delta=Math.abs(expected-actual);
    if(delta>1e-5)throw new Error("Measurement mismatch in "+key+" by "+delta);
    stats.maxAbs=Math.max(stats.maxAbs,delta);
    stats.numbers++;
  }else if(Array.isArray(expected)){
    assert.ok(Array.isArray(actual)&&actual.length===expected.length,"Wrong length in "+key);
    for(let j=0;j<expected.length;j++)comparison(actual[j],expected[j],stats,key+"["+j+"]");
  }else if(expected&&typeof expected==="object"){
    assert.ok(actual&&typeof actual==="object"&&!Array.isArray(actual),"Missing "+key);
    assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),"Fields in "+key);
    for(const field of Object.keys(expected))comparison(actual[field],expected[field],stats,key+"."+field);
  }else if(actual!==expected)throw new Error("Value mismatch in "+key);
}

const measures=["shiftX","shiftY","depthMm","marginMm","seated","held","peakN","impulseNs","errorMm"];
const browser=[...measures,"triggerTime","peakTime","tipX","tipY"];
function reference(player,fixture){
  const {scenario,controller}=player;
  const file=scenarios[scenario==="frozen"&&!passes(controller)?"clean":scenario].file;
  const lookup=(path,keys)=>{
    const match=caseKey({...fixture,...player});
    const row=parseResults(String(asset(path))).find(r=>caseKey(r)===match);
    assert.ok(row,"Missing reference condition");
    return Object.fromEntries(keys.map(k=>[k,row[k]]));
  };
  return {browser:lookup(file,browser),native:lookup("native/"+file,measures)};
}
export function localStudy(){
  const files=["report.json","models.json","evaluation.json","native/checks.json","native/cross.json","hold.json","hold.bin",
    ...Object.values(scenarios).flatMap(x=>[x.file,"native/"+x.file]),"grid.csv","evaluation.bin",
    ...Object.values(manifest.models).flat().map(r=>r.file)];
  return {meta:{modelSha256:manifest.modelSha256,engine:JSON.parse(asset("evaluation.json")).engine},
    hashes:Object.fromEntries(files.map(path=>[path,sha(asset(path))]))};
}
export async function reproduce(v){
  const inputs=localStudy(),trials=[],references=[],fixture=fix(v);
  for(const player of players(v)){
    const {controller,seed,scenario}=player,spec=scenarios[scenario];
    const app=await createProbe(model,{substeps:2000/spec.us});
    try{
      const r=run(app,fixture,controller,models.get(modelKey(controller,seed)),{record:true,frozen:spec.frozen});
      const {shiftX,shiftY}=r.summary;
      r.summary.errorMm=Math.hypot(shiftX+fixture.dxMm,shiftY+fixture.dyMm);
      const original=reference(player,fixture);
      compareReference(r.summary,original.browser);
      assert.equal(r.trace.length,2001);
      assert.equal(r.summary.held,r.trace.slice(1900).every(s=>s.seated));
      r.networkSha256=manifest.models[weightsFor(controller)]?.find(x=>x.seed===seed)?.sha256??null;
      trials.push(r);references.push(original);
    }finally{app.dispose();}
  }
  // Match the plain JSON representation of typed arrays and signed zero.
  return JSON.parse(JSON.stringify(record(v,inputs,trials,references,true)));
}
export async function verify(saved,table){
  assert.ok(saved?.study===study&&saved.version===1&&typeof saved.query==="string"&&saved.query.length<1500,"Unsupported FR3 recording");
  const v=parse(new URLSearchParams(saved.query));
  assert.equal(saved.query,query(v).toString(),"Invalid query");
  const expected=await reproduce(v);
  const {url,...values}=saved;
  if(url!==undefined){
    const link=new URL(url);
    for(const [key,val] of query(v))assert.equal(link.searchParams.get(key),val,"Shared view mismatch");
  }
  const stats={maxAbs:0,numbers:0};
  comparison(values,expected,stats);
  const csv=traceCSV(saved.fixture,saved.entries);
  if(table!==undefined)assert.equal(sha(table),sha(csv),"CSV differs from recording");
  return {study,gridIndex:v.index,samples:4002,...stats,held:expected.entries.map(r=>r.summary.held),
    csvChecked:table!==undefined,csvSha256:sha(csv),replayCsvByteIdentical:csv===traceCSV(expected.fixture,expected.entries)};
}
async function read(path){
  const info=await stat(path);
  assert.ok(info.isFile()&&info.size<=16*1024*1024,"Choose a regular file up to 16 MiB");
  return readFile(path);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,table]=process.argv.slice(2);
  if(!file)throw new Error("Usage: node web/verify-fr3-step.js fr3-step.json [fr3-step.csv]");
  console.log(JSON.stringify(await verify(JSON.parse(await read(file)),table?await read(table):undefined)));
}
