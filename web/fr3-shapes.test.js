import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createRig,blocks} from "./public/lab/shapes/physics.js";
import {aperture,measure,clipBox,hull,outcome,families} from "./public/lab/shapes/geometry.js";
import {decode,observe} from "./public/lab/shapes/policy.js";
import {parseTable,selection,sceneURL,preset,selectPair,counts,crosscheck,forRow,rowId,
  offsets,shapes,clearances,seeds,freezes,modes,modeOf} from "./public/lab/shapes/records.js";

const path=file=>new URL("./public/lab/shapes/"+file,import.meta.url);
const bytes=file=>Uint8Array.from(readFileSync(path(file)));
const json=file=>JSON.parse(readFileSync(path(file)));
const hash=buf=>createHash("sha256").update(buf).digest("hex");
const spec=json("protocol.json"),fits=json("fits/fits.json"),meta=json("data/evaluation.json");
const board=parseTable(readFileSync(path("data/runs.csv"),"utf8"));
const refs=parseTable(readFileSync(path("data/references.csv"),"utf8"),true);
const rows=new Map([...board,...refs]);
const summary=json("data/summary.json");
const net=new Map();
function load(r){
  if(!net.has(r.policy)){
    const buf=bytes("fits/"+r.policy+".bin");
    const m=fits.policies[r.policy];
    assert.equal(m.sha256,hash(buf));
    assert.deepEqual(m.trainFamilies,shapes.filter(x=>x!==r.family));
    assert.equal(m.demonstrations,2048);
    assert.equal(m.uniqueMirrorGroups,1024);
    net.set(r.policy,decode(buf.buffer,r.signals));
  }
  return net.get(r.policy);
}

test("FR3 socket tables, weights and raw packets match the fixed protocol",()=>{
  assert.deepEqual(spec.families,families);
  assert.deepEqual(spec.lateralMm,offsets);
  assert.deepEqual(spec.clearancesMm,clearances);
  assert.deepEqual(spec.freezeMs,freezes);
  assert.deepEqual(spec.seeds,seeds);
  for(const [k,b] of Object.entries(spec.blocks))assert.deepEqual(blocks[k],[b.integrationUs,b.path]);
  const model=bytes("../../"+spec.model);
  const study=json("teachers/collection.json"),audit=json("data/wasm.json");
  for(const obj of [study,meta,fits,summary,audit]){
    assert.equal(obj.protocolSha256,hash(bytes("protocol.json")));
    assert.equal(obj.modelSha256,hash(model));
    assert.equal(obj.study,spec.id);
  }
  assert.deepEqual(study.files,fits.inputFiles);
  for(const data of [meta,summary,audit])assert.equal(data.fitsSha256,hash(bytes("fits/fits.json")));
  for(const [folder,o] of [["teachers",study],["data",meta]]){
    for(const [file,record] of Object.entries(o.files)){
      const buffer=bytes(folder+"/"+file);
      assert.equal(hash(buffer),record.sha256);
      assert.equal(buffer.length,record.bytes);
    }
  }
  assert.deepEqual(summary.files,meta.files);
  assert.deepEqual(audit.files,meta.files);
  assert.equal(audit.matchingOutcomes,rows.size);
  assert.equal(audit.changes.length,audit.flaggedRows);
  for(const change of audit.changes)assert.ok(rows.has(change.id));
  assert.equal(board.size,4*spec.evaluationsPerBlock);
  assert.equal(refs.size,432);
});

test("All 5,184 recorded shifts are reproduced from held-out packets and exported weights",()=>{
  const packets=new DataView(bytes("data/packets.f32").buffer);
  const input=[];
  for(let i=0;i<216;i++)input.push(Float32Array.from({length:500},(_,j)=>packets.getFloat32((500*i+j)*4,true)));
  for(const r of board.values()){
    const predict=load(r),sensor=input[r.packet];
    const [x,y]=predict(sensor,r.freezeMs);
    assert.ok(Math.abs(r.shiftXmm-x)<1e-9&&Math.abs(r.shiftYmm-y)<1e-9,r.id);
    if(r.signals==="joints"&&r.freezeMs===50){
      const other=rows.get(rowId({...forRow(r),freeze:0},modeOf(r)));
      assert.deepEqual({...r,id:other.id,freezeMs:0},other);
    }
  }
  assert.equal(net.size,36);
});

