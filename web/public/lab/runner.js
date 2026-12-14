// Keep a small working set of recent trials. Only the worker holds live physics objects.
export function createRunner(bytes){
  const pending=new Map(),cache=new Map();
  let worker,next=0;
  try{
    worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
    worker.onmessage=({data:{id,error,result}})=>{
      const job=pending.get(id);
      pending.delete(id);
      if(error)job.reject(new Error(error));
      else job.resolve(result);
    };
    worker.onerror=event=>{
      event.preventDefault();
      worker.terminate();
      worker=null;
      for(const job of pending.values()) job.reject(new Error("Worker unavailable"));
      pending.clear();
    };
  }catch{worker=null;}
  async function calculate(selection,weights){
    if(worker){
      try{
        return await new Promise((resolve,reject)=>{
          const id=++next;
          pending.set(id,{resolve,reject});
          worker.postMessage({id,selection,weights,bytes:id===1?bytes:undefined});
        });
      }catch(error){
        if(worker)throw error;
      }
    }
    const {simulate}=await import("./simulate.js");
    return simulate(bytes,selection,weights);
  }
  return (selection,weights)=>{
    const key=JSON.stringify(selection);
    let promise=cache.get(key);
    if(promise)cache.delete(key);
    else promise=calculate({...selection},weights).catch(error=>{cache.delete(key);throw error;});
    cache.set(key,promise);
    if(cache.size>4)cache.delete(cache.keys().next().value);
    return promise;
  };
}
