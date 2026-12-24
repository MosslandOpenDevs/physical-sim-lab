import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {setup,root} from "./g1-balance-files.js";
import {key,compareReplay,parse} from "./public/robots/balance/protocol.js";
import {fallMs,tick} from "./public/robots/balance/selection.js";
import {hull,pairs} from "./public/robots/workspace/pairs.js";
import {createRunner} from "./public/robots/balance/runner.js";

const rows=parse(await readFile(new URL("sweep.csv",root),"utf8"));
test("paired G1 table keeps timing, force and replay IDs aligned",async()=>{
  const csv=await readFile(new URL("../workspace/pairs.csv",root),"utf8");
  const lines=csv.trim().split("\n").slice(1);
  const list=pairs(rows);
  assert.equal(list.length,3840);
  assert.equal(lines.length,list.length);
  for(const [i,{a,b,change}] of list.entries()){
    assert.equal(key({...a,phaseMs:a.phaseMs+50}),key(b));
    const fields=lines[i].split(",");
    const url=new URL(fields.pop());
    assert.deepEqual(fields.join(","),[a.durationMs,a.directionDeg,a.impulseNs,a.phaseMs,b.phaseMs,fallMs(a),fallMs(b),change].join(","));
    assert.deepEqual(["width","angle","j","a"].map(k=>Number(url.searchParams.get(k))),[a.durationMs,a.directionDeg,a.impulseNs,a.phaseMs]);
  }
  for(const [width,avoided,added] of [[100,43,45],[200,32,38]]){
    const count=n=>list.filter(p=>p.change===n&&p.a.durationMs===width).length;
    assert.equal(count(-1),avoided);assert.equal(count(1),added);
  }
});
test("contact hull handles unloaded, collinear and double support",()=>{
  assert.deepEqual(hull([]),[]);
  assert.deepEqual(hull([[1,1],[2,2],[0,0]]),[[0,0],[2,2]]);
  assert.equal(hull([[0,0],[1,0],[1,1],[0,1],[.5,.5],[1,1]]).length,4);
});
test("diagnostics preserve the G1 summary and sample the pre-fall stance",async()=>{
  const e=await setup();
  try{
    for(const phase of [0,50]){
      const row=rows.get("100/"+phase+"/90/24");
      const seen=[];
      const r=e.run(row,{record:true,diagnostics:true,onProgress:share=>seen.push(share)});
      assert.equal(seen.length,25);
      assert.equal(seen.at(-1),1);
      assert(seen.every((share,i)=>!i||share>seen[i-1]));
      assert(compareReplay(r.summary,row));
      const i=tick(r,762);
      assert.equal(r.probe.contacts[i].length>0,phase===50);
      assert(Math.abs(r.probe.com[3*i+2]-(phase?.665:.521))<.001);
      assert(Math.abs(r.probe.torque[i]-(phase?39.4:80.1))<.1);
      assert.equal(fallMs(r.summary),phase?null:862);
    }
  }finally{e.dispose();}
});

test("the pair is ready before the no-push reference and reports its progress",async()=>{
  const sent=[],worker=globalThis.Worker;
  globalThis.Worker=class{
    postMessage({id,fixture,withGeometry}){
      sent.push(key(fixture));
      queueMicrotask(()=>{
        this.onmessage({data:{id,progress:.5}});
        this.onmessage({data:{id,run:{summary:fixture},geometry:withGeometry?{}:undefined}});
      });
    }
  };
  try{
    const shares=[],a=rows.get("100/0/90/24"),b=rows.get("100/50/90/24");
    const request=createRunner({onProgress:(side,share)=>shares.push([side,share])});
    const pair=await request(a,b,{baseline:false});
    assert.deepEqual([pair.a.summary,pair.b.summary,pair.reference],[a,b,undefined]);
    assert.deepEqual(sent,[key(a),key(b)]);
    assert.deepEqual(shares,[[0,0],[0,.5],[0,1],[1,0],[1,.5],[1,1]]);
    const full=await request(a,b);
    assert.equal(full.a,pair.a);
    assert.equal(full.reference.summary.impulseNs,0);
    assert.equal(sent.length,3);
    // Only the newest request may answer.
    const stale=request(b,a),latest=request(a,b);
    assert.equal(await stale,undefined);
    assert.equal((await latest).a,pair.a);
  }finally{globalThis.Worker=worker;}
});
