import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {setup,root,sha256} from "./g1-balance-files.js";
import {angles,category,compareReplay,conditions,dt,key,lastStep,onset,parse,phases,pulse,reference,serialize,settings,support} from "./public/robots/balance/protocol.js";
import {bound,examples,fallMs,fixtures,initial,limits,parseSelection,pick,query,tick} from "./public/robots/balance/selection.js";
import {categorize,mapArrow} from "./public/robots/balance/map.js";
import {checkPair,record,toCSV,validate} from "./public/robots/balance/exports.js";
import {footProjection} from "./public/robots/balance/observer.js";
import {geometryFor} from "./public/robots/balance/engine.js";
import {projection} from "./public/robots/balance/plot.js";
import {groundFrame} from "./public/robots/balance/route.js";

const tol=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,a+" ≠ "+b);
test("ground track preserves angles, distances and the full eight-second extent",()=>{
  const walk=(dx,dy)=>({series:{
    pelvisX:Float64Array.from({length:lastStep+1},(_,i)=>3+dx*i/lastStep),
    pelvisY:Float64Array.from({length:lastStep+1},(_,i)=>-2+dy*i/lastStep),
  }});
  for(const [w,h] of [[300,184],[650,255]]){
    const paths=[walk(7,-.71),walk(-1,1.8),walk(2,5.64)];
    const {cx,cy,scale,project}=groundFrame(paths,w,h);
    for(const {series} of paths){
      assert.deepEqual(project(series,0),[cx,cy]);
      const [x,y]=project(series,lastStep);
      assert.ok(x>=22&&x<=w-22&&y>=24&&y<=h-24);
      tol((x-cx)/scale,series.pelvisX[lastStep]-3);
      tol((cy-y)/scale,series.pelvisY[lastStep]+2);
    }
  }
});

const file=path=>readFile(new URL(path,root));
const text=String(await file("sweep.csv"));
const meta=JSON.parse(await file("protocol.json"));
const map=parse(text);
test("G1 pulses have a measured window, a fixed impulse and a separate no-load control",()=>{
  assert.equal(map.size,4096);
  assert.equal(sha256(text),meta.sha256);
  assert.deepEqual(meta.settings,settings);
  assert.equal(serialize([...map.values()]),text);
  assert.equal(map.has(key(reference)),false);
  assert.equal(meta.baseline.fallTime,null);
  assert.equal(pulse(reference).x,0);
  for(const fixture of conditions()){
    const {x,y,first,stop}=pulse(fixture);
    tol(Math.hypot(x,y)*(stop-first)*dt,fixture.impulseNs);
    tol(first*dt*1000,settings.baseMs+fixture.phaseMs);
    assert.equal(first,Math.floor(first));
    assert.equal(stop-first,fixture.durationMs/2);
    const row=map.get(key(fixture));
    assert.ok(row.time===8&&!row.unstable&&row.err<row.rawErr);
    assert.equal(row.fallTime!==null,row.minHeight<.5);
    if(row.speedReturn!==null)assert.ok(row.speedReturn>=0&&row.speedReturn+.4<=8-stop*dt+1e-12);
  }
  const [a,b]=pick(initial,map);
  assert.deepEqual([pulse(a).x,pulse(a).y],[0,240]);
  assert.equal(support(a.leftN,a.rightN),"Right foot");
  assert.equal(support(b.leftN,b.rightN),"Left foot");
  assert.equal(fallMs(a),862);
  assert.equal(fallMs(b),null);
  assert.equal(b.speedReturn,.74);
  assert.throws(()=>pulse({...b,directionDeg:360}));
  assert.throws(()=>parse(text.slice(0,text.lastIndexOf("\n",text.length-2))));
  assert.throws(()=>parse(text.replace("100,0,0,4,","200,0,0,4,")));
});

test("matched phases, pulse durations and reversals keep all 4,096 trials addressable",()=>{
  const total={a:0,b:0,both:0,neither:0},seen=new Set();
  for(const a of phases){
    const view={...initial,mode:"duration",a};
    const sectors=categorize(view,map);
    assert.equal(sectors.length,128);
    for(const {angle,j,verdict} of sectors){
      total[verdict]++;
      for(const record of pick({...view,angle,j},map))seen.add(key(record));
    }
  }
  assert.deepEqual(total,{a:36,b:61,both:1868,neither:83});
  assert.equal(seen.size,map.size);
  for(const [mode,result] of [["duration","b"],["reversal","a"],["timing","b"]]){
    const rows=pick({...initial,...examples[mode]},map);
    assert.equal(category(...rows),result);
  }
  const [a,b]=pick({...initial,...examples.reversal},map);
  assert.equal(fallMs(b),772);
  assert.ok(a.drift>5);
  assert.equal(b.speedReturn,0); // First in-band interval can precede a later fall.
  assert.deepEqual(mapArrow({angle:0},"ArrowRight"),{angle:337.5});
  assert.deepEqual(mapArrow({j:32},"ArrowUp"),{j:32});
});

