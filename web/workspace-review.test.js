import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {setup,root} from "./g1-balance-files.js";
import {parse} from "./public/robots/balance/protocol.js";
import {capture,compare,reference,scenarios,names,evaluate,verifyReceipt} from "./public/robots/workspace/review.js";

test("G1 fee checks reproduce two simulations and reject modified receipts",async()=>{
  const rows=parse(await readFile(new URL("sweep.csv",root),"utf8"));
  const engine=await setup();
  try{
    const pair=[0,50].map(p=>rows.get("100/"+p+"/247.5/24"));
    const runs=pair.map(row=>({...engine.run(row,{record:true,diagnostics:true}),engine:"MuJoCo WASM "+engine.mujoco.mj_versionString()}));
    const evidence=capture(runs,pair);
    for(const scenario of scenarios.job){
      const result=await evaluate(evidence,"job",scenario);
      assert.equal(result.record.points,scenario==="clean"?100:0,JSON.stringify(result.record.issues));
      assert.ok(await verifyReceipt(result,evidence,"job"));
      result.record.points++;
      assert.equal(await verifyReceipt(result,evidence,"job"),false);
    }
    assert.equal(await verifyReceipt(null,evidence,"job"),false);
    assert.deepEqual(compare(evidence.data,[false,true]),["sweep"]);
    assert.deepEqual(compare(null,[]),["environment","sweep","missing"]);
    const trial=structuredClone(reference);
    trial.B.samples[2][0]=0.01;
    assert.deepEqual(compare(trial,[true,true]),[]);
    trial.B.samples[2][0]=0.01001;
    trial.A.samples[0][2]+=0.000011;
    assert.deepEqual(compare(trial,[true,true]),["height","load"]);
  }finally{engine.dispose();}
});
test("G1 archive verifies both copies for every required record",async()=>{
  const evidence={data:reference,matches:[true,true]};
  for(const target of names)for(const scenario of scenarios.archive){
    const before=await evaluate(evidence,"archive",scenario,target);
    assert.equal(before.record.approved,scenario==="clean");
    const after=await evaluate(evidence,"archive",scenario,target,true);
    assert.equal(after.record.recovered,["missing","changed"].includes(scenario));
    assert.equal(after.record.approved,["clean","missing","changed"].includes(scenario));
    assert.ok(await verifyReceipt(after,evidence,"archive"));
    assert.equal(await verifyReceipt(after,evidence,"job"),false);
    after.record.files.A=null;
    assert.equal(await verifyReceipt(after,evidence,"archive"),false);
  }
});

import {makeBundle,parseBundle,inspectBundle,errorsAt} from "./public/robots/workspace/review.js";

test("local bundles reject malformed, duplicate, ambiguous or oversized inputs",()=>{
  const raw=JSON.stringify(makeBundle());
  for(const text of ["",null,"{}",raw.slice(0,-1),raw.replace('"format"', '"format":"invalid","format"'),
    raw.replace('"format"', '"__proto__":{},"format"'),raw.replace("247.5","247.5000000000000001"),
    raw.replace('"B":','"unknown":'),raw.replace("247.5","[".repeat(15)+"0"+"]".repeat(15)),
    raw+" ".repeat(65536),raw.replace("g1-bundle-v1","g1-bundle-v2")]){
    assert.throws(()=>parseBundle(text));
  }
  assert.deepEqual(parseBundle(JSON.stringify(makeBundle(),null,2)),makeBundle());
});
test("restore verified records only and recheck the exported snapshot",async()=>{
  const bundle=makeBundle();
  delete bundle.original.A;
  bundle.original.protocol.schema="v0";
  bundle.original.terms.code="unknown";
  bundle.backup.terms.code="unknown";
  bundle.backup.B.samples[0]=[];
  const first=await inspectBundle(JSON.stringify(bundle),true);
  assert.deepEqual(first.restored,["protocol","A"]);
  assert.equal(first.approved,false);
  assert.equal(first.bundle.original.terms.code,"unknown");
  assert.equal(first.after[3].primary,"intact");
  assert.equal(first.after[3].secondary,"changed");
  assert.equal((await inspectBundle(JSON.stringify(first.bundle))).approved,false);
  const noOriginal=await inspectBundle(JSON.stringify({format:bundle.format,backup:reference}),true);
  assert.equal(noOriginal.approved,true);
  assert.equal(noOriginal.restored.length,4);
  assert.equal((await inspectBundle(JSON.stringify({format:bundle.format}),true)).approved,false);
  assert.deepEqual(errorsAt(reference,2),{load:0,height:0});
  assert.ok(Number.isNaN(errorsAt({},2).load));
});
