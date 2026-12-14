import {test} from "node:test";
import assert from "node:assert/strict";
import {sha} from "./fr3-weights.js";
import {asset,checkModels,manifest,networks,windows} from "./fr3-wrist-files.js";
import {parseResults} from "./public/lab/probe/results.js";
import {signature,grid,study,cases,signals,trained,restored,restoreFile,stale,fromFile,
  delays,delayKey,seeds,temporal,windowAt,added,augmented} from "./public/lab/wrist/protocol.js";
import {parseEntry,maxBytes,validPair,preview} from "./public/lab/wrist/entry.js";
import {network} from "./public/lab/wrist/policy.js";
import {changes,different,id,rank,readLayers,matched,resultsFor} from "./public/lab/wrist/analysis.js";
import {opening,parse,query,replaced,layersFor} from "./public/lab/wrist/view.js";
import {trace} from "./public/lab/wrist/exports.js";
import {verify,reproduce} from "./verify-fr3-wrist.js";
import {paired} from "./public/lab/step/analysis.js";

const json=path=>JSON.parse(asset(path));
const base=json("report.json"),more=json("duration.json"),repair=json("restore.json");
const layers=readLayers({layers:{...base.layers,...more.layers}},true);
const holds=(s,method)=>seeds.map(seed=>layers[s][signature(method,seed)].held);
const ridge=parseEntry(asset("ridge.json"));

test("FR3 wrist inputs have fixed raw SI axes and a single known gap, without fault masks",()=>{
  const samples=Array.from({length:25},(_,j)=>Array.from({length:6},(_,k)=>10*j+k));
  const before=structuredClone(samples);
  for(const [s,signal] of Object.entries(signals)){
    const selected=samples.filter((_,j)=>stale(s,j));
    assert.equal(selected.length,signal.length);
    for(const restore of [-1,...samples.map((_,j)=>j).filter(j=>stale(s,j))]){
      const x=windowAt(samples,.4,s,restore);
      assert.equal(x.length,151);
      assert.equal(x[150],Math.fround(.4));
      for(let j=0;j<25;j++){
        const expected=stale(s,j)&&restore!==j?signal.start-1:j;
        assert.deepEqual(Array.from(x.slice(j*6,j*6+6)),samples[expected]);
      }
    }
  }
  assert.deepEqual(samples,before);
  assert.throws(()=>windowAt(samples,.4,"tail",19));
  assert.throws(()=>windowAt(samples,.4,"full",24));
  assert.throws(()=>windowAt(samples,NaN,"middle"));
  assert.throws(()=>fromFile(windows,-1,"full"));
  assert.throws(()=>fromFile(windows,1024,"full"));
});

test("FR3 wrist fits, weights, histories and hold counts preserve the original comparisons",()=>{
  assert.equal(checkModels().count,96);
  assert.equal(manifest.models.Dense.length,3);
  assert.equal(networks.size,12);
  assert.equal(grid.length,1024);
  assert.equal(base.runs,49152);
  assert.equal(base.ridgeRuns,4096);
  assert.deepEqual(matched(layers),base.paired);
  assert.deepEqual(holds("full","Dense"),[638,553,589]);
  assert.deepEqual(holds("tail","DenseBurst"),[595,606,649]);
  assert.deepEqual(holds("tail","AttentionBurst"),[524,496,560]);
  assert.deepEqual(holds("long","DenseBurst"),[223,256,250]);
  assert.deepEqual(holds("long","AttentionBurst"),[516,436,476]);
  for(const s of Object.keys(cases))for(const seed of seeds){
    const d=changes(layers,s,"Dense","DenseBurst",seed);
    const t=changes(layers,s,"Attention","AttentionBurst",seed);
    assert.ok(d.delta>0&&t.delta>0);
    assert.equal(t.gained-t.lost,t.delta);
  }
  const {tail}=layers;
  assert.deepEqual(paired(tail["Attention-1731"].codes,tail["AttentionBurst-1731"].codes),[479,21,367,157]);
  for(const [studyData,path,n] of [[base,"torch.json",49152],[more,"duration-checks.json",61440],[repair,"restore-checks.json",30720]]){
    const reference=json(path);
    assert.equal(studyData.study,study);
    assert.equal(reference.runs,n);
    assert.equal(studyData.runs,n);
    assert.equal(studyData.modelsSha256,sha(asset("models.json")));
    assert.equal(reference.modelsSha256,studyData.modelsSha256);
    assert.ok(reference.commandMm.maxAbs<.0001);
    for(const [file,expected] of Object.entries(studyData.sources)){
      assert.equal(sha(asset(file)),expected);
      if(file.endsWith(".csv")&&file!=="ridge.csv")
        assert.equal(reference.groups[file.slice(0,-4)].sha256,expected);
    }
    if(studyData!==base)assert.equal(studyData.mainSha256,sha(asset("report.json")));
  }
  assert.equal(json("torch.json").histories,24576);
  assert.ok(json("torch.json").pooling.maxAbs<1e-6);
  const raw=asset(manifest.models.Attention[0].file);
  assert.throws(()=>network(new ArrayBuffer(1),"Attention",manifest));
  const buffer=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  new DataView(buffer).setFloat32(0,NaN,true);
  assert.throws(()=>network(buffer,"Attention",manifest));
});

