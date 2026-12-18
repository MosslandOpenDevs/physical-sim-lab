// Benchmark-only worker pool. Each worker evaluates complete controllers in order.
import {Worker,isMainThread,parentPort,workerData} from "node:worker_threads";
import {mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {entries,environment,evaluate} from "./run-landing-grid.js";
import {presets,signature} from "./public/robots/landing-grid/protocol.js";

const sum=text=>createHash("sha256").update(text).digest("hex");
if(!isMainThread){
  const {bytes,fingerprint}=await environment();
  for(const entry of workerData.jobs){
    const id=sum(fingerprint+" "+signature(entry));
    const text=await evaluate(bytes,entry);
    await writeFile(join(workerData.folder,id+".json"),JSON.stringify({id,text,sha256:sum(text)}),{flag:"wx"});
    parentPort.postMessage(entry.name);
  }
}

export async function buildFresh(dir,folder,workers){
  await mkdir(folder);
  const jobs=[...Object.values(presets),...(await entries(dir)).map(r=>r.entry)];
  const groups=Array.from({length:workers},()=>[]);
  jobs.forEach((entry,i)=>groups[i%workers].push(entry));
  let completed=0;
  await Promise.all(groups.filter(group=>group.length).map(group=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{jobs:group,folder}});
    worker.on("message",name=>console.log(++completed,jobs.length,name));
    worker.on("error",reject);
    worker.on("exit",code=>code?reject(new Error("Worker failed "+code)):resolve());
  })));
  assertCount(completed,jobs.length);
}
function assertCount(actual,expected){
  if(actual!==expected)throw new Error("Incomplete fresh run");
}
