// Verify local JSON recordings against the same public WebAssembly model.
// An observed difference from native labels is retained, not silently fixed.
import assert from "node:assert/strict";
import {gunzipSync} from "node:zlib";
import {pathToFileURL} from "node:url";
import {comparison,read} from "./verify-recording.js";
import {sha} from "./fr3-weights.js";
import {asset,studyData,json,report} from "./foothold-files.js";
import {run} from "./public/robots/foothold/simulate.js";
import {study,prepareStudy,request,parsed,record,clockCSV} from "./public/robots/foothold/clocks/study.js";

export const clockFile=(name,digest)=>asset("../clocks/data/"+name,digest);
export const info=JSON.parse(clockFile("summary.json"));
export const raw=gunzipSync(clockFile("windows.bin.gz",info.files["windows.bin.gz"]));
assert.equal(sha(raw),info.historySha256);
export const data=prepareStudy({...studyData,digest:key=>{
  assert.equal(key,"layout.json");return report.layoutSha256;
}},info,raw);
export const example=()=>json("../clocks/data/trace.json");
export async function reproduce(v){
  const plan=request(data,v);
  const g=data.terrains[data.positions[v.site].terrain],file=plan[0].file;
  const runs=await run(plan,{[file]:new Uint8Array(asset(file,g.files[file]))});
  return record(data,v,runs);
}
export function parameters(bundle){
  assert.ok(bundle?.study===study&&bundle?.version===1&&typeof bundle.query==="string"&&bundle.query.length<1000);
  return parsed(new URLSearchParams(bundle.query));
}
export function compareReplay(bundle,csv,expected){
  const v=parameters(bundle);
  const stats={maxAbs:0,numbers:0};
  comparison(bundle,expected,stats);
  const text=clockCSV(bundle);
  if(csv!==undefined)assert.equal(sha(text),sha(csv),"CSV differs from the recording");
  return {study,site:v.site,draw:v.d,modes:[v.a,v.b],...stats,
    frames:expected.entries.map(e=>e.trace.length),allFlagsMatched:expected.entries.map(e=>e.matched),
    csvChecked:csv!==undefined,csvSha256:sha(text),replayCsvByteIdentical:text===clockCSV(expected)};
}
export async function verify(bundle,csv){
  return compareReplay(bundle,csv,await reproduce(parameters(bundle)));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,csv]=process.argv.slice(2);
  if(!file)throw new Error("Usage: node web/verify-clocks.js g1-clocks.json [g1-clocks.csv]");
  console.log(JSON.stringify(await verify(JSON.parse(await read(file)),csv?await read(csv):undefined)));
}
