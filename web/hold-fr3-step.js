// Reuse the measured browser command, keep the path and dynamics identical,
// and save the worst depth and gap over the full 200 ms scoring interval.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {join} from "node:path";
import {model,asset} from "./fr3-step-files.js";
import {parseResults,verify} from "./public/lab/probe/results.js";
import {scenarios} from "./public/lab/step/protocol.js";
import {createProbe} from "./public/lab/probe/physics.js";

const name=process.argv[2],folder=process.argv[3];
if(!Object.hasOwn(scenarios,name)||!folder)throw new Error("Provide a scenario and an output directory");
const {file,us}=scenarios[name];
const rows=parseResults(String(asset(file,JSON.parse(asset("report.json")).files[file])));
const app=await createProbe(model,{substeps:2000/us});
const results=Buffer.alloc(rows.length*16);
try{
  for(const [i,row] of rows.entries()){
    let depth=Infinity,gap=Infinity,n=0;
    function onHoldSample(index,state){
      assert.equal(index,1900+n++);
      depth=Math.min(depth,state.depth);
      gap=state.margin===null?NaN:Math.min(gap,state.margin);
    }
    const {summary}=app.run(row,{mode:"probe",clocked:true,
      correct:()=>[row.shiftX,row.shiftY],onHoldSample});
    verify(row,summary);
    assert.equal(n,101);
    assert.equal(row.depthMm,summary.depthMm);
    assert.equal(row.held,depth>=24&&gap>=0);
    results.writeDoubleLE(depth,i*16);results.writeDoubleLE(gap,i*16+8);
    if(i%512===511)console.log(name,i+1,rows.length);
  }
}finally{app.dispose();}
writeFileSync(join(folder,"wasm-"+name+".f64"),results);
console.log(name,rows.length,"ok");
