import {createHash} from "node:crypto";
import {lstat,readdir,readFile,writeFile} from "node:fs/promises";
import {createReach} from "./public/robots/reach/physics.js";
import {protocol,references,validateEntry} from "./public/robots/insertion/challenge.js";

const directory=new URL("./fr3-entries/",import.meta.url);
const bytes=await readFile(new URL("./public/robots/assets/fr3-post.mjb",import.meta.url));
const files=(await readdir(directory)).filter(file=>file.endsWith(".json")).sort();
if (files.length>100) throw new Error("This board supports up to 100 submissions");
const inputs=references.map((entry,index)=>({id:`ref:${index}`,entry}));
for (const file of files) {
  if (!/^[a-z0-9][a-z0-9_-]{0,39}\.json$/.test(file)) throw new Error("Invalid filename: "+file);
  const path=new URL(file,directory);
  const stat=await lstat(path);
  if (!stat.isFile()||stat.size>4096) throw new Error("Expected a regular JSON file of at most 4 KiB: "+file);
  try {
    inputs.push({id:file.slice(0,-5),entry:validateEntry(JSON.parse(await readFile(path,"utf8")))});
  } catch (error) {throw new Error(file+": "+error.message,{cause:error});}
}
const solver=await createReach(bytes);
let results;
try {
  results=inputs.map(input=>{
    const {samples,outcome,minClearance}=solver.planInsertion(protocol.defaultOffset,input.entry).detour;
    return {...input,outcome,clearanceMm:Number((minClearance*1000).toFixed(4)),
      stopTime:Number(((samples.length-1)*protocol.duration/protocol.samples).toFixed(3)),rank:null};
  });
} finally {solver.dispose();}
results.sort((a,b)=>Number(b.outcome==="Seated")-Number(a.outcome==="Seated")||b.clearanceMm-a.clearanceMm||a.id.localeCompare(b.id));
let rank=null,previous=null;
for (const [index,result] of results.entries()) {
  if (result.outcome!=="Seated") break;
  if (result.clearanceMm!==previous) rank=index+1;
  result.rank=rank;
  previous=result.clearanceMm;
}
const json=JSON.stringify({protocol,modelSha256:createHash("sha256").update(bytes).digest("hex"),results},null,2)+"\n";
if (process.argv[2]) await writeFile(process.argv[2],json);
else process.stdout.write(json);
