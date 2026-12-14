// Generate the 25 learned pooling weights on each evaluation window, in
// case, grid index, architecture, seed and observation-time order.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {folder,asset,checkModels,networks,windows,windowInfo} from "./fr3-wrist-files.js";
import {cases,grid,trained,temporal,signature,fromFile,study} from "./public/lab/wrist/protocol.js";

const report={study,modelsSha256:sha(asset("models.json")),evaluationSha256:windowInfo.files["evaluation.bin"],
  dtype:"<f4",scenarios:Object.keys(cases),channels:trained.filter(p=>temporal(p.method)),
  shape:[Object.keys(cases).length,grid.length,trained.filter(p=>temporal(p.method)).length,25],
  validation:checkModels()};
const buffer=Buffer.alloc(report.shape.reduce((a,b)=>a*b,4));
let i=0;
for(const s of report.scenarios){
  for(const index of grid.keys()){
    const input=fromFile(windows,index,s);
    for(const {method,seed} of report.channels){
      const {pooling}=networks.get(signature(method,seed))(input);
      assert.equal(pooling.length,25);
      assert.ok(pooling.every(v=>v>=0&&v<=1));
      assert.ok(Math.abs(pooling.reduce((a,b)=>a+b,0)-1)<1e-12);
      for(const v of pooling){buffer.writeFloatLE(v,i);i+=4;}
    }
  }
  console.log(s,i);
}
assert.equal(i,buffer.length);
report.sha256=sha(buffer);
for(const [name,data] of [["pooling.bin",buffer],["pooling.json",Buffer.from(JSON.stringify(report,null,2)+"\n")]]){
  if(process.argv.includes("--verify"))assert.ok(asset(name).equals(data),"Different "+name);
  else writeFileSync(new URL(name,folder),data);
}
console.log(report.sha256);
