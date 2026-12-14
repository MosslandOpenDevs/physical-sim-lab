import {asset} from "../g1/assets.js";
import {build,modelFile,nSites,study} from "./protocol.js";

const bytes=(path,hash)=>asset("../foothold/data/"+path,hash);
const decode=new TextDecoder();
const json=async(file,hash)=>JSON.parse(decode.decode(await bytes(file,hash)));
export async function readStudy(){
  const manifest=await json("manifest.json");
  if(manifest.study!==study||manifest.fixtures!==nSites||manifest.draws!==48)
    throw new Error("Unexpected support archive");
  const hashes=new Map(manifest.files.map(f=>[f.path,f.sha256]));
  function digest(path){
    const s=hashes.get(path);
    if(!s||!s.match(/^[a-f0-9]{64}$/))throw new Error("Incomplete support archive");
    return s;
  }
  const [spec,layout,raw,flags,report,prob,contacts,runtime]=await Promise.all(
    ["rigs.json","layout.json","initial.bin","flags.bin","report.json","predictions.bin","contacts.json","runtime.json"]
      .map(path=>path.endsWith(".bin")?bytes(path,digest(path)):json(path,digest(path)))
  );
  const data=build(spec,layout,raw,new Uint8Array(flags));
  if(report.study!==study||contacts.study!==study||runtime.flagsSha256!==digest("flags.bin")||
     report.predictionsSha256!==digest("predictions.bin")||report.methods.length!==18||
     prob.byteLength!==nSites*report.methods.length*4)throw new Error("Unexpected support estimates");
  const view=new DataView(prob),predictions=Object.fromEntries(report.methods.map((method,j)=>
    [method,Array.from({length:nSites},(_,i)=>view.getFloat32((j*nSites+i)*4,true))]));
  return {...data,report,predictions,contacts,runtime,manifest,digest};
}
const pending=new Map();
export async function binary(data,{site,k}){
  const g=data.terrains[data.positions[site].terrain],path=modelFile(g,k);
  const hash=data.digest(path);
  if(g.files[path]!==hash)throw new Error("Rig hash mismatch");
  if(!pending.has(path))pending.set(path,bytes(path,hash).then(raw=>new Uint8Array(raw))
    .catch(e=>{pending.delete(path);throw e;}));
  return pending.get(path);
}
