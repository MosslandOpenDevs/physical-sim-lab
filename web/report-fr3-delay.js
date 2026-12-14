// Post hoc end-of-window scan. Only the two networks trained with simulated
// outages are compared. The 0, 50 and 80 ms trials belong to the first study.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {folder,asset,networks,manifest,windows} from "./fr3-wrist-files.js";
import {parseResults} from "./public/lab/probe/results.js";
import {study,augmented,added,trained,delayFile,delayKey,grid,fromFile,seeds} from "./public/lab/wrist/protocol.js";
import {id,resultsFor,changes} from "./public/lab/wrist/analysis.js";
const entries=trained.filter(p=>augmented.includes(p.method));
const report={study,modelSha256:manifest.modelSha256,mainSha256:sha(asset("report.json")),
  modelsSha256:sha(asset("models.json")),runs:0,sources:{},layers:{},paired:{}};
for(const ms of added){
  const path=delayFile(ms),signal=delayKey(ms);
  const bytes=asset(path);
  report.sources[path]=sha(bytes);
  const rows=parseResults(String(bytes));
  assert.equal(rows.length,6144);
  const grouped=entries.map(()=>[]);
  for(const [i,fixture] of grid.entries()){
    const x=fromFile(windows,i,signal);
    for(const [j,p] of entries.entries()){
      const r=rows[6*i+j];
      for(const [key,expected] of Object.entries(fixture))assert.equal(r[key],expected);
      assert.equal(r.controller,p.method);
      assert.equal(r.seed,p.seed);
      assert.deepEqual(networks.get(id(p))(x).command,[r.shiftX,r.shiftY]);
      grouped[j].push(r);
    }
  }
  const layers=report.layers[signal]={};
  entries.forEach((player,j)=>{layers[id(player)]=resultsFor(grouped[j]);});
  report.paired[signal]=seeds.map(seed=>({seed,...changes(report.layers,signal,...augmented,seed)}));
  console.log(ms,entries.map(p=>layers[id(p)].held));
  report.runs+=rows.length;
}
assert.equal(report.runs,61440);
const encoded=JSON.stringify(report)+"\n";
if(process.argv.includes("--verify"))assert.ok(encoded===String(asset("duration.json")),"Different delay study");
else writeFileSync(new URL("duration.json",folder),encoded);
console.log(sha(encoded));
