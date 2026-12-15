import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {example,tables} from "./verify-worksheet.js";
import {trial} from "./public/robots/landing-grid/trial.js";
import {start,origin,defaults,validate,parseView,lessonURL,replayURL,sourceURL,controller,summary,
  leadSeries,group,findCases,inspectSubmission,worksheet,numericGrid,maxFile,decodeTables} from "./public/classroom/lesson.js";
import {parseView as readReplay} from "./public/robots/landing-grid/selection.js";
import {key,presets,paramsOf,poses,maxScoreMs,csv} from "./public/robots/landing-grid/protocol.js";

const reference=await tables();
const {reference:{table:a},example:{table:c},damped:{table:b}}=reference;
const base=origin+"classroom/";
const sample=await example(reference);
const bytes=data=>new TextEncoder().encode(JSON.stringify(data));
const check=data=>inspectSubmission(bytes(data),reference);

test("A and B change two gains. The class experiment changes hip Kp alone",()=>{
  assert.deepEqual(paramsOf(presets.damped),[42,42,42,3,3,3,0,0,0]);
  const old=paramsOf(presets.reference);
  for(let n=0;n<=100;n++)assert.deepEqual(paramsOf(controller(n)),[n,...old.slice(1)]);
  assert.deepEqual(old,paramsOf(presets.reference));
  for(const n of [-1,101,1.5,null,NaN,"39"])assert.throws(()=>controller(n));
});
test("predict, tune and falsify with recorded MuJoCo poses",async()=>{
  const model=await readFile(new URL("public/robots/assets/go2.mjb",import.meta.url));
  for(const rollDeg of [8,28,31]){
    const pose={...start,rollDeg};
    for(const {id,entry} of [{id:"reference",entry:presets.reference},{id:"damped",entry:presets.damped},
      {id:"example",entry:controller(39)}]){
      const {row,trace}=await trial(model,entry,pose,true);
      assert.deepEqual(row,reference[id].table.get(key(pose)));
      assert.equal(trace.feet.length,1501);
      if(row.nonFootMs!==null)assert.equal(trace.contacts[row.nonFootMs/2].geom,row.firstGeom);
    }
  }
  assert.deepEqual([a,b,c].map(t=>t.get(key(start)).firstFootMs),[138,138,138]);
  assert.deepEqual([a,b,c].map(t=>t.get(key(start)).stableMs),[330,310,330]);
  assert.deepEqual([a,b,c].map(t=>t.get(key({...start,rollDeg:28})).stableMs),[610,648,618]);
  assert.equal(a.get(128).firstGapMm,.99366101);
  assert.equal(a.get(128).nonFootMs,1742);
  assert.equal(c.get(128).stableMs,1786);
});
test("preview and paired denominators, ties, failures and nearest ranks",()=>{
  assert.deepEqual([a,b,c].map(t=>summary(a,group(t,"preview")).stats[1].passes),[22,20,24]);
  assert.deepEqual([a,b,c].map(t=>summary(a,t).stats[1].passes),[752,746,754]);
  const info=summary(a,c);
  assert.deepEqual(info.common.map(r=>[r.passes,r.p90Ms]),[[752,680],[752,690]]);
  assert.deepEqual(info.counts,{left:0,right:2,fasterLeft:452,fasterRight:36,same:264,neither:26});
  assert.deepEqual(info.valid,[413,405]);
  assert.deepEqual(info.leaders,{coverage:"C",byTime:"A",shared:"A"});
  assert.equal(summary(a,c,700).leaders.byTime,"tie");
  assert.equal(summary(a,c,0).leaders.byTime,"none");
  assert.equal(summary(a,c,2600).leaders.byTime,"C");
  const bothFail=new Map([[0,a.get(0)]]);
  assert.deepEqual(summary(bothFail,bothFail).leaders,{coverage:"none",byTime:"none",shared:"none"});
  assert.deepEqual(summary(a,a).leaders,{coverage:"tie",byTime:"tie",shared:"tie"});
  assert.equal(summary(a,new Map()),null);
  const cases=findCases(a,c);
  assert.deepEqual([cases.right.index,cases.fasterLeft.diff,cases.fasterRight.diff],[66,14,60]);
});
test("the difference graph includes onset at the deadline and ignores every failure",()=>{
  const {counts,gap,extremes}=leadSeries(a,c);
  assert.deepEqual(extremes,[{difference:-16,ms:686},{difference:4,ms:672}]);
  assert.equal(gap.length,1301);
  for(let i=0;i<=maxScoreMs/2;i++){
    const [x,y]=[a,c].map(t=>[...t.values()].filter(r=>r.stableMs!==null&&r.stableMs<=i*2).length);
    assert.equal(counts[0][i],x);assert.equal(counts[1][i],y);
    assert.equal(gap[i],y-x);
  }
  assert.deepEqual(leadSeries(a,a).extremes,[]);
});
test("strict, private, stable links for a worksheet, a pose and both source rows",()=>{
  const v={...sample.setting,stage:3,gain:37};
  const url=lessonURL(base+"?someone=private#compare",{...v,answer:"C"},"ja","light");
  assert.deepEqual(parseView(url.searchParams),v);
  assert.ok(!/someone|private|answer|#compare/.test(url.href));
  assert.equal(url.searchParams.get("lang"),"ja");
  const replay=readReplay(replayURL(base,v).searchParams);
  assert.deepEqual(paramsOf(replay.entry),paramsOf(controller(37)));
  assert.deepEqual([replay.ms,replay.rollDeg,replay.baseCm,replay.locked],[1742,31,40,true]);
  assert.deepEqual(parseView(lessonURL(base,{...v,stage:0}).searchParams),{...v,...start,stage:0,ms:90});
  for(const p of poses){
    const u=new URL(sourceURL("reference",p));
    assert.equal(u.searchParams.get("row"),String(key(p)+1));
    assert.equal(u.hash,"#record");
  }
  for(const q of ["stage=3&stage=2","model=unknown","v=go2-grid-v1","gain=+10","gain=1000",
    "stage=4&ms=1","stage=2&ms=3002","deadline=1","deadline=2602","criterion=test","stage=2&baseCm=38",
    "stage=2&rollDeg=33","stage=2&rollDeg=0.0","stage=-4"])assert.throws(()=>parseView(new URLSearchParams(q)),q);
  assert.throws(()=>validate({...v,ms:NaN}));assert.throws(()=>sourceURL("../../",start));
});
test("both hashes and raw lines agree with the published tables",async()=>{
  const {data,frozen,table}=await check(sample);
  assert.equal(frozen,true);
  assert.equal(table.size,780);
  assert.equal(numericGrid(table),numericGrid(c));
  assert.equal(data.evidence.A.csvLine,csv([a.get(128)]).split("\n")[1]);
  assert.equal(data.evidence.C.csvLine,csv([c.get(128)]).split("\n")[1]);
  assert.equal(data.evidence.C.row,129);
  assert.equal(data.evidence.C.tableSha256,reference.example.sha256);
  assert.equal(data.evidence.case,"right");
  assert.deepEqual(parseView(new URL(data.evidence.lesson).searchParams),data.setting);
  assert.deepEqual(Object.keys(data.answers),["prediction","limit"]);
  const payload={...data.setting,gain:37,privateName:"do-not-export"};
  const custom=await worksheet(payload,{...data.answers,student:"do-not-export"},reference,a);
  assert.doesNotMatch(JSON.stringify(custom),/do-not-export/);
  const pending=await check(custom);
  assert.equal(pending.frozen,false); // a self-consistent invented result must not earn verification
  assert.equal(pending.data.evidence.C.source,null);
  await assert.rejects(worksheet({...data.setting,gain:34},data.answers,reference,a));
  await assert.rejects(worksheet(data.setting,data.answers,reference,a));
  assert.throws(()=>numericGrid(group(c,"preview")));
});
test("malformed, altered or identifying submissions are rejected",async()=>{
  for(const change of [
    w=>w.evidence.C.csvLine+=" ",w=>w.evidence.A.tableSha256="0",w=>w.evidence.A.lineSha256="0",
    w=>w.answers.student="external",w=>w.answers.prediction="C",w=>w.answers.limit="made-up",
    w=>w.setting.stage=0,w=>w.setting.ms=1743,w=>w.setting.name="User",w=>w.evidence.A.row=1,
    w=>w.scores.stats[1].passes++,w=>w.scores.leaders.coverage="A",w=>w.schema="old",
    w=>w.evidence.replay="https://example.invalid/",w=>w.results=w.results.replace("36,-31","36,-32"),
    w=>w.modelSha256="different",w=>w.controller.kp[2]=39,w=>w.results=w.results.replace("1786","1787"),
  ]){
    const modified=structuredClone(sample);change(modified);
    await assert.rejects(check(modified),String(change));
  }
  for(const invalid of [new Uint8Array(),new Uint8Array(maxFile+1),new Uint8Array([0xff]),bytes(null)])
    await assert.rejects(inspectSubmission(invalid,reference));
  for(const name of ["data/damped.csv","study/frozen.json"]){
    await assert.rejects(decodeTables(async path=>{
      const raw=await readFile(new URL("public/robots/landing-grid/"+path,import.meta.url));
      if(path===name)raw[0]^=1;
      return raw;
    }));
  }
});
