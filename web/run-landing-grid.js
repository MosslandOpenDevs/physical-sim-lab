// The official job only reads controller parameters. Never import submission files.
import {createHash} from "node:crypto";
import {mkdir,lstat,readFile,readdir,writeFile,rename} from "node:fs/promises";
import {join,resolve,dirname} from "node:path";
import {pathToFileURL,fileURLToPath} from "node:url";
import {parseArgs} from "node:util";
import {modelSha256,poses,presets,readEntry,validFilename,readTable,csv,rank,statistics,
  rules,signature} from "./public/robots/landing-grid/protocol.js";
import {trial} from "./public/robots/landing-grid/trial.js";

const web=dirname(fileURLToPath(import.meta.url));
const robots=join(web,"public/robots");
const fixtures=join(robots,"landing-grid/data");
const sum=data=>createHash("sha256").update(data).digest("hex");
const json=value=>JSON.stringify(value,null,2)+"\n";
const sourceFiles=[
  "public/robots/physics.js","public/robots/landing/challenge.js",
  "public/robots/landing/probes.js","public/robots/landing-grid/protocol.js",
  "public/robots/landing-grid/trial.js","run-landing-grid.js",
  "node_modules/@mujoco/mujoco/mujoco.js","node_modules/@mujoco/mujoco/mujoco.wasm",
];
export async function environment(){
  const bytes=await readFile(join(robots,"assets/go2.mjb"));
  if(sum(bytes)!==modelSha256)throw new Error("Unexpected Go2 model");
  const sources={};
  for(const name of sourceFiles)sources[name]=sum(await readFile(join(web,name)));
  const engine=JSON.parse(await readFile(join(web,"node_modules/@mujoco/mujoco/package.json"))).version;
  if(engine!=="4.1.0")throw new Error("Unexpected engine");
  const runtime={engine:"MuJoCo "+engine+" WASM",node:process.version,
    platform:process.platform,arch:process.arch,sources};
  const fingerprint=sum(json({rules,runtime}));
  return {bytes,runtime,fingerprint};
}

export async function entries(dir){
  const names=(await readdir(dir)).filter(file=>file!=="README.md").sort();
  if(names.length>100)throw new Error("At most 100 entries in this track");
  const inputs=[];
  for(const file of names){
    if(!validFilename(file))throw new Error("Use <lowercase-handle>.json");
    const path=join(dir,file);
    const stat=await lstat(path);
    if(!stat.isFile()||stat.size>4096)throw new Error("Expected a regular file of at most 4 KiB");
    const raw=await readFile(path);
    let entry;
    try{entry=readEntry(raw);}catch(error){throw new Error(file+": invalid entry",{cause:error});}
    const handle=file.slice(0,-5);
    inputs.push({id:"entry-"+handle,handle,source:"submission",entry,inputSha256:sum(raw)});
  }
  return inputs;
}

export async function evaluate(bytes,entry){
  const rows=[];
  for(const pose of poses)rows.push((await trial(bytes,entry,pose)).row);
  return csv(rows);
}

// Only use records from a trusted local cache. Cache keys include the model,
// engine, evaluator, host runtime and nine control numbers. Names never affect motion.
export async function lookup(folder,key){
  if(!folder)return;
  try{
    const {id,sha256,text}=JSON.parse(await readFile(join(folder,key+".json"),"utf8"));
    if(id!==key||sum(text)!==sha256||csv(readTable(text).values())!==text)return;
    return text;
  }catch{return;}
}
async function remember(folder,key,text){
  const name=join(folder,key+".json"),temp=name+"."+process.pid+".tmp";
  await writeFile(temp,JSON.stringify({id:key,sha256:sum(text),text}));
  await rename(temp,name);
}
export async function compile({output,dir=join(web,"landing-grid-entries"),cache,local=false,
  data=fixtures,log=console.error}){
  if(!output)throw new Error("Pass --output <new directory>");
  const {bytes,runtime,fingerprint}=await environment();
  const inputs=Object.entries(presets).map(([id,entry])=>({
    id,entry,source:id==="example"?"tutorial":"reference",inputSha256:sum(json(entry)),
  }));
  if(!local)inputs.push(...await entries(dir));
  await mkdir(output,{recursive:true});
  if(cache)await mkdir(cache,{recursive:true});
  const records=new Map(),results=[],events=[];
  let example;
  for(const input of inputs){
    const start=performance.now();
    const {id,entry,source}=input;
    const record=sum(fingerprint+" "+signature(entry));
    const reference=source!=="submission"?await readFile(join(data,id+".csv"),"utf8"):null;
    let text=local?reference:records.get(record)??await lookup(cache,record);
    const action=local?"fixture":text?"reuse":"compute";
    if(!text){
      text=await evaluate(bytes,entry);
      if(cache)await remember(cache,record,text);
    }
    const table=readTable(text);
    if(csv(table.values())!==text)throw new Error("Non-canonical record");
    if(reference&&text!==reference)throw new Error("Reference changed: "+id);
    records.set(record,text);
    const summary={...input,...statistics(table.values()),record,
      file:id+".csv",sha256:sum(text)};
    if(source==="tutorial")example=summary;
    else results.push(summary);
    if(resolve(output)!==resolve(data)||!reference)await writeFile(join(output,summary.file),text);
    const event={id,action,seconds:+((performance.now()-start)/1000).toFixed(3)};
    log(event);events.push(event);
  }
  const board={rules,mode:local?"reference":"evaluated",fingerprint,runtime,results:rank(results),example};
  await writeFile(join(output,"board.json"),json(board));
  await writeFile(join(output,"SHA256SUMS"),[...[...results,example].map(r=>r.sha256+"  "+r.file),
    sum(json(board))+"  board.json"].join("\n")+"\n");
  return {board,events};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const {values}=parseArgs({options:{output:{type:"string"},dir:{type:"string"},cache:{type:"string"},
    local:{type:"boolean"},summary:{type:"string"}}});
  const {board,events}=await compile(values);
  if(values.summary)await writeFile(values.summary,json({fingerprint:board.fingerprint,events}));
  console.log("Go2 grid · "+board.rules.id+" · "+board.mode);
  for(const r of board.results)console.log(r.id,r.rank??"—",r.passes+"/780",r.p90Ms??"—");
}
