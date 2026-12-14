// Build the small browser index from complete native runs. Only fall times
// go into the index. Full precision metrics and the control trial stay in CSV.
import {readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {root,sha256} from "./g1-balance-files.js";
import {key,reference,parse} from "./public/robots/balance/protocol.js";

const read=name=>readFile(new URL(name,root),"utf8");
const meta=JSON.parse(await read("protocol.json"));
const original=await read("sweep.csv");
assert.equal(sha256(original),meta.sha256);
const world=[...parse(original).values()];
const us=[2000,1000,500,250];
const columns=["durationMs","phaseMs","directionDeg","impulseNs","fallTime","rmse","minHeight","distance","drift"];
function decode(table){
  const [header,...data]=table.trimEnd().split("\n");
  assert.equal(header,columns.join(","));
  assert.equal(data.length,1+world.length);
  return data.map((line,i)=>{
    const fields=line.split(",");
    assert.equal(fields.length,columns.length);
    const row=Object.fromEntries(fields.map((v,j)=>{
      const name=columns[j];
      if(v===""&&name==="fallTime")return [name,null];
      assert.ok(v!==""&&Number.isFinite(Number(v)));
      return [name,Number(v)];
    }));
    assert.equal(key(row),key(i===0?reference:world[i-1]));
    assert.equal(row.fallTime!==null,row.minHeight<meta.settings.fallHeight);
    return row;
  });
}

const fallen=row=>row.fallTime!==null;
function compare(base,next){
  const result={bothFell:0,newFalls:0,avoided:0,bothUpright:0};
  for(let i=0;i<next.length;i++){
    const before=fallen(base[i]),after=fallen(next[i]);
    result[before?(after?"bothFell":"avoided"):(after?"newFalls":"bothUpright")]++;
  }
  result.changed=result.avoided+result.newFalls;
  const abs=(k,i)=>Math.abs(base[i][k]-next[i][k]);
  const paired=base.map((row,i)=>fallen(row)&&fallen(next[i])?abs("fallTime",i):null).filter(v=>v!==null);
  result.maxFallTimeDifferenceS=paired.length?Math.max(...paired):null;
  for(const k of ["distance","drift","rmse","minHeight"]){
    const differences=next.map((_,i)=>abs(k,i)).sort((a,b)=>a-b);
    const n=differences.length;
    result[k]={median:(differences[n/2-1]+differences[n/2])/2,p95:differences[Math.ceil(n*.95)-1],
      max:differences.at(-1),overCent: differences.filter(x=>x>.01).length};
  }
  return result;
}
const feedback=await read("feedback.json");
const report={
  sha256:meta.sha256,feedbackSha256:sha256(feedback),
  rows:world.length,units:"ms",tables:[],
};
let last=world;
for(const step of us){
  const file="native/dt-"+step+"us.csv";
  const input=await read(file);
  const [control,...rows]=decode(input);
  assert.ok(!fallen(control));
  const metrics={
    us:step,file,sha256:sha256(input),control,
    falls:rows.filter(fallen).length,vsPrevious:compare(last,rows),vsBrowser:compare(world,rows),
  };
  const fallMs=rows.map(row=>row.fallTime===null?null:Math.round(row.fallTime*1000));
  assert.ok(fallMs.every(n=>n===null||n>0&&n<=8000&&n%2===0));
  report.tables.push({...metrics,fallMs});
  console.log(JSON.stringify(metrics));
  last=rows;
}
const text=JSON.stringify(report)+"\n";
if(process.argv.includes("--verify"))assert.equal(await read("resolution.json"),text);
else await writeFile(new URL("resolution.json",root),text);
