// Optional offline cost study. Synthetic controllers never enter a submission directory.
import {compile} from "./run-landing-grid.js";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import assert from "node:assert/strict";
import {presets} from "./public/robots/landing-grid/protocol.js";

if(!process.argv[2])throw new Error("Pass a new directory outside the repository");
const root=resolve(process.argv[2]);
if(root.startsWith(import.meta.dirname+"/"))throw new Error("Keep temporary scores outside web/");
await mkdir(root);
const totals=[];
const write=async(dir,id,value)=>writeFile(join(dir,id+".json"),JSON.stringify({
  ...presets.reference,name:"Test "+id,kp:[value,34,34],
}));
for(const count of [1,10,50]){
  const base=join(root,String(count)),dir=join(base,"inputs"),cache=join(base,"cache");
  await mkdir(dir,{recursive:true});
  for(let i=1;i<=count;i++)await write(dir,i,30+i/4+.125);
  async function check(mode,expected,fresh=false){
    const start=performance.now();
    const output=join(base,mode);
    const {board,events}=await compile({dir,output,cache:fresh?undefined:cache,log:event=>console.log(count,mode,event)});
    const seconds=(performance.now()-start)/1000;
    assert.equal(events.filter(e=>e.action==="compute").length,expected);
    assert.equal(board.results.length,2+count);
    totals.push({count,mode,seconds,events,fingerprint:board.fingerprint});
    await writeFile(join(root,"timings.json"),JSON.stringify(totals,null,2)+"\n");
    return readFile(join(output,"SHA256SUMS"),"utf8");
  }
  const initial=await check("all",count+3);
  assert.equal(await check("unchanged",0),initial);
  if(count===1){
    assert.equal(await check("repeat-2",4,true),initial);
    assert.equal(await check("repeat-3",4,true),initial);
  }
  await write(dir,1,41.0625);
  const updated=await check("change-one",1);
  assert.notEqual(updated,initial);
  assert.equal(await check("unchanged-again",0),updated);
  await write(dir,1,30.375);
  assert.equal(await check("restore",0),initial);
}
console.log(totals.map(({count,mode,seconds})=>({count,mode,seconds})));
