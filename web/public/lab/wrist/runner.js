import {players,replaced} from "./view.js";
import {id} from "./analysis.js";

const abort=()=>new DOMException("Cancelled","AbortError");
export const identity=info=>({model:info.meta.modelSha256,models:info.hashes["models.json"]});

// Scoring gets a separate, terminable worker. A single core fallback yields
// between records, so cancelling a long local score stays possible.
function task(){
  let worker,local,current,cancelled=false;
  try{
    worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
    worker.onmessage=({data})=>{
      if(!current)return;
      if(data.total){current.progress?.(data.done,data.total);return;}
      if(data.error)current.reject(new Error(data.error));
      else current.resolve(data.result);
      current=null;
    };
    worker.onerror=event=>{
      event.preventDefault();worker?.terminate();worker=null;
      current?.reject(new Error("Worker unavailable"));current=null;
    };
  }catch{worker=null;}
  async function request(data,progress){
    if(cancelled)throw abort();
    if(worker){
      try{
        return await new Promise((resolve,reject)=>{
          current={resolve,reject,progress};worker.postMessage(data);
        });
      }catch(error){if(worker||cancelled)throw error;}
    }
    if(!local)local=(await import("./engine.js")).engine();
    if(cancelled)throw abort();
    try{
      return await local.run(data,async(done,total)=>{
        progress?.(done,total);
        await new Promise(resolve=>setTimeout(resolve,0));
        if(cancelled)throw abort();
      });
    }finally{if(cancelled)local.dispose();}
  }
  return {request,stop(){
    cancelled=true;
    worker?.terminate();worker=null;
    current?.reject(abort());current=null;
  }};
}
export function compare(){
  const sim=task(),cache=new Map();
  let generation=0,queue=Promise.resolve();
  return (v,info,actions)=>{
    const ticket=++generation;
    async function load(){
      const result=[];
      for(const [i,p] of players(v).entries()){
        if(ticket!==generation)return null;
        const restore=replaced(v,i),key=[v.index,v.s,id(p),restore,actions[i]].join("/");
        if(!cache.has(key))cache.set(key,await sim.request({info,player:p,index:v.index,command:actions[i],restore}));
        const r=cache.get(key);
        cache.delete(key);cache.set(key,r);
        if(cache.size>4)cache.delete(cache.keys().next().value);
        result.push(r);
      }
      return ticket===generation?result:null;
    }
    queue=queue.then(load,load);
    return queue;
  };
}
export function score(scenario,commands,mode,info,progress){
  const scorer=task();
  const result=scorer.request({score:mode,scenario,commands,info},progress).finally(scorer.stop);
  return {result,cancel:scorer.stop};
}
