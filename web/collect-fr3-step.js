// Export the measured force and torque windows independently of controller choice.
// A frozen input is derived at run time. The underlying observations are preserved.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {folder,model,manifest,asset} from "./fr3-step-files.js";
import {sha} from "./fr3-weights.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {evaluationFixtures,study} from "./public/lab/step/protocol.js";

const verify=process.argv.includes("--verify");
const files={};
function save(file,data){
  if(verify)assert.ok(Buffer.from(data).equals(asset(file)),"Different content in "+file);
  else writeFileSync(new URL(file,folder),data);
  files[file]=sha(data);
}
const grid=evaluationFixtures(),steps=[250,2000];
const points=new Set(String(asset("../../transfer/data/fixtures.csv",manifest.inputs["fixtures.csv"])).trim().split("\n")
  .slice(1).map(s=>s.split(",").slice(4,6).map(Number).join("/")));
assert.equal(points.size,5184);
assert.equal(grid.length,1024);
for(const f of grid)assert.ok(!points.has(f.dxMm+"/"+f.dyMm));
const csv=["index,clearanceMm,timeMs,dxMm,dyMm"];
for(const [index,f] of grid.entries())csv.push([index,f.clearanceMm,f.timeMs,f.dxMm,f.dyMm].join(","));
save("grid.csv",csv.join("\n")+"\n");
const bytes=Buffer.alloc(grid.length*steps.length*25*6*4);
let index=0;
for(const us of steps){
  const probe=await createProbe(model,{substeps:2000/us});
  try{
    for(const [i,f] of grid.entries()){
      const {window}=probe.run(f,{mode:"probe",clocked:true,observeOnly:true});
      assert.equal(window.length,25);
      for(const sample of window){
        assert.equal(sample.length,20);
        for(const value of sample.slice(0,6)){
          assert.ok(Number.isFinite(value));
          bytes.writeFloatLE(value,index);
          index+=4;
        }
      }
      if((i+1)%128===0)console.log(us,i+1,grid.length);
    }
  }finally{probe.dispose();}
}
assert.equal(index,bytes.length);
save("evaluation.bin",bytes);
const metadata={
  study,engine:"MuJoCo WASM 4.1.0",modelSha256:manifest.modelSha256,
  dtype:"<f4",shape:[2,grid.length,25,6],axes:["stepUs","gridIndex","sample","channel"],stepUs:steps,
  channels:["fxN","fyN","fzN","txNmm","tyNmm","tzNmm"],samplePeriodSeconds:.01,sensingStartSeconds:1.88,
  frozen:{stepUs:250,lastValidSample:19},sharedXYWithFitting:0,files,
};
save("evaluation.json",JSON.stringify(metadata,null,2)+"\n");
console.log(JSON.stringify(files));