test("links retain an aligned common interval and reject out-of-grid selections",()=>{
  const view={...initial,a:750,b:0,angle:337.5,j:32,ms:4850,window:"all",camera:"side",ghost:true,orbit:[.4,-3,.5]};
  assert.deepEqual(parseSelection(query(view)),view);
  assert.deepEqual(limits(view),[-2400,4850]);
  for(const fixture of fixtures(view)){
    const stub={summary:fixture};
    for(const value of [-8000,890,10000])assert.ok(tick(stub,bound(view,value))>=0&&tick(stub,bound(view,value))<=lastStep);
  }
  const bad=parseSelection(new URLSearchParams("j=0&angle=-90&a=2&b=8&mode=foo&metric=no&orbit=0,0,0&ms=xyz"));
  assert.deepEqual(bad,initial);
  const end=parseSelection(new URLSearchParams("mode=duration&a=750&b=50&width=200&window=all&ms=99999"));
  assert.equal(end.ms,4850);
  assert.equal(fixtures(end)[1].phaseMs,750);
  assert.equal(fixtures(end)[0].durationMs,100);
  for(const angle of angles){
    const {x,y}=pulse({...initial,...fixtures(initial)[0],directionDeg:angle});
    tol(projection({pushX:[x],pushY:[y]},"push",angle,0),240);
  }
});

test("regularized foot wrench projection solves known residuals including singular directions",()=>{
  const j=footProjection(),linear=new Float64Array(54),angular=new Float64Array(54);
  const residual=new Float64Array(18);
  for(let i=0;i<6;i++){
    const k=(i%3)*18+6+i;
    (i<3?linear:angular)[k]=i;
    residual[6+i]=i*(6-i);
  }
  j.prepare(linear,angular,6,18);
  const result=j.solve(residual,6);
  assert.equal(result[0],0);
  for(let i=1;i<6;i++)tol(result[i],i*i*(6-i)/(i*i+meta.damping**2));
});

test("recorded poses, interval-start loads and estimates agree with a fresh 2 ms simulation",async()=>{
  const lab=await setup();
  try{
    const model=geometryFor(lab);
    const layout=JSON.parse(await file("../g1/surface.json"));
    const mesh=gunzipSync(await file("../g1/surface.bin.gz"));
    assert.equal(sha256(mesh),layout.sha256);
    assert.equal(layout.parts.length,26);
    let offset=0;
    for(const part of layout.parts){
      assert.ok(model.names.includes(part.body));
      offset+=part.vertices*6;
      for(let i=0;i<3*part.triangles;i++)assert.ok(mesh.readUInt16LE(offset+i*2)<part.vertices);
      offset+=part.triangles*6;
    }
    assert.equal(offset,mesh.length);
    const runs=fixtures(initial).map(f=>lab.run(f,{record:true}));
    for(const run of runs){
      const {summary:r,poses,series:s}=run;
      assert.ok(compareReplay(r,map.get(key(r))));
      const {first,stop}=pulse(r);
      const n=model.names.length;
      for(let i=0;i<=lastStep;i++){
        assert.equal(poses[i*n*7+3],Math.fround(s.pelvisX[i]));
        assert.equal(poses[i*n*7+5],Math.fround(s.pelvisZ[i]));
        if(i!==lastStep)assert.equal(s.pushY[i],i<first||i>=stop?0:240);
      }
      assert.ok(Number.isNaN(s.leftN[lastStep])&&Number.isNaN(s.pushY[lastStep]));
      tol(r.leftN,s.leftN[first-1]);tol(r.rightN,s.rightN[first-1]);
      for(const [field,summary] of [["estimateX","estX"],["estimateY","estY"],["roundedY","roundedY"],["rawX","rawX"]])
        tol(r[summary],s[field].subarray(first,stop).reduce((a,b)=>a+dt*b,0));
      const h=s.pelvisZ.findIndex(v=>v<.5);
      assert.equal(r.fallTime,h<0?null:h*dt);
    }
    const base=lab.run(reference,{record:true});
    assert.ok(compareReplay(base.summary,meta.baseline));
    const at=onset(phases[0]);
    assert.deepEqual(runs[0].series.pelvisZ.slice(0,at+1),base.series.pelvisZ.slice(0,at+1));
    assert.deepEqual(runs[0].series.leftN.slice(0,at),base.series.leftN.slice(0,at));
    const exported=JSON.parse(JSON.stringify(record(runs,initial,meta.sha256)));
    assert.deepEqual(validate(exported,meta.sha256),initial);
    assert.deepEqual(checkPair(exported,runs),{samples:8002,different:0,maximum:0});
    const lines=toCSV(exported).trimEnd().split("\n");
    assert.equal(lines.length,8003);
    assert.ok(lines[at+1].startsWith("A,100,0,90,24,2.400,0,"));
    assert.ok(lines[4001].endsWith(",".repeat(12)));
    exported.trials[1].samples.pushY[0]=9;
    assert.throws(()=>checkPair(exported,runs));
    exported.trials[1].samples.pushY.pop();
    assert.throws(()=>validate(exported,meta.sha256));
  }finally{lab.dispose();}
});
