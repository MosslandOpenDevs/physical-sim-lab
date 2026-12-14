// node web/score-fr3-wrist.js commands.json results.csv [full|tail|middle|long] [--preview]
import assert from "node:assert/strict";
import {readFileSync,statSync,writeFileSync} from "node:fs";
import {parseEntry,preview,all,exportRows,scoreRow,maxBytes} from "./public/lab/wrist/entry.js";
import {cases,fromFile} from "./public/lab/wrist/protocol.js";
import {tableStats} from "./public/lab/step/analysis.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {model,windows} from "./fr3-wrist-files.js";
import {sha} from "./fr3-weights.js";

const [path,output,...opts]=process.argv.slice(2);
const flags=new Set(opts.filter(s=>s.startsWith("--")));
const choices=opts.filter(s=>!s.startsWith("--"));
const reference=flags.has("--ridge"),record=flags.has("--record"),verify=flags.has("--verify");
if(!path||!output||!output.endsWith(".csv")||path===output||choices.length>1||
   choices.some(s=>!Object.hasOwn(cases,s))||[...flags].some(f=>!["--preview","--record","--verify","--ridge"].includes(f)))
  throw new Error("Use commands.json results.csv [full|tail|middle|long] [--preview] [--record] [--verify]");
if(statSync(path).size>maxBytes)throw new Error("File over 1 MiB");
const data=readFileSync(path),commands=parseEntry(data);
if(reference){
  assert.equal(sha(data),sha(readFileSync(new URL("./public/lab/wrist/data/ridge.json",import.meta.url))));
}
const indices=flags.has("--preview")?preview:all;
const arm=await createProbe(model,{substeps:8});
const rows=[];
try{
  for(const scenario of choices.length?choices:Object.keys(cases)){
    const group=[];
    for(const i of indices){
      const {row,run}=scoreRow(arm,scenario,i,commands[scenario][i],record,reference?"Ridge":"Local");
      assert.deepEqual(run.input,fromFile(windows,i,scenario));
      if(record){
        assert.equal(run.trace.length,2001);
        assert.equal(run.trace.at(-1).seated,row.seated);
        assert.equal(run.trace.slice(1900).every(t=>t.seated),row.held);
      }
      group.push(row);
    }
    console.log(JSON.stringify({scenario,...tableStats(group)}));
    rows.push(...group);
  }
}finally{arm.dispose();}
const csv=exportRows(rows);
if(verify)assert.ok(csv===readFileSync(output,"utf8"),"Command results differ from the specified output");
else writeFileSync(output,csv,{flag:"wx"});
console.log(JSON.stringify({inputSha256:sha(data),verify,rows:rows.length,outputSha256:sha(csv)}));
