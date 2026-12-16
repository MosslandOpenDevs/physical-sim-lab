import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pairedRecording,inspection,readComparison,writeComparison,peakCSV} from "./public/lab/shapes/comparison.js";
import {createRig} from "./public/lab/shapes/physics.js";
import {parseTable,preset,selectPair} from "./public/lab/shapes/records.js";
import {periods} from "./public/lab/shapes/clock.js";

const signal=us=>({us,wall:new Float64Array(4000000/us)});
const read=file=>readFileSync(new URL("./public/lab/shapes/"+file,import.meta.url));
const example={...preset,family:"square",c:.4,x:-1.6,a:"straight-joints",b:"straight-both"};

test("all 324 pairs reproduce the signed peak range from archived native readings",()=>{
  const docs="../../../../docs/fr3-recording/";
  const evidence=read(docs+"evidence/phases.csv");
  const audit=JSON.parse(read(docs+"peaks/check.json"));
  assert.equal(createHash("sha256").update(evidence).digest("hex"),audit.nativePhasesSha256);
  const native=new Map();
  for(const line of String(evidence).trim().split(/\r?\n/).slice(1)){
    const [id,phase,,before,last]=line.split(",");
    const key=id+"@"+phase;
    assert.ok(!native.has(key));native.set(key,Math.max(+before,+last));
  }
  const trials=parseTable(String(read("data/runs.csv")));
  const groups=String(read(docs+"peaks/pairs.csv")).trim().split(/\r?\n/).slice(1);
  const reversed=[];
  assert.equal(groups.length,324);
  for(const row of groups){
    const [a,b,heldA,heldB,lo,hi,wasmLo,wasmHi,flip,wasmFlip]=row.split(",");
    assert.equal(a.replace(/-joints$/,"-both"),b);
    for(const [id,held] of [[a,heldA],[b,heldB]]){
      const run=trials.get(id);
      assert.equal(run.block,"primary");assert.equal(run.freezeMs,0);
      assert.equal(Number(held),Number(run.outcome==="held"));
    }
    const diffs=[];
    for(let phase=0;phase<2000;phase+=250){
      const values=[a,b].map(id=>{
        const key=id+"@"+phase;
        const value=native.get(key);
        assert.ok(native.delete(key));return value;
      });
      diffs.push(values[1]-values[0]);
    }
    assert.equal(Math.min(...diffs),Number(lo));
    assert.equal(Math.max(...diffs),Number(hi));
    assert.equal(+(lo<0&&hi>0),Number(flip));
    assert.equal(+(wasmLo<0&&wasmHi>0),Number(wasmFlip));
    assert.equal(wasmFlip,flip);
    if(+flip)reversed.push(a);
  }
  assert.equal(native.size,0);
  assert.deepEqual(reversed,["primary-square-400--1600-0-17-straight-joints"]);
  assert.deepEqual(audit.nativeReversals,reversed);
  assert.deepEqual(audit.browserReversals,reversed);
  assert.equal(audit.poses+audit.missing,3*audit.recordings);
});

test("every README has working comparison presets, a real capture and a trace in its language",()=>{
  for(const lang of ["en","ko","ja"]){
    const guide=String(read("../../../../README"+(lang==="en"?"":"."+lang)+".md"));
    const presets=new Set();
    for(const [,href] of guide.matchAll(/\]\((https:\/\/[^)]+\/lab\/shapes\/\?[^)]*compare=[^)]*)\)/g)){
      const url=new URL(href),q=url.searchParams;
      assert.equal(url.hash,"#replay");assert.equal(q.get("lang"),lang);
      assert.equal(q.get("family"),"square");assert.equal(q.get("x"),"-1.6");
      assert.equal(q.get("c"),"0.4");assert.equal(q.get("seed"),"17");
      assert.equal(q.get("a"),"straight-joints");assert.equal(q.get("b"),"straight-both");
      const choice=readComparison(q);
      presets.add([choice.event,choice.sync,q.get("phase")].join("/"));
    }
    assert.deepEqual(presets,new Set(["peak/each/0","peak/each/500","peak/b/500","first/each/500","retry/each/1500"]));
    for(const file of ["pair-"+lang+".webp","trace-"+lang+".svg"]){
      const path="docs/fr3-recording/peaks/"+file;
      assert.ok(guide.includes("]("+path+")"));
      const bytes=read("../../../../"+path);
      if(file.endsWith(".webp"))assert.equal(String(bytes.subarray(8,12)),"WEBP");
      else assert.ok(String(bytes).includes('xml:lang="'+lang+'"'));
    }
  }
});

