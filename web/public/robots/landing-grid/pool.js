import {key,ordered,poses,preview,checkRow,signature} from "./protocol.js";

// A worker receives a single pose at a time. Terminate rather than waiting
// for a queue of stale runs when the controller changes.
export class Solver {
  constructor(bytes){
    this.bytes=bytes;
  }
  solve(index,entry,record=false){
    if(this.pending)throw new Error("Worker already in use");
    return new Promise((resolve,reject)=>{
      const first=!this.worker;
      if(first)this.worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
      const worker=this.worker;
      this.pending=reject;
      worker.onerror=event=>{
        event.preventDefault();
        this.close(new Error(event.message||"Worker unavailable"));
      };
      worker.onmessage=({data})=>{
        if(worker!==this.worker)return;
        this.pending=null;
        if(data.error)return reject(new Error(data.error));
        try{
          if(key(checkRow(data.row))!==index||!!data.trace!==record)throw new Error("Unexpected result");
          resolve(data);
        }catch(error){reject(error);}
      };
      worker.postMessage({bytes:first?this.bytes:undefined,entry,index,record});
    });
  }
  close(error=new DOMException("Cancelled","AbortError")){
    this.worker?.terminate();
    this.worker=null;
    this.pending?.(error);
    this.pending=null;
  }
}

export class Sweep {
  constructor(makeSolver){
    this.makeSolver=makeSolver;
    this.rows=new Map();
    this.id=null;
  }
  clear(){
    this.cancel();
    this.rows.clear();
    this.id=null;
  }
  cancel(){
    this.task?.solvers.forEach(worker=>worker.close());
    this.task=null;
  }
  async run(entry,full,progress,concurrency=1){
    const snapshot=structuredClone(entry),id=signature(snapshot);
    if(this.task)throw new Error("Sweep already running");
    if(this.id!==id)this.clear();
    this.id=id;
    const target=full?ordered:preview;
    const todo=target.filter(p=>!this.rows.has(key(p)));
    const task={solvers:[],target:target.length};
    this.task=task;
    const next=async()=>{
      const solver=this.makeSolver();
      task.solvers.push(solver);
      while(todo.length&&task===this.task){
        const index=key(todo.shift());
        const {row}=await solver.solve(index,snapshot);
        if(this.task!==task)return;
        if(key(row)!==index||this.rows.has(index))throw new Error("Unexpected grid slot");
        this.rows.set(index,row);
        progress(row);
      }
    };
    try{
      await Promise.all(Array.from({length:Math.min(todo.length,Math.max(1,Math.min(2,concurrency)))},next));
      if(this.task!==task)return false;
      if(!target.every(p=>this.rows.has(key(p))))throw new Error("Incomplete run");
      return true;
    }catch(error){
      if(this.task!==task||error.name==="AbortError")return false;
      throw error;
    }finally{
      if(this.task===task)this.cancel();
    }
  }
  get complete(){return this.rows.size===poses.length;}
  sorted(){
    if(!this.complete)throw new Error("Run all 780 poses first");
    return poses.map(p=>this.rows.get(key(p)));
  }
}
