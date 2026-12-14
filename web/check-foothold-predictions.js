// These scores use browser-compatible arithmetic and independent height queries.
// Run from the repository root after scripts/report_g1_foothold.py.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {folder,asset,buffer,report,studyData as data,predictions,models,sampling} from "./foothold-files.js";
import {features,predictor} from "./public/robots/foothold/predict.js";
import {offset,pitches,study,nSites} from "./public/robots/foothold/protocol.js";

const checked={study,reportSha256:sha(asset("report.json")),fits:{},validation:0,placements:0};
const grids=Object.fromEntries(pitches.map(pitch=>[pitch,data.positions.map(point=>offset(data,point.index,pitch))]));
for(const name of report.methods){
  const family=name.startsWith("Pitch")?sampling:models;
  const spec=family.weights[name];
  const pitch=spec?.pitch??40;
  let apply;
  const result=checked.fits[name]={maxAbs:0,rms:0};
  if(name==="Prior")apply=()=>models.prior;
  else if(name==="Coverage")apply=values=>values.slice(0,28).filter(z=>z>=-.03).length/28;
  else{
    apply=predictor(name,family,buffer(asset(spec.file,spec.sha256)));
    const inputs=spec.pitch?family.inputs[pitch]:family;
    assert.equal(inputs.validationInputs.length,16);
    result.validationMaxAbs=Math.max(...inputs.validationInputs.map((x,i)=>Math.abs(apply(x)-spec.examples[i])));
    assert.ok(result.validationMaxAbs<.0001,name+" prediction mismatch");
    checked.validation+=inputs.validationInputs.length;
  }
  for(const [i,scan] of grids[pitch].entries()){
    const probability=apply(features(name,scan)),delta=Math.abs(probability-predictions[name][i]);
    assert.ok(probability>=0&&probability<=1&&delta<.0001,name+" at "+i+" delta "+delta);
    result.maxAbs=Math.max(result.maxAbs,delta);
    result.rms+=delta**2;
    checked.placements++;
  }
  result.rms=Math.sqrt(result.rms/nSites);
  console.log(name,result.maxAbs);
}
assert.equal(checked.validation,256);
assert.equal(checked.placements,46584);
const body=JSON.stringify(checked,null,2)+"\n";
if(process.argv.includes("--verify")){
  const prior=JSON.parse(asset("inference.json"));
  assert.equal(prior.reportSha256,checked.reportSha256);
  assert.equal(prior.placements,checked.placements);
  for(const [name,row] of Object.entries(checked.fits))for(const [k,n] of Object.entries(row))
    assert.ok(Math.abs(n-prior.fits[name][k])<1e-8,"Different "+name+" "+k);
}else writeFileSync(new URL("inference.json",folder),body);
console.log(JSON.stringify({placements:checked.placements,validation:checked.validation,sha256:sha(body)}));
