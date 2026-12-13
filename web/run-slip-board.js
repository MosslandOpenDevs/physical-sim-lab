import {createHash} from "node:crypto";
import {lstat,readdir,readFile,writeFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {assetName,baseline,cases,reference,validateEntry} from "./public/robots/slip/challenge.js";
import {createSlip,duration} from "./public/robots/slip/model.js";

const directory=new URL("./slip-entries/",import.meta.url);
const assets=new URL("./public/robots/g1/",import.meta.url);
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const models=new Map();
for (const name of new Set(cases.map(assetName))) models.set(name,gunzipSync(await readFile(new URL(name,assets))));
const raw=await readFile(new URL("policy.f32",assets));
const weights=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const inputs=[baseline,reference].map((entry,index)=>({id:`ref:${index}`,entry}));
const files=(await readdir(directory)).filter(file=>file.endsWith(".json")).sort();
if (files.length>30) throw new Error("This board supports up to 30 submissions");
for (const file of files) {
  if (!/^[a-z0-9][a-z0-9_-]{0,39}\.json$/.test(file)) throw new Error("Invalid filename: "+file);
  const path=new URL(file,directory);
  const stat=await lstat(path);
  if (!stat.isFile()||stat.size>4096) throw new Error("Expected a regular JSON file of at most 4 KiB: "+file);
  inputs.push({id:file.slice(0,-5),entry:validateEntry(JSON.parse(await readFile(path,"utf8")))});
}
const results=[];
for (const input of inputs) {
  const trials=[];
  for (const course of cases) {
    const run=await createSlip(models.get(assetName(course)),weights,true,{...course,...input.entry});
    try {
      run.advanceTo(duration);
      const {enter,exit,fallTime,unstable}=run.metrics();
      trials.push({id:course.id,fallTime,exit,transit:exit===null?null:Number((exit-enter).toFixed(2)),
        outcome:unstable?"Unstable":fallTime!==null?"Fall":exit===null?"Timeout":"Clear"});
    } finally {run.dispose();}
  }
  const passed=trials.filter(trial=>trial.outcome==="Clear");
  const falls=trials.filter(trial=>trial.fallTime!==null).length;
  const mean=passed.length?Number((passed.reduce((sum,t)=>sum+t.transit,0)/passed.length).toFixed(3)):null;
  const worst=trials.find(trial=>trial.outcome==="Fall")??trials.find(trial=>trial.outcome!=="Clear")??
    passed.reduce((a,b)=>a.transit>=b.transit?a:b);
  results.push({...input,trials,clears:passed.length,falls,mean,worst:worst.id});
}
const compare=(a,b)=>b.clears-a.clears||a.falls-b.falls||(a.mean??Infinity)-(b.mean??Infinity)||0;
results.sort((a,b)=>compare(a,b)||a.id.localeCompare(b.id));
for (const [i,row] of results.entries()) row.rank=i&&compare(row,results[i-1])===0?results[i-1].rank:i+1;
const json=JSON.stringify({cases,modelSha256:Object.fromEntries([...models].map(([name,bytes])=>[name,hash(bytes)])),
  policySha256:hash(raw),duration,results},null,2)+"\n";
if (process.argv[2]) await writeFile(process.argv[2],json);
else process.stdout.write(json);
