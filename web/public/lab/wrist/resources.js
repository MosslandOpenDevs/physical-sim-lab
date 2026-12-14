import {read as fetchBytes} from "../step/resources.js";
import {readLayers,id} from "./analysis.js";
import {study,temporal} from "./protocol.js";
import {inputs,parseEntry} from "./entry.js";
import {players,replaced} from "./view.js";

export const read=(path,digest)=>fetchBytes(new URL(path,import.meta.url),digest);
const parse=bytes=>JSON.parse(new TextDecoder().decode(bytes));
const cache=new Map();

export async function load(){
  const meta=parse(await read("data/manifest.json"));
  if(meta.study!==study||meta.runs!==145408||meta.fixtures!==1024||meta.kit["inputs.f32"]!==inputs||
     meta.slices.size*meta.slices.sha256.length!==1024)throw new Error("Invalid trial archive");
  const hashes=Object.fromEntries(meta.files.map(item=>[item.path,item.sha256]));
  const reports=["report.json","duration.json","restore.json"];
  const [report,extra,repair]=await Promise.all(reports.map(k=>read("data/"+k,hashes[k]).then(parse)));
  if(report.study!==study||report.modelSha256!==meta.modelSha256||report.inputs!==inputs||
     report.modelsSha256!==hashes["models.json"]||report.runs!==meta.learnedRuns||
     extra.study!==study||extra.runs!==61440||extra.mainSha256!==hashes["report.json"]||
     extra.modelsSha256!==hashes["models.json"]||
     repair.study!==study||repair.runs!==30720||repair.mainSha256!==hashes["report.json"]||
     repair.modelsSha256!==hashes["models.json"]||
     Object.entries({...report.sources,...extra.sources,...repair.sources}).some(([name,hash])=>hashes[name]!==hash))
    throw new Error("Different policy results");
  const layers=readLayers({layers:{...report.layers,...extra.layers}},true);
  return {meta,hashes,report,layers,repair};
}
let ridge;
export async function example(hashes){
  const bytes=await read("data/ridge.json",hashes["ridge.json"]);
  return parseEntry(bytes);
}
export async function commands(v,info,personal){
  if(v.a==="Ridge"||v.b==="Ridge")ridge??=await example(info.hashes);
  return players(v).map(p=>p.method==="Local"?personal[v.s][v.index]:
    p.method==="Ridge"?ridge[v.s][v.index]:null);
}
export async function rows(v,meta){
  const info=meta.slices,n=Math.floor(v.index/info.size);
  if(!cache.has(n)){
    const group=parse(await read("slices/"+n+".json",info.sha256[n]));
    if(group.length!==info.size)throw new Error("Unexpected record count");
    cache.set(n,group);
    if(cache.size>8)cache.delete(cache.keys().next().value);
  }
  const block=cache.get(n)[v.index%info.size];
  const lookup=(p,key)=>{
    if(p.method==="Local")return null;
    const values=block[key+"/"+id(p)];
    if(info.columns.length!==values.length)throw new Error("Bad record");
    return Object.fromEntries(info.columns.map((k,i)=>[k,values[i]]));
  };
  return {
    originals:players(v).map(p=>lookup(p,v.s)),
    restored:players(v).map((p,i)=>replaced(v,i)===-1?lookup(p,v.s):
      v.s==="tail"&&temporal(p.method)?lookup(p,"restore/"+v.restore):null),
  };
}
