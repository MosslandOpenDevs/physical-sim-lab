// Rebuild paired hold counts and the browser's 64-cell preview from the trial logs.
import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {folder,asset,manifest,windowInfo,checkModels,networks,windows} from "./fr3-wrist-files.js";
import {sha} from "./fr3-weights.js";
import {study,cases,grid,trained,signature,fromFile} from "./public/lab/wrist/protocol.js";
import {parseEntry,inputs,preview} from "./public/lab/wrist/entry.js";
import {matched,readLayers,resultsFor,id} from "./public/lab/wrist/analysis.js";
import {parseResults} from "./public/lab/probe/results.js";

const sources={};
function source(name){
  const buf=asset(name);
  sources[name]=sha(buf);
  return buf;
}
const example=parseEntry(source("ridge.json"));
const ridge=parseResults(String(source("ridge.csv")));
assert.equal(ridge.length,4096);
const pools=source("pooling.bin");
const info=JSON.parse(source("pooling.json"));
assert.equal(info.sha256,sources["pooling.bin"]);
assert.equal(info.evaluationSha256,windowInfo.files["evaluation.bin"]);
assert.equal(info.modelsSha256,sha(asset("models.json")));
const layers={};
let pos=0;
for(const [j,s] of Object.keys(cases).entries()){
  const rows=parseResults(String(source(s+".csv")));
  assert.equal(rows.length,12288);
  const group=layers[s]={};
  const base=ridge.slice(j*1024,(j+1)*1024);
  const pool=trained.map(()=>[]);
  for(const [i,f] of grid.entries()){
    const reference=base[i];
    assert.equal(reference.start,cases[s].start);
    assert.equal(reference.length,cases[s].length);
    assert.equal(reference.index,i);
    assert.equal(reference.controller,"Ridge");
    assert.deepEqual([reference.shiftX,reference.shiftY],example[s][i]);
    const x=fromFile(windows,i,s);
    for(const [k,{method,seed}] of trained.entries()){
      const row=rows[i*12+k];
      assert.equal(row.controller,method);
      assert.equal(row.seed,seed);
      for(const key of Object.keys(f)){
        assert.equal(f[key],row[key]);
        assert.equal(f[key],reference[key]);
      }
      const result=networks.get(signature(method,seed))(x);
      assert.deepEqual(result.command,[row.shiftX,row.shiftY]);
      if(result.pooling)for(const w of result.pooling){
        assert.equal(Math.fround(w),pools.readFloatLE(pos));pos+=4;
      }
      pool[k].push(row);
    }
  }
  trained.forEach((player,k)=>{group[id(player)]=resultsFor(pool[k]);});
  group.Ridge=resultsFor(base);
  console.log(s,Object.fromEntries(Object.entries(group).map(([key,r])=>[key,r.held])));
}
assert.equal(pos,pools.length);
const report={study,modelSha256:manifest.modelSha256,modelsSha256:info.modelsSha256,
  inputs,validation:checkModels(),sources,fixtures:1024,runs:49152,ridgeRuns:4096,preview,
  layers,paired:matched(layers)};
readLayers(report);
const data=JSON.stringify(report)+"\n";
if(process.argv.includes("--verify"))assert.ok(String(asset("report.json"))===data,"Study report changed");
else writeFileSync(new URL("report.json",folder),data);
console.log(sha(data));
