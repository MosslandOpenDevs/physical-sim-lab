import {readFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {decode,prepare,predict} from "./public/lab/step/policy.js";
import {modelKey} from "./public/lab/step/protocol.js";

export const folder=new URL("./public/lab/step/data/",import.meta.url);
export function asset(name,expected){
  const bytes=readFileSync(new URL(name,folder));
  if(expected&&sha(bytes)!==expected)throw new Error("Checksum mismatch on "+name);
  return bytes;
}
export const manifest=JSON.parse(asset("models.json"));
export const model=asset("../../../robots/assets/fr3-probe.mjb",manifest.modelSha256);
export const models=new Map();
for(const [mode,group] of Object.entries(manifest.models))for(const entry of group){
  const b=asset(entry.file,entry.sha256);
  models.set(modelKey(mode,entry.seed),decode(mode,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),manifest));
}
export function checkPredictions(){
  const files={};
  for(const [file,sha256] of Object.entries(manifest.inputs))files[file]=asset("../../transfer/data/"+file,sha256);
  const data=files["windows.bin"];
  const fixtures=String(files["fixtures.csv"]).trim().split("\n").slice(1);
  let largest=0,n=0;
  for(const [index,id] of manifest.validationChecks.entries()){
    const [,split,clearance]=fixtures[id].split(",");
    if(split!=="validation")throw new Error("Invalid validation window");
    const start=(id*2+1)*25*20;
    const samples=Array.from({length:25},(_,j)=>Array.from({length:6},(_,i)=>data.readFloatLE((start+j*20+i)*4)));
    const values=prepare({samples,clearanceMm:Number(clearance)});
    for(const [mode,group] of Object.entries(manifest.models))for(const item of group){
      for(const name of mode==="Flow"?["Flow1","Flow16"]:[mode]){
        const estimated=predict(models.get(modelKey(name,item.seed)),name,values);
        const reference=(name==="Flow1"?item.oneStepChecks:item.checks)[index];
        largest=Math.max(largest,...estimated.map((v,k)=>Math.abs(v-reference[k])));
        n++;
      }
    }
  }
  if(!(largest<1e-4)||n!==120)throw new Error("Mismatch with PyTorch predictions");
  return {n,maxAbsMm:largest};
}
