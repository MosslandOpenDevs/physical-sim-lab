import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { evaluateBoard } from "./run-g1-board.js";
import { protocol, references, validateEntry } from "./public/robots/g1/challenge.js";

test("G1 entries accept bounded data-only controller settings",()=>{
  assert.deepEqual(validateEntry(references[0]),references[0]);
  assert.throws(()=>validateEntry({...references[0],score:0}));
  assert.throws(()=>validateEntry({...references[0],scale:[1,1,1,1,1,1.51]}));
  assert.throws(()=>validateEntry({...references[0],offset:[0,0,0,0,0,NaN]}));
  assert.throws(()=>validateEntry({...references[0],name:"   "}));
});

test("G1 board scores a PR entry under the fixed protocol and excludes falls from ranking",async()=>{
  const directory=await mkdtemp(join(tmpdir(),"g1-entries-"));
  try {
    const entry={...references[0],name:"PR entry"};
    await writeFile(join(directory,"preview.json"),JSON.stringify(entry));
    const url=pathToFileURL(directory+sep);
    const board=await evaluateBoard(url);
    assert.equal(board.protocol.command,1);
    assert.equal(board.protocol.duration,protocol.duration);
    assert.match(board.modelSha256,/^[a-f0-9]{64}$/);
    assert.match(board.policySha256,/^[a-f0-9]{64}$/);
    const [reduced,preview,baseline,fall]=board.results;
    assert.deepEqual(board.results.map(row=>row.rank),[1,2,2,null]);
    assert.equal(preview.source,"submission");
    assert.deepEqual(preview.entry,entry);
    assert.equal(preview.rmse,baseline.rmse);
    assert.ok(Math.abs(baseline.rmse-0.100138)<0.001);
    assert.equal(reduced.outcome,"upright");
    assert.ok(reduced.rmse<baseline.rmse);
    assert.equal(fall.outcome,"fall");
    assert.ok(fall.fallTime>0&&fall.fallTime<protocol.duration);
    assert.ok(Number.isFinite(fall.rmse));
    await writeFile(join(directory,"invalid.json"),JSON.stringify({...entry,offset:[0]}));
    await assert.rejects(evaluateBoard(url),/invalid.json: offset/);
  } finally {await rm(directory,{recursive:true,force:true});}
});
