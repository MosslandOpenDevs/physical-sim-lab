import {keyOf} from "./results.js";

export function createRunner(timed=false){
  let worker,sequence=0,local;
  const pending=new Map(),recent=new Map();
  try{
    worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
    worker.onmessage=({data:{id,error,result}})=>{
      const task=pending.get(id);
      pending.delete(id);
      if(error)task.reject(new Error(error));
      else task.resolve(result);
    };
    worker.onerror=event=>{
      event.preventDefault();
      worker.terminate();
      worker=null;
      for(const task of pending.values())task.reject(new Error("Module worker unavailable"));
      pending.clear();
    };
  }catch{worker=null;}
  async function calculate(request){
    if(worker){
      try{
        return await new Promise((resolve,reject)=>{
          const id=++sequence;
          pending.set(id,{resolve,reject});
          worker.postMessage({id,request,timed});
        });
      }catch(error){
        if(worker)throw error;
      }
    }
    const run=await (local??=import("./engine.js").then(m=>m.engine(timed)));
    return run(request);
  }
  return (fixture,controller,substeps=1)=>{
    const key=[keyOf(fixture),controller,substeps].join("/");
    let job=recent.get(key);
    if(job)recent.delete(key);
    else job=calculate({fixture,controller,substeps}).catch(error=>{
      if(recent.get(key)===job)recent.delete(key);
      throw error;
    });
    recent.set(key,job);
    if(recent.size>4)recent.delete(recent.keys().next().value);
    return job;
  };
}
