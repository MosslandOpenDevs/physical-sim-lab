import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {asset,checkPredictions,folder,model,models} from "./fr3-step-files.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {parseResults,verify} from "./public/lab/probe/results.js";
import {evaluationFixtures,learned,modelKey,passes,policies,scenarios,seeds} from "./public/lab/step/protocol.js";
import {run} from "./public/lab/step/policy.js";
import {sha} from "./fr3-weights.js";

const name=process.argv[2]??"clean";
if(!Object.hasOwn(scenarios,name))throw new Error("Choose clean, frozen or coarse");
const {us,frozen,file}=scenarios[name];
const checking=process.argv.includes("--verify");
const expected=checking?parseResults(String(asset(file))):null;
console.log("Validation",checkPredictions());
const app=await createProbe(model,{substeps:2000/us});
const rows=[];
const fixtures=evaluationFixtures();
try{
  for(const [i,fixture] of fixtures.entries()){
    let first;
    for(const controller of frozen?learned:policies){
      for(const seed of passes(controller)?seeds:[null]){
        const weights=models.get(modelKey(controller,seed));
        const {summary,window,path,values,trace,poses}=run(app,fixture,controller,weights,{record:checking,frozen});
        const steps=passes(controller);
        assert.equal(window.length,25);
        if(first)assert.deepEqual(first,window);
        first=window;
        if(steps){
          assert.equal(path.length,steps+1);
          for(let k=0;k<25;k++)for(let j=0;j<6;j++)
            assert.equal(values[k*6+j],Math.fround(window[frozen&&k>=20?19:k][j]));
        }
        const errorMm=Math.hypot(summary.shiftX+fixture.dxMm,summary.shiftY+fixture.dyMm);
        const row={...fixture,controller,seed,steps,...summary,errorMm};
        for(const v of Object.values(row))if(typeof v==="number")assert.ok(Number.isFinite(v));
        if(checking){
          verify(expected[rows.length],row);
          assert.equal(trace.length,2001);
          assert.equal(poses.length,trace.length*app.model.ngeom*12);
          assert.equal(trace.at(-1).seated,summary.seated);
          assert.equal(trace.slice(1900).every(s=>s.seated),summary.held);
          for(const [index,sample] of window.entries()){
            const reading=trace[940+5*index];
            assert.deepEqual(sample,reading.wrench.concat(reading.joints));
          }
        }
        rows.push(row);
      }
    }
    if((i+1)%16===0)console.log(i+1,"of",fixtures.length,rows.length,"runs");
  }
}finally{app.dispose();}
assert.equal(rows.length,frozen?15360:17408);
const csv=[Object.keys(rows[0]).join(","),...rows.map(row=>Object.values(row).join(",")),""].join("\n");
if(checking)assert.ok(csv===String(asset(file)),"Full trace replay differs from saved rows");
else writeFileSync(new URL(file,folder),csv);
console.log(JSON.stringify({name,checking,n:rows.length,sha256:sha(csv)}));
