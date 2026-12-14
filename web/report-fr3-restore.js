// Exploratory intervention. Choose one sample of five to replace while
// holding all four other stale values unchanged. Use the original float32
// pooling weights to choose the time, never the post-intervention scores.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {folder,asset,networks,manifest,windows} from "./fr3-wrist-files.js";
import {parseResults} from "./public/lab/probe/results.js";
import {paired} from "./public/lab/step/analysis.js";
import {study,restored,restoreFile,trained,temporal,grid,fromFile} from "./public/lab/wrist/protocol.js";
import {id,resultsFor} from "./public/lab/wrist/analysis.js";
const entries=trained.filter(p=>temporal(p.method));
const report={study,modelSha256:manifest.modelSha256,mainSha256:sha(asset("report.json")),
  modelsSha256:sha(asset("models.json")),runs:0,sources:{},layers:{},strategies:{}};
const pool=JSON.parse(asset("pooling.json")),p=asset("pooling.bin",pool.sha256);
const base=JSON.parse(asset("report.json"));
assert.equal(base.sources["pooling.bin"],pool.sha256);
assert.deepEqual(pool.channels,entries);
assert.deepEqual(pool.shape,[4,1024,6,25]);
const tail=pool.scenarios.indexOf("tail");
assert.equal(tail,1);
for(const at of restored){
  const path=restoreFile(at),bytes=asset(path);
  report.sources[path]=sha(bytes);
  const rows=parseResults(String(bytes));
  assert.equal(rows.length,6144);
  const grouped=entries.map(()=>[]);
  for(const [i,fixture] of grid.entries()){
    const x=fromFile(windows,i,"tail");
    x.set(fromFile(windows,i,"full").slice(at*6,at*6+6),at*6);
    for(const [j,p] of entries.entries()){
      const r=rows[6*i+j];
      for(const [key,expected] of Object.entries(fixture))assert.equal(r[key],expected);
      assert.equal(r.controller,p.method);
      assert.equal(r.seed,p.seed);
      assert.deepEqual(networks.get(id(p))(x).command,[r.shiftX,r.shiftY]);
      grouped[j].push(r);
    }
  }
  const layers=report.layers[at]={};
  entries.forEach((player,j)=>{
    const name=id(player),stats=resultsFor(grouped[j]);
    const [neither,lost,gained,both]=paired(base.layers.tail[name].codes,stats.codes);
    layers[name]={...stats,neither,lost,gained,both};
  });
  report.runs+=rows.length;
}
assert.equal(report.runs,30720);
for(const [j,player] of entries.entries()){
  const name=id(player),original=base.layers.tail[name],scores=restored.map(k=>report.layers[k][name]);
  const strategy={original:original.held,first:scores[0].held,last:scores.at(-1).held,
    uniform:scores.reduce((s,r)=>s+r.held,0)/5,largest:0,upper:0,lower:0,choice:"",codes:""};
  for(let i=0;i<1024;i++){
    const start=25*(6*(tail*1024+i)+j);
    const weights=restored.map(k=>p.readFloatLE(4*(start+k)));
    const selected=weights.indexOf(Math.max(...weights));
    strategy.choice+=selected;
    strategy.codes+=scores[selected].codes[i];
    const holds=scores.map(s=>Number(s.codes[i]==="H"));
    strategy.largest+=holds[selected];
    strategy.lower+=Math.min(...holds);
    strategy.upper+=Math.max(...holds);
  }
  const [neither,lost,gained,both]=paired(original.codes,strategy.codes);
  report.strategies[name]={...strategy,neither,lost,gained,both};
  console.log(name,JSON.stringify({...strategy,choice:undefined,codes:undefined}),scores.map(r=>r.held).join(","));
}
const encoded=JSON.stringify(report)+"\n";
if(process.argv.includes("--verify"))assert.ok(encoded===String(asset("restore.json")),"Different restoration results");
else writeFileSync(new URL("restore.json",folder),encoded);
console.log(sha(encoded));
