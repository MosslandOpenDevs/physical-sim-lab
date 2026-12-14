// Follow-up trials. Change the outage length or restore one sample at the end.
import assert from "node:assert/strict";
import {writeFileSync,mkdirSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {model,windows,folder,asset,networks} from "./fr3-wrist-files.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {added,augmented,delayKey,delayFile,grid,trained,signature,fromFile,
  temporal,restored,restoreFile} from "./public/lab/wrist/protocol.js";
import {fixed,exportRows} from "./public/lab/wrist/entry.js";
import {parseResults} from "./public/lab/probe/results.js";
import {wristTrial} from "./public/lab/wrist/policy.js";

const restoring=process.argv.includes("--restore"),n=Number(process.argv[2]);
if(!(restoring?restored:added).includes(n))throw new Error("Use an extra duration in ms or a sample index 20–24 with --restore");
const check=process.argv.includes("--verify");
const s=restoring?"tail":delayKey(n),name=restoring?restoreFile(n):delayFile(n);
const expected=check?parseResults(String(asset(name))):null;
const arm=await createProbe(model,{substeps:8});
const rows=[];
const players=trained.filter(p=>restoring?temporal(p.method):augmented.includes(p.method));
try{
  for(const [index,f] of grid.entries()){
    const input=fromFile(windows,index,s);
    if(restoring)input.set(fromFile(windows,index,"full").slice(n*6,n*6+6),n*6);
    for(const {method,seed} of players){
      const net=networks.get(signature(method,seed));
      const previous=expected?.[rows.length];
      const apply=check?fixed([previous.shiftX,previous.shiftY]):net;
      const run=wristTrial(arm,f,s,apply,!check,restoring?n:-1);
      const r=run.summary;
      assert.deepEqual(run.input,input);
      if(!check){
        assert.equal(run.trace.length,2001);
        assert.equal(run.trace.at(-1).seated,r.seated);
        assert.equal(run.trace.slice(1900).every(s=>s.seated),r.held);
      }else assert.deepEqual(net(input).command,[r.shiftX,r.shiftY]);
      const row={...f,controller:method,seed,...r};
      for(const value of Object.values(row))if(typeof value==="number")assert.ok(Number.isFinite(value));
      rows.push(row);
    }
    if((index+1)%32===0)console.log(n,index+1,rows.length);
  }
}finally{arm.dispose();}
assert.equal(rows.length,6144);
const csv=exportRows(rows);
if(check)assert.ok(csv===String(asset(name)),"Mismatch with stored actions");
else{
  mkdirSync(new URL(restoring?"restore":"duration",folder),{recursive:true});
  writeFileSync(new URL(name,folder),csv);
}
console.log(JSON.stringify({name,check,rows:rows.length,sha256:sha(csv)}));
