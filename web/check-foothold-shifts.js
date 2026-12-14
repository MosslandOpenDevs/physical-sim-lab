// Independent height sampling and inference for every displacement and seed.
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";
import {asset,folder,json,buffer,sampling,studyData as data} from "./foothold-files.js";
import {checkScores,applyModel,shiftedScan,rowIndex} from "./public/robots/foothold/registration.js";
import {study,nSites,summary,pitches,seeds} from "./public/robots/foothold/protocol.js";

const report=json("registration.json"),matrix=asset("registration.bin",report.dataSha256);
checkScores(report,sha(asset("report.json")));
assert.equal(matrix.byteLength,report.count*4);
assert.equal(report.count,582300);
assert.equal(sha(asset("registration.csv")),report.tableSha256);
assert.equal(report.flagsSha256,sha(asset("flags.bin")));
const label=data.positions.map((p,i)=>summary(data,2000,3,i)[0]/48);
const audit={study,registrationSha256:sha(asset("registration.json")),count:0,maxAbs:0,maxBrierDiff:0,results:{}};
for(const pitch of pitches){
  const trained=seeds.map(seed=>{
    const name="Pitch"+pitch+"-"+seed,spec=sampling.weights[name];
    const check=audit.results[name]={count:0,maxAbs:0};
    return {seed,name,check,apply:applyModel(name,sampling,buffer(asset(spec.file,spec.sha256)))};
  });
  for(const [dx,dy] of report.offsetsMm){
    const g=data.positions.map(p=>shiftedScan(data.terrains[p.terrain],p,pitch,dx,dy));
    for(const {seed,name,check,apply} of trained){
      const j=rowIndex(pitch,seed,dx,dy),score=report.scores[j];
      let brier=0,mae=0,maxError=-1,site=null;
      for(const [i,patch] of g.entries()){
        const guess=apply(patch),reference=matrix.readFloatLE(4*(j*nSites+i));
        if(!dx&&!dy)assert.equal(reference,data.predictions[name][i]);
        const y=label[i],delta=Math.abs(guess-reference);
        if(!(delta<1e-4))throw new Error([name,i,dx,dy,guess,reference].join(","));
        const error=Math.abs(reference-y);
        brier+=y*(1-reference)**2+(1-y)*reference**2;
        mae+=error;
        if(error>maxError){maxError=error;site=i;}
        check.maxAbs=Math.max(check.maxAbs,delta);check.count++;
      }
      const err=Math.abs(brier/nSites-score.brier);
      assert.ok(err<1e-12&&Math.abs(mae/nSites-score.mae)<1e-12);
      assert.equal(score.site,site);
      assert.equal(score.absoluteError,maxError);
      audit.maxBrierDiff=Math.max(err,audit.maxBrierDiff);
      audit.count+=g.length;
    }
  }
  console.log(pitch,audit.count);
}
for(const stats of Object.values(audit.results))audit.maxAbs=Math.max(audit.maxAbs,stats.maxAbs);
assert.equal(audit.count,report.count);
if(process.argv.includes("--verify")){
  const reference=json("registration-checks.json");
  assert.equal(reference.registrationSha256,audit.registrationSha256);
  assert.equal(reference.count,audit.count);
  for(const [name,row] of Object.entries(audit.results)){
    assert.equal(row.count,reference.results[name].count);
    assert.ok(Math.abs(row.maxAbs-reference.results[name].maxAbs)<1e-8);
  }
}else writeFileSync(new URL("registration-checks.json",folder),JSON.stringify(audit,null,2)+"\n");
console.log(audit.count,audit.maxAbs,audit.maxBrierDiff);
