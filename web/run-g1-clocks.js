// Recalculate all seven timing grids with the web physics code. Each child
// process owns its MuJoCo instance and a contiguous range of placements.
import {fork} from "node:child_process";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {studyData as data,asset} from "./foothold-files.js";
import {foot} from "./public/robots/foothold/physics.js";
import {nSites,nDraws,modelFile} from "./public/robots/foothold/protocol.js";

const [path,count,rank]=process.argv.slice(2);
const parts=Number(count),modes=[[2000,2000],[1000,1000],[1000,2000],[500,500],[500,2000],[250,250],[250,2000]];
const {fields,draws}=data.spec;
assert.ok(path&&Number.isInteger(parts)&&parts>0&&parts<=16);
const filename=(i,tail=false)=>join(path,(tail?"windows-":"raw-")+i+"-"+parts+".bin");
const bound=i=>Math.floor(i*nSites/parts);
const rowSize=8*fields.length;
async function shard(i){
  const start=bound(i),end=bound(i+1);
  const bytes=Buffer.alloc(rowSize*(end-start)*nDraws*modes.length);
  const windows=Buffer.alloc(21*(end-start)*nDraws*modes.length,255);
  let done=0,active=0;
  const began=Date.now();
  for(const g of Object.values(data.terrains)){
    const lo=Math.max(g.start,start),hi=Math.min(g.start+g.sites,end);
    if(hi<=lo)continue;
    const path=modelFile(g,3);
    const rig=await foot(new Uint8Array(asset(path,g.files[path])));
    try{
      for(let site=lo;site<hi;site++){
        for(const [j,[us,period]] of modes.entries()){
          for(const [d,draw] of draws.entries()){
            const verbose=d===0;
            const {summary,trace,windows:observations}=rig.run(data.positions[site].launch,draw,us,true,verbose,period,true,true);
            if(verbose){
              assert.equal(trace.length,1+600000/us);
              assert.equal(Math.max(...trace.map(f=>f.normalN)),summary.peakN);
              assert.equal(trace.at(-1).area,summary.triangleM2);
              for(let k=1;k<trace.length;k++)if(k%(period/us)){
                const t=trace[k],last=trace[k-1];
                if(t.command[0]!==last.command[0]||t.command[1]!==last.command[1]||
                    t.torque[0]!==last.torque[0]||t.torque[1]!==last.torque[1])assert.fail("Command changed before tick");
              }
              active++;
            }
            const offset=((j*(end-start)+site-start)*nDraws+d)*rowSize;
            assert.equal(observations.length,21);
            assert.equal(observations.at(-1),summary.flags);
            windows.set(observations,offset/rowSize*21);
            fields.forEach((f,k)=>{
              if(!Number.isFinite(summary[f]))assert.fail("Invalid measurement "+f);
              bytes.writeDoubleLE(summary[f],offset+k*8);
            });
            done++;
          }
        }
        if((site-start+1)%32===0||site===end-1)console.log(i,site,done,active,Math.round((Date.now()-began)/1000));
      }
    }finally{rig.dispose();}
  }
  assert.equal(active,(end-start)*modes.length);
  assert.equal(done,active*nDraws);
  writeFileSync(filename(i),bytes);
  writeFileSync(filename(i,true),windows);
}
function start(i){
  return new Promise((resolve,reject)=>{
    const worker=fork(fileURLToPath(import.meta.url),[path,count,String(i)]);
    worker.once("error",reject);
    worker.once("exit",(code,signal)=>code===0?resolve():reject(new Error("Clock check "+i+" failed "+(code??signal))));
  });
}
if(rank!==undefined){
  assert.ok(Number.isInteger(+rank)&&+rank>=0&&+rank<parts);
  await shard(+rank);
}else{
  mkdirSync(path,{recursive:true});
  await Promise.all(Array.from({length:parts},(_,i)=>start(i)));
  const span=nSites*nDraws*rowSize;
  const all=Buffer.alloc(span*modes.length);
  const windows=Buffer.alloc(nSites*nDraws*21*modes.length,255);
  for(let i=0;i<parts;i++){
    const raw=readFileSync(filename(i));
    const samples=readFileSync(filename(i,true));
    const size=(bound(i+1)-bound(i))*nDraws*rowSize;
    assert.equal(raw.length,size*modes.length);
    assert.equal(samples.length,size/rowSize*21*modes.length);
    for(let j=0;j<modes.length;j++){
      const start=j*span+bound(i)*nDraws*rowSize;
      raw.copy(all,start,j*size,(j+1)*size);
      samples.copy(windows,start/rowSize*21,j*size/rowSize*21,(j+1)*size/rowSize*21);
    }
  }
  assert.ok(windows.every(x=>x<128));
  writeFileSync(join(path,"windows.bin"),windows);
  writeFileSync(join(path,"wasm.bin"),all);
  writeFileSync(join(path,"wasm.json"),JSON.stringify({modes,fields,shape:[modes.length,nSites,nDraws,fields.length],
    dtype:"<f8",traces:nSites*modes.length,node:process.versions.node},null,2)+"\n");
  console.log("Total",all.length/rowSize);
}
