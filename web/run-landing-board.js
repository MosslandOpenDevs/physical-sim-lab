import { createHash } from "node:crypto";
import { lstat, readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createLanding, protocol, references, validateEntry } from "./public/robots/landing/challenge.js";

const defaultDir=new URL("./landing-entries/",import.meta.url);
const modelUrl=new URL("./public/robots/assets/go2.mjb",import.meta.url);
const namePattern=/^[a-z0-9][a-z0-9_-]{0,39}\.json$/;

export async function evaluateBoard(directory=defaultDir) {
  const bytes=await readFile(modelUrl);
  const filenames=(await readdir(directory)).filter(file=>file.endsWith(".json")).sort();
  if (filenames.length>100) throw new Error("This board supports up to 100 submissions");
  const inputs=references.map((entry,index)=>({id:"reference-"+index,source:"reference",entry}));
  for (const filename of filenames) {
    if (!namePattern.test(filename)) throw new Error("Invalid submission filename: "+filename);
    const path=new URL(filename,directory);
    const file=await lstat(path);
    if (!file.isFile() || file.size>4096) throw new Error("Expected a regular JSON file of at most 4 KiB: "+filename);
    try {
      const entry=validateEntry(JSON.parse(await readFile(path,"utf8")));
      inputs.push({id:filename.slice(0,-5),source:"submission",entry});
    } catch(error) { throw new Error(filename+": "+error.message,{cause:error}); }
  }
  const results=[];
  for (const row of inputs) {
    const run=await createLanding(bytes,row.entry);
    try {
      run.advanceTo(protocol.duration);
      const {score,failure}=run.metrics();
      results.push({...row,score,failure});
    } finally {run.dispose();}
  }
  results.sort((a,b)=>(a.score??Infinity)<(b.score??Infinity)?-1
    :(a.score??Infinity)>(b.score??Infinity)?1:a.id.localeCompare(b.id));
  let previous=null, ranking=0;
  let successes=0;
  for (const result of results) {
    if (result.score===null) {result.rank=null;continue;}
    successes++;
    if (result.score!==previous) ranking=successes;
    result.rank=ranking;
    previous=result.score;
  }
  return {protocol,engine:"MuJoCo 4.1.0 WASM",
    modelSha256:createHash("sha256").update(bytes).digest("hex"),results};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const result=await evaluateBoard();
  const json=JSON.stringify(result,null,2)+"\n";
  if (process.argv[2]) await writeFile(process.argv[2],json);
  else process.stdout.write(json);
}
