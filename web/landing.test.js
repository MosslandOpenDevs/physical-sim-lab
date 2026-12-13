import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { evaluateBoard } from "./run-landing-board.js";
import { validateEntry } from "./public/robots/landing/challenge.js";

test("the same launch produces ranked passes and explicit failures",async()=>{
  const {protocol,results}=await evaluateBoard();
  assert.equal(protocol.height,0.40);
  assert.equal(protocol.rollDeg,8);
  assert.equal(results.find(row=>row.entry.name==="Damped PD").score,0.31);
  assert.equal(results.find(row=>row.entry.name==="Reference PD").score,0.33);
  assert.ok(results.filter(row=>row.failure).every(row=>row.score===null&&row.rank===null));
});

test("the registry evaluates submitted data and rejects unexpected fields",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"landing-entry-"));
  try {
    const entry={name:"Test participant",kp:[42,42,42],kd:[3,3,3],offset:[0,0,0]};
    await writeFile(join(dir,"test.json"),JSON.stringify(entry));
    const board=await evaluateBoard(pathToFileURL(dir+"/"));
    const result=board.results.find(row=>row.id==="test");
    assert.equal(result.source,"submission");
    assert.equal(result.score,0.31);
    assert.equal(result.rank,1);
    assert.throws(()=>validateEntry({...entry,override:"unexpected"}));
    assert.throws(()=>validateEntry({...entry,kp:[101,1,1]}));
    await writeFile(join(dir,"test.json"),'{"score":0}');
    await assert.rejects(evaluateBoard(pathToFileURL(dir+"/")),/test\.json/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
