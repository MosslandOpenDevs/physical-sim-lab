import {key,reference} from "./protocol.js";

// Discard outdated requests before they reach the simulator. Playback uses
// only measured 2 ms frames, whether cached or freshly computed.
// onProgress(side,share) reports each walk while it runs. A caller that shows
// both walks first can ask for the no-push reference afterwards.
export function createRunner({diagnostics=false,onProgress}={}){
  const cache=new Map();
  let worker,job,geometry,generation=0;
  try{
    worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
    worker.onmessage=({data})=>{
      if(job?.id!==data.id)return;
      if(data.progress!==undefined){job.report(data.progress);return;}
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
  async function calculate(fixture,id,report){
    if(worker){
      try{
        return await new Promise((resolve,reject)=>{
          job={resolve,reject,id,report};
          worker.postMessage({id,fixture,diagnostics,withGeometry:!geometry});
        });
      }catch(error){if(worker)throw error;}
    }
    const {simulate}=await import("./engine.js");
    return simulate(fixture,!geometry,diagnostics);
  }
  let queue=Promise.resolve();
  return function request(a,b,{baseline=true}={}){
    const id=++generation;
    async function run(){
      const found=[];
      for(const [side,row] of [a,b,...(baseline?[reference]:[])].entries()){
        if(id!==generation)return;
        const report=share=>{if(id===generation)onProgress?.(side,share);};
        const name=key(row);
        if(!cache.has(name)){
          report(0);
          const result=await calculate(row,id,report);
          geometry??=result.geometry;
          cache.set(name,result.run);
          if(cache.size>6)cache.delete(cache.keys().next().value);
        }
        const entry=cache.get(name);
        cache.delete(name);
        cache.set(name,entry);
        found.push(entry);
        report(1);
      }
      return id===generation?{a:found[0],b:found[1],reference:found[2],geometry}:undefined;
    }
    queue=queue.then(run,run);
    return queue;
  };
}
