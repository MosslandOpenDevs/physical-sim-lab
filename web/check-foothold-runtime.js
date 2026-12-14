// Cross-run every native drop with the browser's WASM engine. Run with
// 'check DATA SCRATCH INDEX PARTS' per shard, then 'merge DATA SCRATCH PARTS'.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
import {foot} from "./public/robots/foothold/physics.js";
import {sha} from "./fr3-weights.js";

const [cmd,data,scratch,...params]=process.argv.slice(2);
const read=(name,digest)=>{
  const buf=readFileSync(join(data,name));
  if(digest)assert.equal(sha(buf),digest);
  return buf;
};
const layout=JSON.parse(read("layout.json"));
const spec=JSON.parse(read("rigs.json",layout.rigsSha256));
const initial=read("initial.bin",layout["initial.bin"].sha256);
const flags=read("flags.bin",layout["flags.bin"].sha256);
const code=f=>f&1?3:f&62?2:f&64?1:0;
const counts=()=>({trials:0,traces:0,stateChanges:0,holdChanges:0,flagChanges:0,wasmHeld:0,nativeHeld:0,
  maxAbs:{},sample:[]});
const trials=spec.draws.length;
const parts=Number(params.at(-1));
assert.ok(Number.isInteger(parts)&&parts>=1&&parts<=64);
const bounds=(i,n)=>[Math.floor(i*n/parts),Math.floor((i+1)*n/parts)];
const filename=(i,ext)=>join(scratch,"shard-"+i+"-"+parts+"."+ext);
const indexOf=(j,k,site,draw)=>((j*4+k)*spec.sites+site)*trials+draw;
mkdirSync(scratch,{recursive:true});

async function check(p){
  assert.ok(Number.isInteger(p)&&p>=0&&p<parts);
  const out=Buffer.alloc(flags.length,255),totals={};
  for(const g of spec.terrains){
    const start=layout.offsets[g.name];
    const [lo,hi]=bounds(p,g.sites);
    for(const [j,us] of spec.dtUs.entries()){
      const path="records/"+g.name+"-"+us+".bin";
      const rows=read(path,g.files[path]);
      for(const [k,mode] of spec.modes.entries()){
        const key=g.name+"/"+us+"/"+mode;
        const t=totals[key]=counts();
        const model="models/"+g.name+(k>=2?"-ankle":"-fixed")+".mjb";
        const instance=await foot(read(model,g.files[model]));
        try{
          for(let n=lo;n<hi;n++){
            const site=n+start;
            const pose=Array.from({length:10},(_,z)=>initial.readDoubleLE(8*(site*10+z)));
            for(let draw=0;draw<trials;draw++){
              // Full contact-force history for one rotating draw per site.
              const record=draw===(site*17+k*7+j*13)%trials;
              const {summary:r,trace}=instance.run(pose,spec.draws[draw],us,!!(k%2),record);
              const index=indexOf(j,k,site,draw);
              const expected=flags[index];
              out[index]=r.flags;
              t.trials++;
              t.flagChanges+=Number(expected!==r.flags);
              t.stateChanges+=Number(code(expected)!==r.code);
              t.holdChanges+=Number((expected===0)!==(r.flags===0));
              t.wasmHeld+=Number(r.flags===0);t.nativeHeld+=Number(expected===0);
              if(expected!==r.flags&&t.sample.length<4)t.sample.push([site,draw,expected,r.flags]);
              assert.equal(trace.length,record?600000/us+1:0);
              if(record)t.traces++;
              const row=(k*g.sites+n)*trials+draw;
              for(const [j,field] of spec.fields.entries()){
                if(j<2||r[field]===null)continue;
                const ref=rows.readFloatLE(4*(row*spec.fields.length+j));
                const error=Math.abs(ref-r[field]);
                if(!Number.isFinite(error))throw new Error("Non-finite "+field);
                t.maxAbs[field]=Math.max(t.maxAbs[field]??0,error);
              }
            }
          }
        }finally{instance.dispose();}
        console.log(key,t.trials,t.stateChanges,t.holdChanges);
      }
    }
  }
  writeFileSync(filename(p,"bin"),out);
  writeFileSync(filename(p,"json"),JSON.stringify(totals));
}
function merge(){
  const out=Buffer.alloc(flags.length,255),results={};
  const totals=counts();
  for(let p=0;p<parts;p++){
    const raw=readFileSync(filename(p,"bin"));
    for(let i=0;i<raw.length;i++)if(raw[i]!==255){
      assert.equal(out[i],255);out[i]=raw[i];
    }
    const stats=JSON.parse(readFileSync(filename(p,"json")));
    for(const [key,t] of Object.entries(stats))for(const dest of [results[key]??=counts(),totals]){
      for(const name of Object.keys(t)){
        if(name==="sample"){dest.sample.push(...t.sample.slice(0,4-dest.sample.length));continue;}
        if(name==="maxAbs"){
          for(const [k,v] of Object.entries(t.maxAbs))dest.maxAbs[k]=Math.max(v,dest.maxAbs[k]??0);
          continue;
        }
        dest[name]+=t[name];
      }
    }
  }
  assert.ok(!out.includes(255));
  assert.equal(totals.trials,spec.rows);
  assert.equal(totals.traces,spec.sites*spec.modes.length*spec.dtUs.length);
  const changes=[];
  for(let i=0;i<out.length;i++)if(out[i]!==flags[i])changes.push([i,out[i]]);
  assert.equal(totals.flagChanges,changes.length);
  const report={study:spec.study,layoutSha256:sha(read("layout.json")),flagsSha256:sha(out),
    node:process.versions.node,results,totals,changes};
  const text=JSON.stringify(report,null,2)+"\n";
  if(cmd==="verify")assert.ok(text===String(read("runtime.json")),"Different WASM check");
  else writeFileSync(join(data,"runtime.json"),text);
  console.log(JSON.stringify(totals));
}
if(cmd==="check")await check(Number(params[0]));
else if(["merge","verify"].includes(cmd))merge();
else throw new Error("Use check, merge or verify");
