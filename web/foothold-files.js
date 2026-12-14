// Node-only readers for exact replay and independent prediction checks.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {build,study,nSites} from "./public/robots/foothold/protocol.js";

export const folder=new URL("./public/robots/foothold/data/",import.meta.url);
export const buffer=raw=>raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
export function asset(name,expected){
  const raw=readFileSync(new URL(name,folder));
  if(expected)assert.equal(sha(raw),expected,name+" hash");
  return raw;
}
export const json=(path,hash)=>JSON.parse(asset(path,hash));
export const report=json("report.json");
assert.equal(report.study,study);
const layout=json("layout.json",report.layoutSha256);
const spec=json("rigs.json",layout.rigsSha256);
const data=build(spec,layout,buffer(asset("initial.bin",layout["initial.bin"].sha256)),
  asset("flags.bin",layout["flags.bin"].sha256));
const pred=asset("predictions.bin",report.predictionsSha256);
assert.deepEqual(report.shape,[18,nSites]);
assert.equal(pred.byteLength,report.shape[0]*nSites*4);
export const predictions=Object.fromEntries(report.methods.map((name,i)=>[
  name,Array.from({length:nSites},(_,j)=>pred.readFloatLE((nSites*i+j)*4)),
]));
export const studyData={...data,report,predictions};
export const models=json("models.json",report.modelsSha256);
export const sampling=json("sampling.json",report.samplingSha256);
export function saved({site,us,k},draw){
  const pt=data.positions[site],g=data.terrains[pt.terrain];
  const path="records/"+g.name+"-"+us+".bin";
  const rows=asset(path,g.files[path]),offset=((k*g.sites+(site-g.start))*spec.draws.length+draw)*spec.fields.length;
  return Object.fromEntries(spec.fields.map((field,i)=>[field,rows.readFloatLE((offset+i)*4)]));
}
