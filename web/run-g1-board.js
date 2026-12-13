import { createHash } from "node:crypto";
import { lstat, readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import { createWalker } from "./public/robots/g1/physics.js";
import { protocol, references, validateEntry } from "./public/robots/g1/challenge.js";

const entriesDir=new URL("./g1-entries/",import.meta.url);
const assets=new URL("./public/robots/g1/",import.meta.url);
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");

export async function evaluateBoard(directory=entriesDir) {
  const [filenames,compressed,policy]=await Promise.all([
    readdir(directory),readFile(new URL("g1.mjb.gz",assets)),readFile(new URL("policy.f32",assets)),
  ]);
  const files=filenames.filter(file=>file.endsWith(".json")).sort();
  if (files.length>100) throw new Error("This board supports up to 100 submissions");
  const inputs=references.map((entry,index)=>({id:`ref:${index}`,source:"reference",entry}));
  for (const file of files) {
    if (!/^[a-z0-9][a-z0-9_-]{0,39}\.json$/.test(file)) throw new Error("Invalid submission filename: "+file);
    const url=new URL(file,directory);
    const stat=await lstat(url);
    if (!stat.isFile()||stat.size>4096) throw new Error("Expected a regular JSON file of at most 4 KiB: "+file);
    try {
      const entry=validateEntry(JSON.parse(await readFile(url,"utf8")));
      inputs.push({id:file.slice(0,-5),source:"submission",entry});
    } catch (error) {throw new Error(file+": "+error.message,{cause:error});}
  }

  const bytes=gunzipSync(compressed);
  const weights=new Float32Array(policy.buffer.slice(policy.byteOffset,policy.byteOffset+policy.byteLength));
  const run=await createWalker(bytes,weights);
  const results=[];
  try {
    for (const input of inputs) {
      run.reset(protocol.command,input.entry);
      run.advanceTo(protocol.duration);
      const {rmse,fallTime,unstable}=run.metrics();
      const score=unstable||!Number.isFinite(rmse)?null:Number(rmse.toFixed(protocol.scoreDecimals));
      results.push({...input,rmse:score,fallTime,outcome:unstable?"unstable":fallTime!==null?"fall":"upright",rank:null});
    }
  } finally {run.dispose();}
  results.sort((a,b)=>Number(a.outcome!=="upright")-Number(b.outcome!=="upright")||
    (a.rmse??Infinity)-(b.rmse??Infinity)||a.id.localeCompare(b.id,"en"));
  let previous=null, rank=null;
  for (const [index,result] of results.entries()) {
    if (result.outcome!=="upright") break;
    if (result.rmse!==previous) rank=index+1;
    result.rank=rank;
    previous=result.rmse;
  }
  return {protocol,engine:"MuJoCo 4.1.0 WASM",
    modelSha256:sha256(bytes),policySha256:sha256(policy),results};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const json=JSON.stringify(await evaluateBoard(),null,2)+"\n";
  if (process.argv[2]) await writeFile(process.argv[2],json);
  else process.stdout.write(json);
}
