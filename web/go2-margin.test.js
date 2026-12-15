import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {modelSha256} from "./public/robots/landing-grid/protocol.js";
import {margins,profiles,identity,defaults,parseNative,compareRecord,query,fromQuery,fixedResult}
  from "./public/robots/landing-grid/margins/conditions.js";
import {runMargin} from "./public/robots/landing-grid/margins/experiment.js";
import {comparison,traceCSV} from "./public/robots/landing-grid/margins/trace.js";

const read=name=>readFileSync(new URL("./public/robots/"+name,import.meta.url));
const bytes=new Uint8Array(read("assets/go2.mjb"));
const csv=read("landing-grid/margins/native.csv").toString();
const rows=parseNative(csv);
const native=JSON.parse(read("landing-grid/margins/native.json"));
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
test("all 14,040 addresses preserve typed launch, model, controller and margin",()=>{
  assert.equal(native.model,modelSha256);
  assert.equal(digest(csv),native.csvSha256);
  assert.ok(read("landing-grid/margins/main.js").toString().includes(native.csvSha256));
  const splits=[];
  for(const [key,row] of rows){
    const {state,repaired}=fromQuery(query({...row,ms:row.firstOtherMs??row.stableMs??3000}));
    assert.equal(repaired,false);assert.equal(identity(state),key);
    assert.equal(native.nonFootMarginsM[state.mode],margins[state.mode]/1000);
    const baseline=rows.get(identity({...row,mode:"reference"}));
    const fixed=fixedResult(baseline,row.mode);
    if(!!fixed.failure!==!!row.failure)splits.push(key);
  }
  assert.deepEqual(splits,["40,-31,A,margin095","40,31,A,margin099"]);
});
test("reject ambiguous query parameters and incomplete contact tables",()=>{
  for(const params of ["margin=0.952","height=42","roll=1&roll=2","controller=__proto__","ms=1751","view=unknown"]){
    assert.equal(fromQuery(new URLSearchParams(params)).repaired,true);
  }
  for(const broken of [csv.slice(0,3000),csv.replace("36,-32,A,margin050","36,-32,A,margin095"),csv.replace("36,-32","60,-50")])
    assert.throws(()=>parseNative(broken));
  const original=rows.get(identity(defaults));
  assert.deepEqual(compareRecord({...original,stableMs:0},original).changes,["stableMs"]);
  assert.deepEqual(compareRecord({...original,minOtherDistanceMm:null},original).changes,["minOtherDistanceMm"]);
});
test("new solves isolate the 19 non-foot margins without editing the challenge model",async()=>{
  for(const id of Object.keys(profiles))for(const mode of Object.keys(margins)){
    const {row}=await runMargin(bytes,{...defaults,id,mode});
    const record=rows.get(identity(row));
    assert.deepEqual(compareRecord(row,record).changes,[]);
  }
  await assert.rejects(runMargin(bytes,{...defaults,mode:"unknown"}));
  assert.equal(digest(bytes),modelSha256);
});
test("the divergence appears after the first contact on both signed poses",async()=>{
  const result=await comparison(bytes,defaults);
  assert.equal(result.divergenceMs,1742);
  assert.equal(result.body,"RL_thigh");
  assert.equal(result.fixed.stableMs,1968);
  const [a,b]=result.pair;
  assert.deepEqual([a.row.firstOtherMs,b.row.firstOtherMs],[1740,1750]);
  assert.ok(Math.abs(b.trace.gap[875]-.9497663075)<1e-7);
  for(const side of result.pair){
    const first=side.row.firstOtherMs/2;
    assert.ok(Math.abs(side.trace.contacts[first].gap-side.trace.gap[first])<1e-7);
  }
  const lines=traceCSV(result).trimEnd().split("\n");
  assert.equal(lines.length,1502);
  const event=lines[876].split(",");
  assert.deepEqual(event.slice(0,7),["40","-31","A","0.95","15","RL_thigh","1750"]);
  assert.deepEqual(event.slice(9,13),["","","0","15"]);
  const control=await comparison(bytes,{...defaults,mode:"reference"});
  assert.deepEqual(control.pair[0].trace,control.pair[1].trace);
  const mirror=await comparison(bytes,{...defaults,rollDeg:31});
  assert.equal(mirror.pair[1].row.stableMs,1966);
  assert.equal(mirror.fixed.stableMs,1966);
  assert.equal(mirror.body,"RR_thigh");
  const opposite=await comparison(bytes,{...defaults,rollDeg:31,mode:"margin099"});
  assert.equal(opposite.fixed.stableMs,1966);
  assert.equal(opposite.pair[1].row.firstOtherMs,1744);
  assert.equal(opposite.pair[1].row.stableMs,null);
  const pass=await comparison(bytes,{...defaults,rollDeg:8});
  assert.equal(pass.divergenceMs,null);assert.equal(pass.hasContact,false);
  assert.equal(pass.pair[1].row.stableMs,330);
});