test("FR3 sensed channels, timing, clipping and faults",()=>{
  const packet=Float32Array.from({length:500},(_,i)=>i+1);
  assert.deepEqual(observe(packet,"both",0),packet);
  assert.deepEqual(observe(packet,"joints",50),observe(packet,"joints",0));
  const f=observe(packet,"both",50);
  for(let i=0;i<500;i++)assert.equal(f[i],packet[i>=400&&i%20<6?380+i%20:i]);
  const poisoned=packet.map((v,i)=>i%20<6?NaN:v);
  assert.deepEqual(observe(poisoned,"joints"),observe(packet,"joints"));
  assert.throws(()=>observe(poisoned,"both"));
  assert.throws(()=>observe(packet.subarray(0,480),"both"));
  assert.throws(()=>decode(new ArrayBuffer(50),"both"));
});

test("FR3 clipped edge geometry and 101-sample endpoint",()=>{
  const basis=[1,0,0,0,1,0,0,0,1];
  for(const f of shapes)for(const c of clearances){
    const shape=aperture(f,c);
    for(const x of offsets){
      const p=measure([x,0,4],basis,shape);
      assert.ok(Math.abs(p.gap-(c-Math.abs(x)*(f==="diamond"?Math.SQRT1_2:1)))<1e-10);
      assert.equal(p.depth,24);
      assert.equal(p.seated,p.gap>=0);
    }
    assert.equal(measure([0,0,-20.01],basis,shape).gap,null);
    const ok=measure([0,0,20],basis,shape);
    assert.equal(outcome(ok,100),"late");assert.equal(outcome(ok,101),"held");
    assert.equal(hull(clipBox([0,0,18],basis)).length,4);
    const a=.15,tilted=[Math.cos(a),0,Math.sin(a),0,1,0,-Math.sin(a),0,Math.cos(a)];
    const p=clipBox([0,0,15],tilted);
    assert.equal(p.length,8);
    assert.ok(p.every(x=>x[2]===0||x[2]===30));
  }
});

test("FR3 signed settings and pair links round trip for every scored row",()=>{
  for(const r of board.values()){
    const key={...preset,...forRow(r),a:modeOf(r),b:"knownOffset"};
    const url=sceneURL("https://example.org/?lang=ko&theme=light#map",key);
    assert.equal(url.searchParams.get("lang"),"ko");
    const {state,repaired}=selection(url.search);
    assert.equal(repaired,false);assert.deepEqual(state,key);
    const pair=selectPair(rows,state);
    assert.equal(pair[0],r);assert.equal(pair[1].reference,"knownOffset");
  }
  for(const q of ["x=1.7","ms=-2","ms=99","ms=4002","seed=42","c=","x=0&x=0","family=__proto__","a=probe-both"])
    assert.equal(selection(q).repaired,true);
});

test("Paired 27-cell maps sum to each 162-pair report stratum",()=>{
  for(const block of Object.keys(blocks))for(const freeze of freezes){
    const t=summary.blocks[block][freeze],changes=[];
    for(let i=0;i<4;i+=2){
      const [a,b]=modes.slice(i,i+2),sum={gain:0,lost:0,n:0};
      for(const c of clearances)for(const seed of seeds){
        const view=counts(rows,{...preset,block,freeze,a,b,c,seed});
        for(const k in sum)sum[k]+=view[k];
      }
      const group=t.wrist[a.split("-")[0]];
      assert.equal(sum.n,162);assert.equal(sum.gain,group.gains);assert.equal(sum.lost,group.losses);
      changes.push(sum.gain-sum.lost);
    }
    assert.equal(changes[1]-changes[0],t.interaction);
  }
});

