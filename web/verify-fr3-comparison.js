// Verify a user-saved JSON and optional CSV locally. The recording cannot
// specify code, data paths, model bytes or a URL for the verifier to fetch.
import {createHash} from "node:crypto";
import {readFile,stat} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {readTrials,classify} from "./public/lab/feedback/data.js";
import {names} from "./public/lab/seeds/replication.js";
import {frictionLevels,tilts} from "./public/lab/stress/metrics.js";
import {align,settingsFrom,windowFor} from "./public/lab/timing.js";
import {compareSaved,filesFor,makeBundle,schema,tracesCsv} from "./public/lab/traces.js";
import {simulate} from "./public/lab/simulate.js";

const base=new URL("./public/lab/",import.meta.url);
const sha=data=>createHash("sha256").update(data).digest("hex");
const studies={
  insertion:["Direct","Search","Continuous"],
  policy:["Fixed","Affine","Flow"],stress:["Fixed","Affine","Flow"],seeds:names,
};
function checkedSettings(study,input){
  assert.ok(Object.hasOwn(studies,study)&&studies[study].includes(input?.controller),"Unsupported controller");
  const {controller,offset,timeMs,friction,tiltDeg,bias}=input;
  assert.ok(Number.isFinite(offset)&&Number.isFinite(timeMs),"Invalid trial settings");
  const selection={controller,offset,timeMs};
  if(study==="policy"){
    assert.ok([0,.75].includes(bias),"Unknown centroid bias");
    selection.bias=bias;
  }
  if(study==="stress"||study==="seeds"){
    assert.ok(frictionLevels.includes(friction)&&tilts.includes(tiltDeg),"Unknown tilt or friction");
    Object.assign(selection,{friction,tiltDeg});
  }
  return selection;
}
export async function replay(study,inputs,query){
  assert.equal(inputs.length,2,"Choose two runs");
  const selections=inputs.map(s=>checkedSettings(study,s));
  if(study!=="insertion")for(const k of Object.keys(selections[0])){
    if(k!=="controller")assert.equal(selections[0][k],selections[1][k],"Unmatched settings");
  }
  const files=new Map();
  async function read(path){
    const data=await readFile(new URL(path,base));
    files.set(path,{path,bytes:data.length,sha256:sha(data)});
    return data;
  }
  const report=JSON.parse(await read("study.json"));
  const bytes=await read("../robots/assets/fr3-socket.mjb");
  assert.equal(sha(bytes),report.modelSha256,"Model hash mismatch");
  const panels=[];
  for(const selection of selections){
    const {trial,weights}=filesFor(selection);
    const rows=trial==="study.json"?report.rows:readTrials(String(await read(trial)));
    const controller=selection.controller.startsWith("Flow ")?"Flow":selection.controller;
    const row=rows.find(r=>r.offset===selection.offset&&r.controller===controller&&
      r.timeMs===selection.timeMs&&r.friction===selection.friction&&r.tiltDeg===selection.tiltDeg);
    assert.ok(row,"Condition absent from the study");
    const network=study==="insertion"?undefined:JSON.parse(await read(weights??"feedback/weights.json"));
    const run=await simulate(bytes,selection,network);
    const state=row.state??classify(row);
    assert.equal(run.summary.seated,state==="Seated","Final state mismatch");
    for(const [k,v] of [["peakN",run.summary.peak],["depthMm",run.summary.depth*1000],["lateralMm",run.summary.lateral*1000]])
      assert.ok(Math.abs(v-row[k])<1e-5,"Recorded "+k+" mismatch");
    panels.push({selection,run,state,letter:panels.length?"B":"A"});
  }
  const time=settingsFrom(query);
  time.clock=align(panels.map(p=>p.run),time.event);
  assert.ok(time.clock,"Cannot align missing events");
  time.window=windowFor(time.clock,time.spanMs,time.center);
  assert.ok(time.frame>=time.window.lo&&time.frame<=time.window.hi,"Frame outside view");
  return makeBundle({panels,report,study,time,files,view:query.toString(),verified:true});
}
export async function verify(saved,csv){
  assert.equal(saved?.schema,schema,"Unsupported comparison format");
  const params=new URLSearchParams(saved.view);
  const comparison=await replay(saved.study,saved.runs.map(r=>r.settings),params);
  const result=compareSaved(saved,comparison);
  assert.equal(result,"match","Mismatch in "+result);
  assert.deepEqual(saved.timeline,comparison.timeline,"Event timing mismatch");
  // A CSV from the same export must agree byte for byte with the JSON.
  // A fresh execution in another JS engine may round at a different last bit.
  const expected=tracesCsv(saved);
  if(csv!==undefined)assert.equal(sha(csv),sha(expected),"CSV differs from the saved traces");
  const replayCsv=tracesCsv(comparison);
  return {study:saved.study,samples:comparison.runs.reduce((s,r)=>s+r.trace.length,0),frames:comparison.timeline.frames,
    states:comparison.runs.map(r=>r.state),csvSha256:sha(expected),csvChecked:csv!==undefined,
    replayByteIdentical:replayCsv===expected};
}
async function localFile(file){
  const info=await stat(file);
  assert.ok(info.isFile()&&info.size<=4*1024*1024,"Choose a comparison file of at most 4 MiB");
  return readFile(file);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [file,table]=process.argv.slice(2);
  if(!file)throw new Error("Usage: node web/verify-fr3-comparison.js comparison.json [traces.csv]");
  const result=await verify(JSON.parse(await localFile(file)),table?await localFile(table):undefined);
  console.log(JSON.stringify(result));
}
