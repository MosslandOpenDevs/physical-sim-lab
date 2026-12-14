import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {network} from "./public/lab/wrist/policy.js";
import {study,signature,methods,seeds,file} from "./public/lab/wrist/protocol.js";

export const folder=new URL("./public/lab/wrist/data/",import.meta.url);
export function asset(name,expected){
  const data=readFileSync(new URL(name,folder));
  if(expected&&sha(data)!==expected)throw new Error("Checksum mismatch in "+name);
  return data;
}
const buffer=data=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
export const manifest=JSON.parse(asset("models.json"));
assert.equal(manifest.study,study);
export const model=asset("../../../robots/assets/fr3-probe.mjb",manifest.modelSha256);
export const windowInfo=JSON.parse(asset("../../step/data/evaluation.json"));
export const windows=new DataView(buffer(asset("../../step/data/evaluation.bin",windowInfo.files["evaluation.bin"])));
export const networks=new Map();
for(const method of methods){
  assert.deepEqual(manifest.models[method].map(r=>r.seed),seeds);
  for(const item of manifest.models[method]){
    assert.equal(file(method,item.seed),item.file);
    const raw=asset(item.file,item.sha256);
    if(method==="Dense")assert.equal(sha(asset("../../step/data/regressor-"+item.seed+".bin")),item.sha256);
    networks.set(signature(method,item.seed),network(buffer(raw),method,manifest));
  }
}
export function checkModels(){
  const inputs=manifest.inputs;
  const windows=asset("../../transfer/data/windows.bin",inputs["windows.bin"]);
  const rows=String(asset("../../transfer/data/fixtures.csv",inputs["fixtures.csv"])).trim().split("\n").slice(1);
  let commandMm=0,pooling=0,count=0;
  for(const [i,index] of manifest.validationChecks.entries()){
    const [,split,clearance]=rows[index].split(",");
    assert.equal(split,"validation");
    const input=new Float32Array(151);
    input[150]=Number(clearance);
    const start=(index*2+1)*25*20;
    for(let j=0;j<25;j++)for(let k=0;k<6;k++)input[j*6+k]=windows.readFloatLE(4*(start+20*j+k));
    for(const method of methods)for(const item of manifest.models[method]){
      const predict=networks.get(signature(method,item.seed)),out=predict(input);
      commandMm=Math.max(commandMm,...out.command.map((d,j)=>Math.abs(d-item.predictions[i][j])));
      if(out.pooling){
        assert.ok(out.pooling.every(v=>v>=0&&v<=1));
        assert.ok(Math.abs(out.pooling.reduce((a,b)=>a+b,0)-1)<1e-12);
        pooling=Math.max(pooling,...out.pooling.map((d,j)=>Math.abs(d-item.pooling[i][j])));
      }
      count++;
    }
  }
  assert.equal(count,96);
  assert.ok(commandMm<.0001&&pooling<.0001,JSON.stringify({commandMm,pooling}));
  return {count,commandMm,pooling};
}