test("End freezes retain the same seed, position and training across all thirteen lengths",()=>{
  assert.equal(added.length,10);
  for(const ms of delays){
    const s=delayKey(ms),group=layers[s];
    assert.equal(signals[s].length*10,ms);
    if(ms)assert.equal(signals[s].start+signals[s].length,25);
    if(added.includes(ms)){
      assert.deepEqual(Object.keys(group),trained.filter(p=>augmented.includes(p.method)).map(id));
      assert.deepEqual(more.paired[s],seeds.map(seed=>({seed,...changes(layers,s,...augmented,seed)})));
    }
    for(const seed of seeds){
      const v={...opening,a:augmented[0],b:augmented[1],s,seed,scanMs:ms,at:23,stat:"peak"};
      assert.deepEqual(parse(query(v)),v);
    }
  }
  assert.deepEqual(parse(new URLSearchParams("i=12345&s=oops&seed=0&b=Local&restore=0&pair=1&scanMs=11")),opening);
});

test("For every site, restoration uses the original frozen pooling weights and exactly one real measurement",()=>{
  const bytes=asset("pooling.bin");
  const models=trained.filter(x=>temporal(x.method));
  const tables=restored.map(j=>parseResults(String(asset(restoreFile(j)))));
  for(const [channel,player] of models.entries()){
    const key=id(player),r=repair.strategies[key],before=layers.tail[key];
    assert.equal(r.original,before.held);
    assert.equal(r.largest,r.gained-r.lost+r.original);
    const series=restored.map((j,k)=>{
      const scores=resultsFor(tables[k].filter((_,n)=>n%6===channel));
      const [neither,lost,gained,both]=paired(before.codes,scores.codes);
      assert.deepEqual({...scores,neither,lost,gained,both},repair.layers[j][key]);
      return scores;
    });
    let max=0,min=0,chosen=0;
    for(const i of grid.keys()){
      const offset=((1024+i)*6+channel)*25;
      const weights=restored.map(j=>bytes.readFloatLE(4*(offset+j)));
      const selected=weights.indexOf(Math.max(...weights));
      assert.equal(selected,Number(r.choice[i]));
      const results=series.map(s=>Number(s.codes[i]==="H"));
      assert.equal(r.codes[i],series[selected].codes[i]);
      max+=Math.max(...results);min+=Math.min(...results);chosen+=results[selected];
    }
    assert.deepEqual([max,min,chosen],[r.upper,r.lower,r.largest]);
    assert.equal(r.uniform,series.reduce((sum,row)=>sum+row.held,0)/5);
    assert.equal(r.first,series[0].held);
    assert.equal(r.last,series.at(-1).held);
  }
});

