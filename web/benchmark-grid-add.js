// Compare a new submission against an independent clean rebuild.
import {compile} from "./run-landing-grid.js";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import assert from "node:assert/strict";
import {presets} from "./public/robots/landing-grid/protocol.js";

import {buildFresh} from "./grid-batch.js";
const [folder,size,parallel="1"]=process.argv.slice(2);
const workers=Number(parallel);
assert(Number.isInteger(workers)&&workers>=1&&workers<=12);
const n=Number(size);
assert(folder&&[1,10,50].includes(n),"Pass an unused external directory and 1, 10 or 50");
const root=resolve(folder),dir=join(root,"inputs"),cache=join(root,"cache");
assert(!root.startsWith(resolve(import.meta.dirname,"..")+"/"));
await mkdir(root);
await mkdir(dir);
const add=(i,kp)=>writeFile(join(dir,i+".json"),JSON.stringify({
  ...presets.reference,name:"Test "+i,kp:[kp,34,34],
}));
for(let i=1;i<=n;i++)await add(i,30+i/4+.125);
const runs=[];
async function run(mode,count,cold=false){
  const output=join(root,mode);
  const start=performance.now();
  const fresh=workers>1&&(cold||mode==="initial");
  const store=cold?(fresh?join(root,"clean-cache"):undefined):cache;
  if(fresh)await buildFresh(dir,store,workers);
  const {events,board}=await compile({dir,output,cache:store});
  const seconds=+((performance.now()-start)/1000).toFixed(3);
  assert.equal(events.filter(e=>e.action==="compute").length,fresh?0:count);
  runs.push({mode,seconds,freshEvaluations:fresh?count:0,events});
  return {board,hashes:await readFile(join(output,"SHA256SUMS"),"utf8")};
}
await run("initial",n+3);
await add(n+1,41.0625);
const updated=await run("incremental",1);
assert.equal(updated.board.results.length,n+3);
assert.deepEqual(await run("clean",n+4,true),updated);
const added=updated.board.results.find(r=>r.id==="entry-"+(n+1));
await writeFile(join(cache,added.record+".json"),"truncated");
assert.deepEqual(await run("repaired",1),updated);
await add(n+2,41.0625);
const duplicate=await run("duplicate",0);
const twin=duplicate.board.results.find(r=>r.id==="entry-"+(n+2));
assert.equal(twin.sha256,added.sha256);
assert.equal(twin.rank,added.rank);
const {fingerprint,runtime}=updated.board;
await writeFile(join(root,"report.json"),JSON.stringify({n,workers,fingerprint,runtime,runs,hashes:updated.hashes},null,2)+"\n");
console.log(runs.map(({mode,seconds})=>({mode,seconds})));