test("Same FR3 WebAssembly replay, both signs and matched controls",async()=>{
  const rig=await createRig(bytes("../../"+spec.model));
  try{
    for(const change of [{},{x:1.6},{block:"coarse",family:"diamond",freeze:50},{family:"square",block:"axial"}]){
      const [a,b]=selectPair(rows,{...preset,...change});
      const packet=rig.prepare(a,{save:true});
      const trials=[a,b,a].map(r=>rig.finish(load(r)(packet,r.freezeMs)));
      assert.deepEqual(trials[0].summary,trials[2].summary);
      for(const [i,r] of [a,b].entries()){
        const t=trials[i];
        assert.deepEqual(crosscheck(t.summary,r),[]);
        assert.equal(t.trace.length,2001);
        assert.equal(t.trace.at(-1).load,null);
        assert.equal(t.trace.at(-1).ms,4000);
        assert.equal(t.trace.find(s=>s.active)?.ms??null,r.firstContactMs);
        assert.equal(t.trace.slice(1900).filter(s=>s.seated).length,r.seatedSamples);
        assert.ok(t.trace.every((s,k)=>s.ms===2*k));
      }
      assert.deepEqual(trials[0].trace.slice(0,1150),trials[1].trace.slice(0,1150));
    }
  }finally{rig.dispose();}
});

import {peak,fineCSV} from "./public/lab/shapes/substeps.js";
import {contrast} from "./public/lab/shapes/study.js";

test("Every clickable gain and loss belongs to the requested FR3 stratum",()=>{
  for(const block of Object.keys(blocks))for(const freeze of freezes){
    const t=summary.blocks[block][freeze];
    for(const [subset,expected] of [["all",t],...shapes.map(f=>[f,t.byFamily[f]]),
      ...seeds.map(s=>["s"+s,t.bySeed[s]]),...clearances.map(c=>["c"+c,t.byClearance[c]])]){
      const view=contrast(rows,block,freeze,subset);
      assert.equal(view.net,expected.interaction);
      assert.equal(view.n,expected.n);
      for(const [i,g] of view.groups.entries()){
        const name=i?"probe":"straight";
        assert.equal(g.gains.length,expected.wrist[name].gains);
        assert.equal(g.losses.length,expected.wrist[name].losses);
        for(const [a,b] of [...g.gains,...g.losses]){
          assert.equal(a.packet,b.packet);assert.equal(a.seed,b.seed);
          assert.equal(a.demo,name);assert.equal(b.demo,name);
          assert.equal(a.signals,"joints");assert.equal(b.signals,"both");
        }
      }
    }
  }
});

test("FR3 substep audit covers every existing trial and does not modify the inputs",async()=>{
  const checks=json("data/substeps.json");
  assert.equal(hash(bytes("data/sampling.csv")),checks.samplingSha256);
  assert.equal(checks.rows,rows.size);
  assert.equal(checks.trialsAdded,0);
  for(const name of Object.keys(blocks)){
    const t=checks.blocks[name];
    assert.equal(t.learned.disagreedHolds+t.references.disagreedHolds,0);
  }
  const example=checks.blocks.primary.learned.example;
  assert.equal(example.densePeakUs,3998250);
  const pair=selectPair(rows,{...preset,x:-3.2,c:.4,family:"square",a:"straight-joints",b:"straight-both"});
  assert.equal(pair[1].id,example.id);
  const rig=await createRig(bytes("../../"+spec.model));
  try{
    const signal=rig.prepare(pair[0],{save:true});
    const actual=pair.map(r=>rig.finish(load(r)(signal,0)));
    const high=peak(actual[1].fine);
    assert.ok(Math.abs(high.value-example.densePeakN)<1e-5);
    assert.equal(high.us,example.densePeakUs);
    for(const result of actual){
      assert.equal(result.fine.wall.length,16000);
      for(let i=0;i<2000;i++){
        assert.equal(result.fine.wall[i*8],result.trace[i].load);
        assert.equal(result.fine.wrist[i*8],result.trace[i].wrist);
      }
    }
    assert.equal(fineCSV(actual).trim().split("\n").length,16001);
    const signal2=rig.prepare(pair[0],{save:false});
    assert.deepEqual(signal2,signal);
    assert.deepEqual(rig.finish(load(pair[1])(signal2,0)).summary,actual[1].summary);
  }finally{rig.dispose();}
});
