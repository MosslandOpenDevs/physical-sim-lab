import {study,passes,weightsFor,scenarios} from "./protocol.js";
import {idOf,checkAnalysis} from "./analysis.js";
import {players} from "./selection.js";

const local=new Map();
export async function read(path,expected){
  const response=await fetch(new URL(path,import.meta.url));
  if(!response.ok)throw new Error("Asset unavailable");
  const bytes=await response.arrayBuffer();
  if(expected&&globalThis.crypto?.subtle){
    const digest=await crypto.subtle.digest("SHA-256",bytes);
    const hex=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
    if(hex!==expected)throw new Error("File digest mismatch");
  }
  return bytes;
}
const json=bytes=>JSON.parse(new TextDecoder().decode(bytes));
export async function archive(){
  const meta=json(await read("data/manifest.json"));
  if(meta.study!==study||meta.fixtures!==1024||meta.runs!==50176||meta.nativeRuns!==50176||
    meta.slices.size*meta.slices.sha256.length!==1024)throw new Error("Unexpected archive");
  const hashes=Object.fromEntries(meta.files.map(r=>[r.path,r.sha256]));
  const get=name=>read("data/"+name,hashes[name]).then(json);
  const [report,models,native,cross]=await Promise.all([get("report.json"),get("models.json"),get("native/checks.json"),get("native/cross.json")]);
  if([report,models,native,cross].some(r=>r.study!==study||r.modelSha256!==meta.modelSha256)||
    cross.nativeChecksSha256!==hashes["native/checks.json"]||cross.rows.length!==7||
    report.modelsSha256!==hashes["models.json"]||report.totals.entries!==50176)
    throw new Error("Unmatched study");
  checkAnalysis(report.layers);
  return {meta,report,models,native,cross:cross.rows,hashes};
}
export function weight(models,player){
  const mode=weightsFor(player.controller);
  const item=models.models[mode]?.find(r=>r.seed===player.seed);
  if(!item||item.file!==mode.toLowerCase()+"-"+player.seed+".bin")throw new Error("Missing network");
  return item;
}
function unpack(columns,values){
  if(values.length!==columns.length)throw new Error("Bad record");
  return Object.fromEntries(columns.map((key,i)=>[key,values[i]]));
}
export async function records(v,meta){
  const info=meta.slices,n=Math.floor(v.index/info.size);
  if(!local.has(n)){
    const bytes=await read("slices/"+n+".json",info.sha256[n]);
    const packet=json(bytes);
    if(packet.length!==info.size)throw new Error("Invalid grid chunk");
    local.set(n,packet);
    if(local.size>8)local.delete(local.keys().next().value);
  }
  const row=local.get(n)[v.index%info.size];
  return players(v).map(player=>{
    // These two reference actions do not use the sensor. Their frozen cases
    // intentionally share the complete clean run.
    const scenario=scenarios[player.scenario].frozen&&!passes(player.controller)?"clean":player.scenario;
    const [browser,native]=row[scenario+"/"+idOf(player)];
    return {browser:unpack(info.browser,browser),native:unpack(info.native,native)};
  });
}
