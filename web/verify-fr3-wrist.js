// Recompute both trajectories from the checked-out study. A personal result
// supplies only one two-axis command, never a program or a file path.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {comparison,read} from "./verify-recording.js";
import {sha} from "./fr3-weights.js";
import {asset,manifest,model,networks} from "./fr3-wrist-files.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {parseResults,verify as check,keyOf} from "./public/lab/probe/results.js";
import {wristTrial} from "./public/lab/wrist/policy.js";
import {grid,methods,signature,cases,signals,study,added,extended,delayFile,
  temporal,restored,restoreFile} from "./public/lab/wrist/protocol.js";
import {players,parse,query,opening,controls,replaced} from "./public/lab/wrist/view.js";
import {parseEntry,fixed} from "./public/lab/wrist/entry.js";
import {record,trace} from "./public/lab/wrist/exports.js";

const fields=["shiftX","shiftY","depthMm","marginMm","seated","held","peakN","impulseNs","errorMm",
  "triggerTime","peakTime","tipX","tipY"];
const hashes=Object.fromEntries(["report.json","models.json","torch.json","pooling.json","ridge.json","pooling.bin",
  ...Object.keys(cases).map(s=>s+".csv"),"ridge.csv","duration.json","duration-checks.json",...added.map(delayFile),
  "restore.json","restore-checks.json",...restored.map(restoreFile),
  ...Object.values(manifest.models).flat().map(item=>item.file)].map(path=>[path,sha(asset(path))]));
const info={meta:{engine:"MuJoCo WASM 4.1.0",modelSha256:manifest.modelSha256},hashes};
const example=parseEntry(asset("ridge.json"));
function reference({method,seed,scenario},fixture,restoredIndex=-1){
  const {start,length}=signals[scenario];
  const file=restoredIndex>=0?restoreFile(restoredIndex):method==="Ridge"?"ridge.csv":extended(scenario)?delayFile(length*10):scenario+".csv";
  const key=keyOf(fixture);
  const match=parseResults(String(asset(file))).filter(row=>row.controller===method&&row.seed===seed&&
    (method!=="Ridge"||(row.start===start&&row.length===length))&&keyOf(row)===key);
  assert.equal(match.length,1,"Missing reference");
  return Object.fromEntries(fields.map(k=>[k,match[0][k]]));
}
export async function reproduce(v,personal=null){
  const fixture=grid[v.index],runs=[],refs=[];
  const app=await createProbe(model,{substeps:8});
  try{
    for(const p of players(v)){
      const {method,seed,scenario}=p;
      const learned=methods.includes(method),mine=method==="Local";
      const act=learned?networks.get(signature(method,seed)):fixed(mine?personal:example[scenario][v.index]);
      const at=replaced(v,runs.length);
      const raw=wristTrial(app,fixture,scenario,act,true,at);
      raw.digest=learned?manifest.models[method].find(row=>row.seed===seed).sha256:null;
      const ref=mine?null:reference(p,fixture);
      if(ref&&at===-1)check(raw.summary,ref);
      if(scenario==="tail"&&at>=0&&temporal(method))check(raw.summary,reference(p,fixture,at));
      assert.equal(raw.trace.length,2001);
      assert.equal(raw.summary.held,raw.trace.slice(1900).every(s=>s.seated));
      runs.push(raw);refs.push(ref);
    }
  }finally{app.dispose();}
  const matched=v.b!=="Local"&&(v.restore===-1||v.s==="tail"&&temporal(v.a)&&temporal(v.b));
  return JSON.parse(JSON.stringify(record(v,info,runs,refs,matched)));
}
export async function verify(saved,table){
  assert.ok(saved?.study===study&&saved.version===1&&saved.entries?.length===2,"Unsupported wrist recording");
  let v,cmd=null;
  if(saved.query===null){
    const [a,b]=saved.entries;
    assert.ok(b.player.controller==="Local"&&controls.includes(a.player.controller)&&
      Object.hasOwn(cases,saved.scenario),"Unexpected local comparison");
    const q=new URLSearchParams({i:saved.gridIndex,s:saved.scenario,a:a.player.controller,
      seed:a.player.seed??opening.seed,frame:saved.selectedFrame});
    v={...parse(q),b:"Local"};
    cmd=[b.summary.shiftX,b.summary.shiftY];
    fixed(cmd);
  }else{
    assert.ok(typeof saved.query==="string"&&saved.query.length<1500,"Unsupported query");
    v=parse(new URLSearchParams(saved.query));
    assert.equal(query(v).toString(),saved.query,"Noncanonical query");
  }
  const expected=await reproduce(v,cmd),stats={maxAbs:0,numbers:0};
  comparison(saved,expected,stats);
  const csv=trace(saved);
  if(table!==undefined)assert.equal(sha(table),sha(csv),"CSV differs from recording");
  return {study,gridIndex:v.index,scenario:v.s,samples:4002,restored:v.restore,local:v.b==="Local",...stats,
    held:expected.entries.map(r=>r.summary.held),csvChecked:table!==undefined,
    csvSha256:sha(csv),replayCsvByteIdentical:csv===trace(expected)};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,table]=process.argv.slice(2);
  if(!file)throw new Error("Usage: node web/verify-fr3-wrist.js fr3-wrist.json [fr3-wrist.csv]");
  console.log(JSON.stringify(await verify(JSON.parse(await read(file)),table?await read(table):undefined)));
}