test("Practice files reject wrong inputs, additional fields, unbounded commands and invalid subsets",()=>{
  assert.equal(new Set(preview).size,64);
  for(let g=0;g<4;g++){
    const cells=preview.filter(i=>Math.floor(i/256)===g);
    assert.equal(cells.length,16);
    assert.equal(new Set(cells.map(n=>Math.floor(n/64)*4+Math.floor((n%16)/4))).size,16);
    assert.equal(new Set(cells.map(n=>Math.floor(n/16)%4*4+n%4)).size,16);
  }
  assert.deepEqual(base.preview,preview);
  for(const command of [null,{},[1,"2"],[null,0],[5.1,3],[-6,0],[Infinity,1],[2,4,6],[NaN,0]]){
    assert.ok(!validPair(command));
    const data=json("ridge.json");
    data.commands.tail[1023]=command;
    assert.throws(()=>parseEntry(Buffer.from(JSON.stringify(data))));
  }
  for(const change of [o=>o.inputs="",o=>o.commands.middle.pop(),o=>o.commands.inject=[],o=>o.extra=1,o=>o.format=""]){
    const data=json("ridge.json");
    change(data);
    assert.throws(()=>parseEntry(Buffer.from(JSON.stringify(data))));
  }
  assert.throws(()=>parseEntry(new Uint8Array(maxBytes+1)));
  assert.throws(()=>parseEntry(new Uint8Array([255])));
  const rows=parseResults(String(asset("ridge.csv")));
  for(const s of Object.keys(cases)){
    const series=rows.filter(r=>r.start===cases[s].start);
    assert.deepEqual(resultsFor(series),layers[s].Ridge);
    assert.deepEqual(series.map(r=>[r.shiftX,r.shiftY]),ridge[s]);
  }
  const options=[3,1,3,2].map(held=>({stats:{held}}));
  assert.deepEqual(rank(options,"held").map(x=>x.rank),[1,1,3,4]);
  assert.equal(different(layers.tail.Ridge,layers.tail.Ridge,0),null);
});

test("Saved wrist comparisons round-trip original, one-sided and personal commands",async()=>{
  const v={...opening,b:"Attention",restore:23,pair:true};
  assert.deepEqual(parse(query(v)),v);
  assert.deepEqual([replaced(v,0),replaced(v,1)],[-1,23]);
  const maps=layersFor(v,layers,{},repair);
  assert.deepEqual(maps.map(m=>m.codes[206]),["S","H"]);
  const doc=await reproduce(v);
  assert.equal(doc.matched,true);
  assert.equal(Object.keys(doc.dataHashes).length,42);
  assert.deepEqual(doc.entries.map(e=>e.restoredIndex),[-1,23]);
  assert.deepEqual(doc.entries.map(e=>e.summary.held),[false,true]);
  const [a,b]=doc.entries;
  assert.deepEqual(a.samples,b.samples);
  for(let k=0;k<151;k++){
    if(k<138||k>=144)assert.equal(a.received[k],b.received[k]);
    else assert.equal(b.received[k],Math.fround(b.samples[23][k-138]));
  }
  const csv=trace(doc);
  assert.equal(csv.trim().split("\n").length,4003);
  const ok=await verify(doc,csv);
  assert.equal(ok.maxAbs,0);
  assert.equal(ok.samples,4002);
  assert.ok(ok.numbers>160000);
  await assert.rejects(verify(doc,csv+"x"),/CSV/);
  b.trace[900].depth+=.1;
  await assert.rejects(verify(doc),/Measurement mismatch/);
  const local=await reproduce({...opening,b:"Local",frame:1055},ridge.tail[206]);
  assert.equal(local.query,null);
  assert.equal(local.matched,false);
  assert.equal((await verify(local)).local,true);
  local.entries[1].summary.shiftX=6;
  await assert.rejects(verify(local),/Invalid local action/);
  const extended=await reproduce({...opening,a:"DenseBurst",b:"AttentionBurst",s:"end60",scanMs:60});
  assert.equal(extended.matched,true);
  assert.ok((await verify(extended)).replayCsvByteIdentical);
});