test("paired clocks reject missing data and keep the first nonzero reading and earliest tied peak",()=>{
  for(const us of periods){
    const a=signal(us),b=signal(us);
    for(const every of periods.filter(t=>t>=us)){
      for(let phase=0;phase<every;phase+=us){
        a.wall.fill(0);b.wall.fill(0);
        a.wall[phase/us]=1;
        a.wall[(phase+every)/us]=a.wall[(phase+2*every)/us]=3;
        b.wall[(phase+4000000-every)/us]=5;
        const r=pairedRecording([a,b],{every,phase});
        assert.equal(r.phases.length,every/us);
        assert.deepEqual(r.selected.sides,[
          {peakN:3,peakUs:phase+every,firstN:1,firstUs:phase,retryUs:null,retryN:null},
          {peakN:5,peakUs:4000000-every+phase,firstN:5,firstUs:4000000-every+phase,retryUs:4000000-every+phase,retryN:5}
        ]);
        assert.equal(r.selected.deltaN,2);
        const cut=pairedRecording([a,b],{every,phase,trim:true});
        assert.equal(cut.selected.deltaN,-3);
        assert.equal(cut.count,3998000/every);
        assert.deepEqual(cut.selected.sides[1],{peakN:0,peakUs:null,firstN:null,firstUs:null,retryUs:null,retryN:null});
        const align=inspection(cut,{sync:"b",event:"first"});
        assert.equal(align.sync,"each");
        assert.deepEqual(align.instants,[phase,null]);
        assert.deepEqual(inspection(cut,{sync:"a",event:"first"}).instants,[phase,phase]);
        assert.deepEqual(inspection(r,{sync:"each",event:"peak",shiftUs:every}).instants,
          [phase+every,4000000-every+phase]);
      }
    }
  }
  const a=signal(250);
  assert.throws(()=>pairedRecording([a,signal(500)],{}));
  assert.throws(()=>pairedRecording([a],{}));
  const empty=pairedRecording([a,a],{});
  assert.deepEqual(inspection(empty,{sync:"a",shiftUs:250}).instants,[null,null]);
  assert.equal(empty.selected.deltaN,0);
  assert.throws(()=>peakCSV(empty,["=SUM","b"]));
  assert.equal(peakCSV(empty,["a","b"]).split("\n")[1],"a,b,250,4000000,2000,0,2000,0,,,,,,0,,,,,,0");
});

test("comparison links cannot silently turn a single-frame link into a paired event",()=>{
  for(const query of ["?frame=500","?compare=peak&compare=first","?compare=0","?sync=a","?compare=bad"])
    assert.equal(readComparison(query),null);
  for(const q of ["&shiftUs=25e1","&shiftUs=250&shiftUs=250","&sync=b&sync=b","&shiftUs=+1000","&sync=unknown"])
    assert.deepEqual(readComparison("?compare=peak"+q),{event:"peak",sync:"each",shiftUs:0});
  const state={event:"first",sync:"b",shiftUs:-750};
  const url=writeComparison(new URL("https://example.invalid/?frame=1000&us=250&phase=500#replay"),state);
  assert.deepEqual(readComparison(url.search),state);
  assert.equal(url.searchParams.get("phase"),"500");
  assert.ok(!url.searchParams.has("frame")&&!url.searchParams.has("us"));
  assert.equal(writeComparison(url,null).search,"?phase=500");
});

test("the 500 µs recording reverses the peak order without changing either FR3 outcome",async()=>{
  const pair=selectPair(parseTable(String(read("data/runs.csv"))),example);
  const rig=await createRig(Uint8Array.from(read("../../robots/assets/fr3-probe.mjb")));
  try{
    rig.prepare(pair[0],{dense:true,inspectable:true});
    const runs=pair.map(r=>rig.finish([r.shiftXmm,r.shiftYmm]));
    const traces=runs.map(r=>r.fine);
    const baseline=pairedRecording(traces,{every:2000,phase:0});
    const changed=pairedRecording(traces,{every:2000,phase:500});
    assert.equal(baseline.selected.deltaN.toFixed(3),"-1.709");
    assert.equal(changed.selected.deltaN.toFixed(3),"45.048");
    assert.deepEqual(changed.phases.filter(r=>r.deltaN>0).map(r=>r.phase),[500]);
    assert.deepEqual(inspection(baseline,{}).instants,[3694000,2724000]);
    assert.deepEqual(inspection(changed,{}).instants,[3694500,2938500]);
    assert.deepEqual(inspection(changed,{sync:"b"}).instants,[2938500,2938500]);
    assert.deepEqual(inspection(changed,{event:"first"}).instants,[1862500,1862500]);
    assert.deepEqual(inspection(changed,{event:"retry"}).instants,[2704500,2704500]);
    const retry=pairedRecording(traces,{every:2000,phase:1500});
    assert.deepEqual(inspection(retry,{event:"retry"}).instants,[2705500,2703500]);
    assert.deepEqual(inspection(changed,{shiftUs:-250}).instants,[3694250,2938250]);
    for(const shiftUs of [8001,8250,-8250,10,NaN,Infinity])
      assert.equal(inspection(changed,{shiftUs}).shiftUs,0);
    for(const selected of changed.phases){
      for(const event of ["peak","first","retry"])for(const sync of ["each","a","b"]){
        const plan=inspection({...changed,selected},{event,sync});
        for(const [i,t] of plan.instants.entries()){
          const {sample}=rig.inspect(runs[i].checkpoint,t);
          assert.ok(Math.abs(sample.load-traces[i].wall[t/250])<1e-6);
          if(sync==="each"){
            assert.ok(sample.point?.every(Number.isFinite));
            assert.ok(Math.abs(sample.load-selected.sides[i][event+"N"])<1e-6);
          }
        }
      }
    }
    const csv=peakCSV(changed,pair.map(r=>r.id)).trim().split("\n");
    assert.equal(csv.length,9);
    assert.equal(Number(csv[3].split(",").at(-1)),changed.selected.deltaN);
    assert.deepEqual(runs.map(r=>r.summary.outcome),["shallow","shallow"]);
    assert.deepEqual(runs.map(r=>r.summary.peakContactMs),[3694,2724]);
  }finally{rig.dispose();}
});
