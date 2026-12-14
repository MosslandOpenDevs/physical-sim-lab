// Read only the enrolled G1 assets. No paths or physics commands come from the file.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {comparison,read} from "./verify-recording.js";
import {sha} from "./fr3-weights.js";
import {asset,studyData,saved,sampling,buffer,json} from "./foothold-files.js";
import {request,run} from "./public/robots/foothold/simulate.js";
import {record,traceCSV} from "./public/robots/foothold/record.js";
import {parsed,focus} from "./public/robots/foothold/state.js";
import {scanPair,rowIndex,checkScores,applyModel} from "./public/robots/foothold/registration.js";
import {study,nSites} from "./public/robots/foothold/protocol.js";

const data={...studyData,digest:file=>sha(asset(file))};
export async function reproduce(v){
  const spec=request(data,v);
  const rigs=Object.fromEntries(spec.map(s=>[s.file,new Uint8Array(asset(s.file,
    data.terrains[data.positions[s.site].terrain].files[s.file]))]));
  const results=await run(spec,rigs);
  spec.forEach((s,i)=>{
    const row=saved(s,v.d);
    assert.equal(row.flags,s.expected);
    assert.equal(row.flags,results[i].summary.flags,"Different native verdict");
  });
  return JSON.parse(JSON.stringify(record(data,v,results)));
}
export function verifyScans(bundle){
  const q=new URLSearchParams();
  for(const name of ["a","b","pitch","seed","dx","dy"]){
    assert.ok(Number.isInteger(bundle[name]),"Invalid scan parameters");
    q.set(name,bundle[name]);
  }
  const v=parsed(q,data),name="Pitch"+v.pitch+"-"+v.seed;
  const meta=sampling.weights[name],table=json("registration.json");
  checkScores(table,data.digest("report.json"));
  const apply=applyModel(name,sampling,buffer(asset(meta.file,meta.sha256)));
  const expected=scanPair(data,v,focus(data,v),table,sampling,apply);
  const stats={numbers:0,maxAbs:0};
  comparison(bundle,expected,stats);
  const j=rowIndex(v.pitch,v.seed,v.dx,v.dy),cpu=asset("registration.bin",table.dataSha256);
  const errors=expected.samples.map(s=>Math.abs(s.shifted.estimate-cpu.readFloatLE(4*(j*nSites+s.site))));
  assert.ok(errors.every(d=>d<1e-5),"Unexpected difference from trained network");
  return {study,network:name,sites:[v.a,v.b],shift:[v.dx,v.dy],maxAbsVsTorch:Math.max(...errors),...stats};
}
export function parameters(bundle){
  assert.ok(bundle?.study===study&&bundle.version===1&&typeof bundle.query==="string"&&bundle.query.length<1000,
    "Unsupported drop recording");
  return parsed(new URLSearchParams(bundle.query),data);
}
export function compareReplay(bundle,csv,expected){
  const v=parameters(bundle),stats={maxAbs:0,numbers:0};
  comparison(bundle,expected,stats);
  for(const item of expected.entries){
    assert.equal(item.verified,true);
    assert.equal(item.nativeFlags,item.summary.flags);
  }
  const lines=traceCSV(bundle);
  if(csv!==undefined)assert.equal(sha(lines),sha(csv),"CSV differs from recording");
  return {study,sites:bundle.entries.map(e=>e.position.index),draw:v.d,...stats,
    frames:bundle.entries.map(e=>e.trace.length),nativeFlags:bundle.entries.map(e=>e.nativeFlags),
    csvChecked:csv!==undefined,csvSha256:sha(lines),replayCsvByteIdentical:lines===traceCSV(expected)};
}
export async function verify(bundle,csv){
  if(bundle?.type==="sensor-offset"){
    assert.equal(csv,undefined,"Pass the scan JSON alone");
    return verifyScans(bundle);
  }
  return compareReplay(bundle,csv,await reproduce(parameters(bundle)));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,csv]=process.argv.slice(2);
  if(!file)throw new Error("Usage: node web/verify-foothold.js g1-foothold.json [g1-foothold.csv]");
  console.log(JSON.stringify(await verify(JSON.parse(await read(file)),csv?await read(csv):undefined)));
}
