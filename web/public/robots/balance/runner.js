import {key,reference} from "./protocol.js";

// Discard outdated requests before they reach the simulator. Playback uses
// only measured 2 ms frames, whether cached or freshly computed.
export function createRunner({diagnostics=false}={}){
  const cache=new Map();
  let worker,job,geometry,generation=0;
  try{
    worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
    worker.onmessage=({data})=>{
      if(job?.id!==data.id)return;
      if(data.error)job.reject(new Error(data.error));else job.resolve(data);
      job=null;
    };
    worker.onerror=event=>{
      event.preventDefault();
      worker.terminate();
      worker=null;
      job?.reject(new Error("Worker unavailable"));
      job=null;
    };
  }catch{worker=null;}
  async function calculate(fixture,id){
    if(worker){
      try{
        return await new Promise((resolve,reject)=>{
          job={resolve,reject,id};
          worker.postMessage({id,fixture,diagnostics,withGeometry:!geometry});
        });
      }catch(error){if(worker)throw error;}
    }
    const {simulate}=await import("./engine.js");
    return simulate(fixture,!geometry,diagnostics);
  }
  let queue=Promise.resolve();
  return function request(a,b){
    const id=++generation;
    async function run(){
      const found=[];
      for(const row of [a,b,reference]){
        if(id!==generation)return;
        const name=key(row);
        if(!cache.has(name)){
          const result=await calculate(row,id);
          geometry??=result.geometry;
          cache.set(name,result.run);
          if(cache.size>6)cache.delete(cache.keys().next().value);
        }
        const entry=cache.get(name);
        cache.delete(name);
        cache.set(name,entry);
        found.push(entry);
      }
      return id===generation?{a:found[0],b:found[1],reference:found[2],geometry}:undefined;
    }
    queue=queue.then(run,run);
    return queue;
  };
}
