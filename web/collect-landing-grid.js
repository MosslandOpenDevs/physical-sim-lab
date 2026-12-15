// Regenerate the two baselines and the unranked worked example in a clean directory.
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {poses,presets,csv,modelSha256,statistics,preview,key,readTable} from "./public/robots/landing-grid/protocol.js";
import {trial} from "./public/robots/landing-grid/trial.js";
import {columns,readGrid} from "./public/robots/landing/probes.js";

if(!process.argv[2])throw new Error("Pass a new directory for the generated CSV files");
const dir=resolve(process.argv[2]);
await mkdir(dir);
const read=name=>readFile(new URL("./public/robots/"+name,import.meta.url));
const bytes=await read("assets/go2.mjb");
const hash=b=>createHash("sha256").update(b).digest("hex");
assert.equal(hash(bytes),modelSha256);
const expected=readGrid(String(await read("landing/recovery.csv")));
for(const [id,entry] of Object.entries(presets)){
  const rows=[], start=performance.now();
  for(const pose of poses){
    const {row}=await trial(bytes,entry,pose);
    if(id!=="example"){
      const old=expected.get(row.baseCm+"/"+row.rollDeg)[+(id==="damped")];
      for(const k of columns)if(k!=="controller")assert.equal(row[k],old[k],id+" "+key(pose)+" "+k);
    }
    rows.push(row);
  }
  const text=csv(rows);
  assert.equal(csv(readTable(text).values()),text);
  await writeFile(join(dir,id+".csv"),text,{flag:"wx"});
  console.log(id,hash(text),statistics(rows),statistics(preview.map(p=>rows[key(p)])),(performance.now()-start)/1000);
}
