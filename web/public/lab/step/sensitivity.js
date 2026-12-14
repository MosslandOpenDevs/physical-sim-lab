// Score a recorded trajectory at an alternate gap threshold. The primary
// hold labels, physics and motion never change when the reviewer moves it.
import {study,scenarios,passes} from "./protocol.js";
import {variants,idOf} from "./analysis.js";

export const thresholds=[-50,-10,-5,-1,0,1,5,10,50,100];
export const heldAt=(depth,gap,um)=>depth>=24&&Number.isFinite(gap)&&gap>=um/1000;

export function sensitivity(meta,bytes,hashes){
  if(meta.study!==study||meta.dtype!=="<f8"||meta.samples!==101||meta.sha256!==hashes["hold.bin"]||
      meta.thresholdUm.join()!==thresholds.join()||meta.engines.join()!=="wasm,native")
    throw new Error("Unexpected minimum gap study");
  const cells=new DataView(bytes);
  const lookup={};
  let offset=0;
  for(const [name,spec] of Object.entries(scenarios)){
    const info=meta.scenarios[name],ids=variants.filter(p=>!spec.frozen||passes(p.controller)).map(idOf);
    const rows=ids.length*1024;
    if(info.byteOffset!==offset||info.shape.join()!==[2,rows,2].join()||
      info.wasmSha256!==hashes[spec.file]||info.nativeSha256!==hashes["native/"+spec.file])
      throw new Error("Invalid minimum gap index");
    lookup[name]=ids;
    offset+=rows*32;
  }
  if(cells.byteLength!==offset)throw new Error("Invalid minimum gap file");
  const cache=new Map();
  function score(player){
    const id=idOf(player);
    const name=player.scenario==="frozen"&&!passes(player.controller)?"clean":player.scenario;
    const key=name+"/"+id;
    if(cache.has(key))return cache.get(key);
    const info=meta.scenarios[name],ids=lookup[name];
    const i=ids.indexOf(id);
    if(i<0)throw new Error("Unknown controller");
    const rows=Array.from({length:1024},(_,index)=>{
      return [0,1].map(engine=>{
        const pos=info.byteOffset+16*(engine*info.shape[1]+index*ids.length+i);
        const depth=cells.getFloat64(pos,true),gap=cells.getFloat64(pos+8,true);
        if(!Number.isFinite(depth)||depth>=24&&!Number.isFinite(gap))throw new Error("Missing terminal values");
        return {depth,gap};
      });
    });
    const counts=thresholds.map(um=>{
      let wasm=0,native=0,onlyWasm=0,onlyNative=0;
      const changed=[];
      for(const [index,[a,b]] of rows.entries()){
        const left=heldAt(a.depth,a.gap,um),right=heldAt(b.depth,b.gap,um);
        wasm+=left;native+=right;onlyWasm+=left&&!right;onlyNative+=right&&!left;
        if(left!==heldAt(a.depth,a.gap,0))changed.push(index);
      }
      return {um,wasm,native,onlyWasm,onlyNative,changed};
    });
    const result={rows,counts};cache.set(key,result);return result;
  }
  return score;
}
