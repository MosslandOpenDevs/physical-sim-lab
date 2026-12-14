import {createProbe} from "./physics.js";
import {decodePolicy,evaluate} from "./policy.js";
import {copyGeometry} from "../pose.js";

async function read(path,expected){
  const response=await fetch(new URL(path,import.meta.url));
  if(!response.ok)throw new Error("Cannot read "+path);
  if(!expected)return response.json();
  const bytes=await response.arrayBuffer();
  if(globalThis.crypto?.subtle){
    const hash=await crypto.subtle.digest("SHA-256",bytes);
    const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("");
    if(hex!==expected)throw new Error("Content hash mismatch for "+path);
  }
  return bytes;
}

export async function engine(timed=false){
  const folder=timed?"../transfer/data/":"data/";
  const manifest=await read(folder+"models.json");
  const bytes=await read("../../robots/assets/fr3-probe.mjb",manifest.modelSha256);
  const probe=await createProbe(new Uint8Array(bytes));
  const geometry=copyGeometry(probe.mujoco,probe.model);
  const models={};
  return async ({fixture,controller,substeps=1})=>{
    if(manifest.models[controller]&&!models[controller]){
      models[controller]=await Promise.all(manifest.models[controller].map(async item=>{
        const buffer=await read(folder+item.file,item.sha256);
        return decodePolicy(controller,buffer,manifest);
      }));
    }
    const engine=substeps===1?probe:await createProbe(new Uint8Array(bytes),{substeps});
    try{
      const result=evaluate(engine,fixture,controller,models,true,false,timed);
      const modelHashes=(manifest.models[controller]??[]).map(m=>m.sha256);
      return {...result,geometry,modelHashes,modelSha256:manifest.modelSha256};
    }finally{if(engine!==probe)engine.dispose();}
  };
}
