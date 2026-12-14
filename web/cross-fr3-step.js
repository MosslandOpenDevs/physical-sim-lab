// For every disagreement in the hold label, exchange the final two-vector.
// The command exchange is a diagnostic. It cannot change the main data set.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {model,folder,asset,manifest} from "./fr3-step-files.js";
import {parseResults} from "./public/lab/probe/results.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {evaluationFixtures,scenarios,study} from "./public/lab/step/protocol.js";
import {sha} from "./fr3-weights.js";

const data=asset("native/checks.json");
const report=JSON.parse(data);
const output={study,modelSha256:manifest.modelSha256,nativeChecksSha256:sha(data),
  startTime:3.8,stepSeconds:.002,rows:[]};
for(const [scenario,spec] of Object.entries(scenarios)){
  const entries=report.runs[scenario];
  const table=parseResults(String(asset(spec.file,entries.wasmSha256)));
  const app=await createProbe(model,{substeps:2000/spec.us});
  try{
    for(const change of entries.changes){
      const {gridIndex,seed,controller,wasmHeld,nativeHeld,nativeReplay}=change;
      if(wasmHeld===nativeHeld)continue;
      const fixture=evaluationFixtures()[gridIndex];
      const row=table.find(t=>Object.entries({...fixture,seed,controller}).every(([k,v])=>t[k]===v));
      assert.deepEqual([row.shiftX,row.shiftY],nativeReplay.wasm.commandMm);
      const wasmReplay={};
      for(const name of ["wasm","native"]){
        const commandMm=nativeReplay[name].commandMm;
        const result=app.run(fixture,{mode:"probe",clocked:true,record:true,correct:()=>commandMm});
        const tail=result.trace.slice(1900);
        if(name==="wasm"){
          assert.equal(result.summary.held,wasmHeld);
          assert.equal(result.summary.depthMm,row.depthMm);
        }
        wasmReplay[name]={commandMm,depthMm:tail.map(v=>v.depth),gapMm:tail.map(v=>v.margin),
          seated:tail.map(v=>Number(v.seated)).join("")};
      }
      const samples=[wasmReplay.wasm,wasmReplay.native,nativeReplay.wasm,nativeReplay.native];
      for(const s of samples){
        assert.equal(s.seated.length,101);
        for(let i=0;i<=100;i++){
          assert.equal(s.seated[i]==="1",s.depthMm[i]>=24&&s.gapMm[i]!==null&&s.gapMm[i]>=0);
        }
      }
      assert.equal(!nativeReplay.native.seated.includes("0"),nativeHeld);
      const codes=samples.map(s=>s.seated.includes("0")?"0":"1").join("");
      const first=[...samples[0].seated].findIndex((v,i)=>v!==samples[3].seated[i]);
      assert.ok(first>=0);
      console.log(scenario,gridIndex,controller,seed,codes,3800+2*first);
      output.rows.push({scenario,gridIndex,controller,seed,wasmReplay,nativeReplay,codes,first});
    }
  }finally{app.dispose();}
}
assert.equal(output.rows.length,Object.values(report.runs).reduce((n,s)=>n+s.changedHeld,0));
const serialized=JSON.stringify(output)+"\n";
if(process.argv.includes("--verify"))assert.equal(String(asset("native/cross.json")),serialized);
else writeFileSync(new URL("native/cross.json",folder),serialized);
