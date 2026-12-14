// Every published row is produced with the full browser recording enabled.
// --verify repeats the sweep with compact state storage and compares its bytes.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {model,windows,folder,asset,checkModels,networks} from "./fr3-wrist-files.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {parseResults,verify} from "./public/lab/probe/results.js";
import {cases,grid,trained,signature,fromFile} from "./public/lab/wrist/protocol.js";
import {wristTrial} from "./public/lab/wrist/policy.js";

const s=process.argv[2];
if(!Object.hasOwn(cases,s))throw new Error("Choose full, tail, middle or long");
console.log("Validation",checkModels());
const check=process.argv.includes("--verify"),name=s+".csv";
const match=s==="full"?"clean":s==="tail"?"frozen":null;
const expected=match?parseResults(String(asset("../../step/data/"+match+".csv"))).filter(r=>r.controller==="Regressor"):null;
const arm=await createProbe(model,{substeps:8});
const rows=[];
try{
  for(const [index,fixture] of grid.entries()){
    const expectedWindow=fromFile(windows,index,s);
    for(const {method,seed} of trained){
      const predict=networks.get(signature(method,seed));
      const {summary,input,trace}=wristTrial(arm,fixture,s,predict,!check);
      assert.deepEqual(input,expectedWindow);
      if(!check){
        assert.equal(trace.length,2001);
        assert.equal(trace.at(-1).seated,summary.seated);
        assert.equal(trace.slice(1900).every(j=>j.seated),summary.held);
      }
      const row={...fixture,controller:method,seed,...summary};
      if(method==="Dense"&&expected){
        const counterpart=expected[index*3+trained.findIndex(p=>p.seed===seed)];
        verify(counterpart,{...row,controller:"Regressor"});
        assert.equal(counterpart.depthMm,row.depthMm);
      }
      for(const value of Object.values(row))if(typeof value==="number")assert.ok(Number.isFinite(value));
      rows.push(row);
    }
    if((index+1)%16===0)console.log(index+1,"of",grid.length,rows.length,"runs");
  }
}finally{arm.dispose();}
assert.equal(rows.length,12288);
const csv=[Object.keys(rows[0]).join(","),...rows.map(row=>Object.values(row).join(",")),""].join("\n");
if(check)assert.ok(csv===String(asset(name)),"Different trial results");
else writeFileSync(new URL(name,folder),csv);
console.log(JSON.stringify({name,check,rows:rows.length,sha256:sha(csv)}));
