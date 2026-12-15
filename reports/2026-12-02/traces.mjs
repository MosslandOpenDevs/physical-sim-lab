// Rebuild the localized Go2 measurements and the full G1 courses. Only fixed
// reference controllers and the built-in teaching example enter this archive.
import {readFile, writeFile, mkdir} from "node:fs/promises";
import {resolve, join} from "node:path";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import assert from "node:assert/strict";
import {comparison, traceCSV} from "../../web/public/robots/landing-grid/margins/trace.js";
import {modelSha256} from "../../web/public/robots/landing-grid/protocol.js";
import {protocol} from "../../web/public/robots/g1/challenge.js";
import {assetName, cases, baseline, reference, lateFall, trialSummary} from "../../web/public/robots/slip/challenge.js";
import {createSlip, duration} from "../../web/public/robots/slip/model.js";

if (process.argv.length!==4) throw Error("Usage: node traces.mjs SITE_OUTPUT NEW_TRACE_DIRECTORY");
const site=resolve(process.argv[2]), out=resolve(process.argv[3]);
const root=new URL("../../web/public/robots/",import.meta.url);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
await mkdir(out,{recursive:true});
async function emit(name,bytes){
  await writeFile(join(out,name),bytes,{flag:"wx"});
  console.log(name,sha(bytes));
}
const bytes=await readFile(new URL("assets/go2.mjb",root));
assert.equal(sha(bytes),modelSha256);
for (const [rollDeg,mode,name] of [[-31,"margin095","left"],[31,"margin099","right"]]){
  const trace=await comparison(bytes,{heightCm:40,rollDeg,id:"A",mode});
  assert.equal(trace.fixed.failure,null);
  assert.equal(trace.pair[1].row.failure,"Non-foot floor contact");
  await emit(name+".csv",traceCSV(trace));
}
const board=JSON.parse(await readFile(join(site,"robots/slip/leaderboard.json"),"utf8"));
assert.deepEqual(board.cases,cases);
assert.equal(protocol.step,.002);
assert.equal(protocol.fallHeight,.5);
assert.equal(duration,8);
const policy=await readFile(new URL("g1/policy.f32",root));
assert.equal(sha(policy),board.policySha256);
const weights=new Float32Array(policy.buffer.slice(policy.byteOffset,policy.byteOffset+policy.byteLength));
const rows=["profile,course,ms,travelM,baseM"];
const profiles=[];
for (const [code,id,entry] of [["fixed","ref:0",baseline],["shorter","ref:1",reference],["after","example:after",lateFall]]){
  const result=[...board.results,board.example].find(r=>r.id===id);
  assert.deepEqual(entry,result.entry);
  for(const course of cases){
    const name=assetName(course);
    const model=gunzipSync(await readFile(new URL("g1/"+name,root)));
    assert.equal(sha(model),board.modelSha256[name]);
    const walker=await createSlip(model,weights,true,{...course,...entry});
    try{
      // The course keeps its own 20 ms checkpoints even when we read height
      // every 2 ms. Keep up to the first fall, or to 8 s when upright.
      for(let ms=0;ms<=8000;ms+=2){
        walker.advanceTo(ms/1000);
        const m=walker.metrics();
        assert.equal(m.unstable,false);
        assert.equal(Math.round(1000*m.time),ms);
        rows.push([code,course.id,ms,m.distance,walker.data.qpos[2]].join(","));
        if(m.fallTime!==null)break;
      }
      walker.advanceTo(duration);
      assert.deepEqual(trialSummary(course,walker.metrics()),result.trials.find(t=>t.id===course.id));
    }finally{walker.dispose();}
  }
  profiles.push({code,id,entry,trials:result.trials});
}
const {policySha256,modelSha256:models}=board;
await emit("courses.json",JSON.stringify({cases,models,policySha256,profiles},null,2)+"\n");
await emit("courses.csv",rows.join("\n")+"\n");
