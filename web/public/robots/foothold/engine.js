import {binary} from "./resources.js";
import {request,run} from "./simulate.js";

export function replay(data,makeSpec=request){
  let worker,serial=0,local=false;
  const pending=new Map(),cache=new Map();
  function stop(){
    worker?.terminate();worker=null;
    for(const {fail} of pending.values())fail(new Error("No worker"));
    pending.clear();
  }
  function dispatch(spec,rigs){
    if(!worker){
      worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
      worker.onerror=e=>{e.preventDefault();stop();};
      worker.onmessage=({data:{id,error,results}})=>{
        const item=pending.get(id);
        if(!item)return;
        pending.delete(id);
        if(error)item.fail(new Error(error));
        else item.ok(results);
      };
    }
    return new Promise((ok,fail)=>{
      const id=++serial;
      pending.set(id,{ok,fail});
      worker.postMessage({id,spec,rigs});
    });
  }
  async function evaluate(spec){
    const rigs=Object.fromEntries(await Promise.all(spec.map(async item=>[item.file,await binary(data,item)])));
    if(!local){
      try{return await dispatch(spec,rigs);}
      catch{local=true;stop();}
    }
    return run(spec,rigs);
  }
  return v=>{
    const spec=makeSpec(data,v);
    const key=JSON.stringify(spec.map(({site,us,k,feedbackUs,observe})=>[site,us,k,feedbackUs,observe,v.d]));
    if(!cache.has(key)){
      while(cache.size>=6)cache.delete(cache.keys().next().value);
      cache.set(key,evaluate(spec).catch(e=>{cache.delete(key);throw e;}));
    }
    return cache.get(key);
  };
}
