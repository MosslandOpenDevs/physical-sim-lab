import {assetName,cases,trialSummary,validateEntry} from "./challenge.js";
import {createSlip,duration} from "./model.js";

async function resource(file){
  const response=await fetch("../g1/"+file);
  if(!response.ok)throw new Error("Unavailable model");
  if(!file.endsWith(".gz"))return response.arrayBuffer();
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
self.onmessage=async({data})=>{
  try{
    const entry=validateEntry(data),weights=new Float32Array(await resource("policy.f32"));
    const trials=[];
    // Keep one uncompressed model at a time.
    for(const name of new Set(cases.map(assetName))){
      const model=new Uint8Array(await resource(name));
      for(const course of cases.filter(c=>assetName(c)===name)){
        const run=await createSlip(model,weights,true,{...course,...entry});
        try{
          run.advanceTo(duration);
          trials.push(trialSummary(course,run.metrics()));
        }finally{run.dispose();}
      }
    }
    self.postMessage({trials:cases.map(c=>trials.find(row=>row.id===c.id))});
  }catch{self.postMessage({error:true});}
};
