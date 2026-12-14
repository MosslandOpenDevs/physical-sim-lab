// Recreate every learned action directly from the released wrist windows.
// Primary controls are reused in the sensor-freeze case only.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {asset,folder,manifest,models,checkPredictions} from "./fr3-step-files.js";
import {parseResults} from "./public/lab/probe/results.js";
import {evaluationFixtures,group,learned,modelKey,passes,scenarios,seeds,study} from "./public/lab/step/protocol.js";
import {buildStudy,checkAnalysis,idOf,indexOf,paired,variant} from "./public/lab/step/analysis.js";
import {predict} from "./public/lab/step/policy.js";

const grid=evaluationFixtures();
const info=JSON.parse(asset("evaluation.json"));
const raw=asset("evaluation.bin",info.files["evaluation.bin"]);
assert.equal(raw.length,2*1024*150*4);
const cases=String(asset("grid.csv",info.files["grid.csv"])).trim().split("\n");
assert.equal(cases.length,1025);
for(const [i,f] of grid.entries()){
  assert.equal(indexOf(f),i);
  assert.equal(cases[i+1],[i,f.clearanceMm,f.timeMs,f.dxMm,f.dyMm].join(","));
}
function context(f,config){
  const offset=(indexOf(f)+(config.us===250?0:1024))*150;
  const input=new Float32Array(151);
  for(let j=0;j<150;j++){
    const k=config.frozen&&j>=120?114+j%6:j;
    input[j]=raw.readFloatLE(4*(offset+k));
  }
  input[150]=f.clearanceMm;
  return input;
}

const totals={held:0,entries:0,actions:0};
const tables={},files={},groups={};
const training=checkPredictions();
for(const [name,config] of Object.entries(scenarios)){
  const bytes=asset(config.file);
  files[config.file]=sha(bytes);
  const rows=tables[name]=parseResults(String(bytes));
  const map=groups[name]=group(name,rows,tables.clean);
  for(const r of rows){
    assert.equal(r.steps,passes(r.controller));
    assert.equal(r.triggerTime,940*.002);
    assert.equal(r.outcome,r.held?"Held":r.seated?"Late":r.depthMm<24?"Shallow":"Interference");
    assert.equal(r.seated,r.depthMm>=24&&r.marginMm!==null&&r.marginMm>=0);
    assert.ok(!r.held||r.seated);
    assert.ok(Math.abs(r.errorMm-Math.hypot(r.dxMm+r.shiftX,r.dyMm+r.shiftY))<1e-10);
    if(r.steps){
      const pred=predict(models.get(modelKey(r.controller,r.seed)),r.controller,context(r,config));
      assert.deepEqual(pred,[r.shiftX,r.shiftY]);
      totals.actions++;
    }else assert.deepEqual([r.shiftX,r.shiftY],r.controller==="Repeat"?[0,0]:[-r.dxMm,-r.dyMm]);
    totals.entries++;
    if(r.held)totals.held++;
  }
  assert.equal(map.size,17408);
}
assert.equal(totals.entries,50176);
assert.equal(totals.actions,46080);
const layers=checkAnalysis(buildStudy(groups));
const differences={};
for(const [name,tables] of Object.entries(layers)){
  console.log(name);
  const get=(c,seed)=>tables[idOf(variant(c,seed))];
  for(const c of ["Repeat",...learned,"Oracle"]){
    const versions=(passes(c)?seeds:[null]).map(s=>get(c,s));
    console.log(c,versions.map(r=>r.held).join(" / "),"   mean error",
      versions.map(r=>r.errorMm.mean.toFixed(4)).join(" / "),"  p95 force",
      versions.map(r=>r.peakN.p95.toFixed(2)).join(" / "));
  }
  differences[name]={};
  for(const [a,b] of [["Flow1","Flow16"],["Flow1","Mean"],["Mean","Aligned"],["Regressor","Mean"],["Regressor","Flow16"]]){
    const count=seeds.map(s=>paired(get(a,s).codes,get(b,s).codes));
    console.log(a,b,JSON.stringify(count));
    differences[name][a+"_"+b]=count;
  }
  if(name!=="clean")for(const c of learned){
    const changed=seeds.map(s=>paired(layers.clean[idOf(variant(c,s))].codes,get(c,s).codes));
    differences[name]["clean_"+c]=changed;
    console.log("clean vs",name,c,JSON.stringify(changed));
  }
}
const report={study,modelSha256:manifest.modelSha256,modelsSha256:sha(asset("models.json")),
  evaluationSha256:sha(asset("evaluation.json")),training,totals,files,layers,differences};
const text=JSON.stringify(report)+"\n";
if(process.argv.includes("--verify"))assert.equal(String(asset("report.json")),text);
else writeFileSync(new URL("report.json",folder),text);
console.log(JSON.stringify({training,totals,files}));
