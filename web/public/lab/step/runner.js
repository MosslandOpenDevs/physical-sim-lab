import {players,fix} from "./selection.js";
import {keyOf} from "./analysis.js";

// One outstanding simulation per worker. Discard obsolete requests before
// loading another model. Reuse up to four completed, measured trajectories.
export function runner(){
  let worker,current,local,version=0;
  const cache=new Map();
  try{
    worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
    worker.onmessage=({data})=>{
      if(data.progress){current.progress?.(data.progress);return;}
      if(data.error)current.reject(new Error(data.error));
      else current.resolve(data.result);
      current=null;
    };
    worker.onerror=event=>{
      event.preventDefault();worker.terminate();worker=null;
      current?.reject(new Error("Worker unavailable"));current=null;
    };
  }catch{worker=null;}
  async function calculate(payload,progress){
    if(worker){
      try{
        return await new Promise((resolve,reject)=>{current={resolve,reject,progress};worker.postMessage(payload);});
      }catch(error){if(worker)throw error;}
    }
    const run=await (local??=import("./engine.js").then(m=>m.engine()));
    return run(payload,async(done,total)=>{
      progress?.(done/total);
      await new Promise(resolve=>setTimeout(resolve,0));
    });
  }
  let work=Promise.resolve();
  const enqueue=task=>work=work.then(task,task);
  return {
    pair(v,hash){
      const generation=++version;
      return enqueue(async()=>{
        const out=[];
        for(const player of players(v)){
          if(version!==generation)return;
          const key=v.index+"/"+keyOf(player.scenario,player);
          if(!cache.has(key))cache.set(key,await calculate({player,fixture:fix(v),hash}));
          const run=cache.get(key);
          cache.delete(key);cache.set(key,run);
          if(cache.size>4)cache.delete(cache.keys().next().value);
          out.push(run);
        }
        return generation===version?out:null;
      });
    },
    time(hash,seed,packets,progress){return enqueue(()=>calculate({hash,benchmarkSeed:seed,packets},progress));},
  };
}
