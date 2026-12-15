import {key,poses,modelSha256} from "./protocol.js";
import {trial} from "./trial.js";
import {hash} from "./integrity.js";

let model;
self.onmessage=async({data:{bytes,entry,index,record}})=>{
  try{
    if(bytes){
      if(await hash(bytes)!==modelSha256)throw new Error("Unexpected model");
      model=bytes;
    }
    if(!model||!Number.isInteger(index)||!poses[index])throw new Error("Missing task");
    const {row,trace}=await trial(model,entry,poses[index],record);
    if(key(row)!==index)throw new Error("Mismatched pose");
    const buffers=trace?[trace.qpos,trace.velocity,trace.feet,trace.tilt,trace.stable].map(x=>x.buffer):[];
    self.postMessage({row,trace},buffers);
  }catch(error){self.postMessage({error:error.message});}
};
