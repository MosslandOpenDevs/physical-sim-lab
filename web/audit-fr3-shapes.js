// Re-simulate the complete experiment in the exact module used by the browser.
// Usage: node web/audit-fr3-shapes.js fresh-output.json [workers]
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {isMainThread,Worker,workerData,parentPort} from "node:worker_threads";
import assert from "node:assert/strict";
import {parseTable,crosscheck} from "./public/lab/shapes/records.js";
import {decode} from "./public/lab/shapes/policy.js";
import {createRig} from "./public/lab/shapes/physics.js";

const url=path=>new URL("./public/lab/shapes/"+path,import.meta.url);
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const get=(name,sha)=>{
  const data=readFileSync(url(name));
  if(sha)assert.equal(hash(data),sha);
  return data;
};
const manifest=JSON.parse(get("data/evaluation.json"));
const bytes=(name,sha)=>Uint8Array.from(get(name,sha));
const fits=JSON.parse(get("fits/fits.json",manifest.fitsSha256));
const read=name=>get("data/"+name,manifest.files[name].sha256);
const discrete=["outcome","firstContactMs","peakContactMs","heldMs","seatedSamples"];

async function run({index,workers}){
  const rows=[...parseTable(read("runs.csv").toString()).values(),
    ...parseTable(read("references.csv").toString(),true).values()];
  const packetBytes=read("packets.f32");
  const packets=new DataView(packetBytes.buffer,packetBytes.byteOffset,packetBytes.length);
  const rig=await createRig(bytes("../../robots/assets/fr3-probe.mjb",manifest.modelSha256));
  const policies={};
  const results=[];
  try{
    for(let i=index;i<216;i+=workers){
      const cases=rows.filter(r=>r.packet===i);
      assert.equal(cases.length,26);
      const packet=rig.prepare(cases[0]);
      let changed=0,maxDelta=0;
      for(let j=0;j<packet.length;j++){
        const diff=Math.abs(packet[j]-packets.getFloat32(4*(500*i+j),true));
        if(diff!==0)changed++;
        maxDelta=Math.max(maxDelta,diff);
      }
      const scores=[];
      for(const r of cases){
        let shift;
        if(r.reference)shift=r.reference==="knownOffset"?[-r.xMm,0]:[0,0];
        else{
          const name=r.policy;
          policies[name]??=decode(bytes("fits/"+name+".bin",fits.policies[name].sha256).buffer,r.signals);
          shift=policies[name](packet,r.freezeMs);
        }
        const {summary}=rig.finish(shift);
        const delta={},changedFields={};
        for(const [k,v] of Object.entries(summary)){
          if(discrete.includes(k)||v==null||r[k]==null){
            if(r[k]!==v)changedFields[k]=[r[k],v];
          }else{
            assert.ok(Number.isFinite(v)&&Number.isFinite(r[k]));
            delta[k]=Math.abs(v-r[k]);
          }
        }
        const warning=crosscheck(summary,r);
        scores.push({id:r.id,block:r.block,outcome:r.outcome===summary.outcome,reference:!!r.reference,
          delta,changedFields,warning});
      }
      results.push({packet:i,changed,maxDelta,scores});
    }
  }finally{rig.dispose();}
  return results;
}

function combine(packets){
  const scores=packets.flatMap(p=>p.scores);
  assert.equal(scores.length,5616);
  assert.equal(new Set(scores.map(r=>r.id)).size,5616);
  const maxAbs={},changes=[];
  for(const r of scores){
    for(const [key,value] of Object.entries(r.delta)){
      if(!maxAbs[key]||value>maxAbs[key].value)maxAbs[key]={value,id:r.id};
    }
    if(Object.keys(r.changedFields).length||r.warning.length)
      changes.push({id:r.id,changed:r.changedFields,warning:r.warning,deltas:r.warning.map(k=>r.delta[k]??null)});
  }
  const byBlock={};
  for(const block of new Set(scores.map(r=>r.block))){
    const group=scores.filter(r=>r.block===block);
    byBlock[block]={evaluated:group.length,matchingOutcomes:group.filter(r=>r.outcome).length,
      flagged:group.filter(r=>r.warning.length).length};
  }
  return {study:manifest.study,modelSha256:manifest.modelSha256,protocolSha256:manifest.protocolSha256,
    fitsSha256:manifest.fitsSha256,files:manifest.files,engine:"MuJoCo 4.1.0 WASM",
    node:process.version,os:process.platform,arch:process.arch,
    evaluations:scores.filter(r=>!r.reference).length,references:scores.filter(r=>r.reference).length,
    matchingOutcomes:scores.filter(r=>r.outcome).length,
    flaggedRows:scores.filter(r=>r.warning.length).length,
    packetAudit:{values:packets.length*500,changed:packets.reduce((s,p)=>s+p.changed,0),
      packetsWithDifferences:packets.filter(p=>p.changed).length,maxAbs:Math.max(...packets.map(p=>p.maxDelta))},
    byBlock,maxAbs,changes};
}

if(isMainThread){
  const dest=process.argv[2],workers=Number(process.argv[3]??4);
  if(!dest||!Number.isInteger(workers)||workers<1||workers>16)throw new Error("Expected an output path and 1–16 workers");
  const packets=(await Promise.all(Array.from({length:workers},(_,index)=>new Promise((resolve,reject)=>{
    const child=new Worker(new URL(import.meta.url),{workerData:{index,workers}});
    child.on("message",resolve);
    child.on("error",reject);
    child.on("exit",code=>{if(code!==0)reject(Error("Audit worker exited "+code));});
  })))).flat().sort((a,b)=>a.packet-b.packet);
  const result=combine(packets);
  writeFileSync(dest,JSON.stringify(result,null,2)+"\n",{flag:"wx"});
  console.log(result.byBlock,result.packetAudit);
  console.log("Outcomes matching native",result.matchingOutcomes,"of",result.evaluations+result.references);
  console.log("Rows outside the browser tolerances",result.flaggedRows);
}else parentPort.postMessage(await run(workerData));
