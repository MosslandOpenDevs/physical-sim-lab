import test from "node:test";
import assert from "node:assert/strict";
import {readFile,mkdtemp,rm,writeFile,mkdir,symlink} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {hash} from "./public/robots/landing-grid/integrity.js";
import {Sweep} from "./public/robots/landing-grid/pool.js";
import {initial,parseView,permalink} from "./public/robots/landing-grid/selection.js";
import {crossSection,slice,inspectTarget} from "./public/robots/landing-grid/section.js";
import {trial} from "./public/robots/landing-grid/trial.js";
import {validateEntry,signature,paramsOf,withGains,validFilename,readEntry,readTable,ordered,poses,key,
  preview,presets,modelSha256,statistics,rank,checkRow,csv,summarizePair,rules} from "./public/robots/landing-grid/protocol.js";
import {columns,readGrid} from "./public/robots/landing/probes.js";
import {references,createLandingProbe} from "./public/robots/landing/challenge.js";
import {compile,entries,lookup,environment} from "./run-landing-grid.js";

const read=name=>readFile(new URL("./public/robots/"+name,import.meta.url));
const fixture=id=>read("landing-grid/data/"+id+".csv").then(String);
const stored=Object.fromEntries(await Promise.all(Object.keys(presets).map(async id=>[id,readTable(await fixture(id))])));
const bytes=await read("assets/go2.mjb");
const json=value=>Buffer.from(JSON.stringify(value));

test("780 releases, 396 mirror groups, 24 previews and 2,340 checked rows",async()=>{
  assert.equal(await hash(bytes),modelSha256);
  assert.equal(rules.trial,"go2-landing-v1");
  assert.equal(poses.length,780);assert.equal(preview.length,24);
  assert.equal(new Set(ordered.map(key)).size,780);
  assert.equal(new Set(poses.map(p=>p.baseCm+"/"+Math.abs(p.rollDeg))).size,396);
  assert.deepEqual(ordered.slice(0,24),preview);
  assert.ok(preview.every(p=>[40,48,64,80].includes(p.baseCm)&&[8,28,31].includes(Math.abs(p.rollDeg))));
  const legacy=readGrid(String(await read("landing/recovery.csv")));
  const totals=[[752,28,680,788],[746,34,668,846],[754,26,690,800]];
  for(const [i,id] of Object.keys(presets).entries()){
    const table=stored[id],s=statistics(table.values());
    assert.deepEqual([s.passes,s.contact,s.p90Ms,s.p95Ms],totals[i]);
    assert.equal(s.unstable,0);assert.equal(s.runs,780);
    assert.equal(csv(table.values()),await fixture(id));
    for(const [index,row] of table){
      assert.equal(index,key(row));
      if(i===2)continue;
      const previous=legacy.get(row.baseCm+"/"+row.rollDeg)[i];
      for(const k of columns)if(k!=="controller")assert.equal(row[k],previous[k]);
    }
  }
  const {counts,common,valid}=summarizePair(stored.reference,stored.example);
  assert.deepEqual(valid,[752,754]);
  assert.equal(counts.right,2);assert.equal(counts.left,0);
  assert.equal(common[0].passes,752);assert.equal(counts.fasterLeft,452);
  assert.equal(counts.neither,26);
  const broken=await fixture("reference");
  assert.throws(()=>readTable(broken.replace("36,-32","36,-31")));
  assert.throws(()=>readTable(broken.split("\n").slice(0,-3).join("\n")));
  for(const update of [{nonFootMs:null},{firstGapMm:Infinity},{nonFootSamples:0},{stableMs:0},{firstGeom:0}]){
    assert.throws(()=>checkRow({...stored.reference.get(0),...update}));
  }
});

test("new integrations agree with the stored records, including contacts and a later recovery",async()=>{
  const cases=[[40,8],[40,28],[40,-31],[40,31],[48,31],[80,32]];
  for(const [baseCm,rollDeg] of cases){
    const pose={baseCm,rollDeg};
    for(const [id,entry] of Object.entries(presets)){
      const {row,trace}=await trial(bytes,entry,pose,true);
      assert.deepEqual(row,stored[id].get(key(pose)));
      assert.equal(trace.feet.length,1501);
      assert.equal(2*trace.feet.findIndex(Boolean),row.firstFootMs);
      assert.equal(trace.contacts.filter(Boolean).length,row.nonFootSamples);
      if(row.nonFootMs!==null)assert.equal(trace.contacts[row.nonFootMs/2].geom,row.firstGeom);
      if(row.finalStableMs!==null){
        assert.equal(trace.stable.slice(row.finalStableMs/2).every(Boolean),true);
        assert.equal(trace.stable[row.finalStableMs/2-1],0);
      }
    }
  }
  const row=stored.reference.get(key({baseCm:40,rollDeg:31}));
  assert.deepEqual([row.stableMs,row.nonFootMs,row.firstBody,row.nonFootSamples,row.finalStableMs],[null,1742,"RR_thigh",2,1966]);
  assert.equal(stored.example.get(key(row)).stableMs,1786);
  const invalid=await trial(bytes,references[3],{baseCm:40,rollDeg:8});
  assert.notEqual(invalid.row.failure,null);assert.equal(invalid.row.stableMs,null);
  for(const entry of [withGains([100,100,100,10,10,10,.3,-.3,.3]),withGains([0,0,0,0,0,0,-.3,-.3,-.3])])
    assert.ok((await trial(bytes,entry,{baseCm:80,rollDeg:-32})).row);
});

test("vertical sections recover the physical separation for both sides at 1,742 ms",async()=>{
  const pose={baseCm:40,rollDeg:31},index=key(pose);
  const rows=[stored.reference.get(index),stored.example.get(index)];
  for(const [i,entry] of [presets.reference,presets.example].entries()){
    const run=await createLandingProbe(bytes,entry,{height:.4,rollDeg:31});
    try{
      run.advanceTo(1.742);
      const target=inspectTarget(run,rows.map(row=>({row})));
      assert.equal(target.name,"RR_thigh");
      const section=crossSection(run,target.index);
      assert.ok(Math.abs(section.gapMm-[rows[0].firstGapMm,18.942905][i])<1e-5);
      assert.ok(Math.abs(section.span(0)[0]*1000-section.gapMm)<1e-6);
      assert.equal(run.metrics().nonFoot,i===0);
    }finally{run.dispose();}
  }
  const unit=[1,0,0,0,1,0,0,0,1];
  for(const [shape,h] of [["box",3],["cylinder",2],["sphere",1]]){
    const section=slice(shape,[1,2,3],[1,1,7],unit);
    assert.deepEqual(section.span(0),[7-h,7+h]);
    assert.equal(section.span(5),null);
  }
  assert.throws(()=>slice("mesh",[],[],unit));
});

test("success count, successful P90 and competition ties never turn a failure into zero ms",()=>{
  const ids=["z","b","a","q","n"];
  const scores=rank([[0,null],[731,690],[731,690],[731,700],[737,820]]
    .map(([passes,p90Ms],i)=>({id:ids[i],passes,p90Ms})));
  assert.deepEqual(scores.map(r=>[r.id,r.rank]),[["n",1],["a",2],["b",2],["q",4],["z",null]]);
  const none=statistics([{failure:"No stable finish",stableMs:null}]);
  assert.equal(none.p90Ms,null);assert.equal(none.unstable,1);
  assert.equal(statistics(Array.from({length:10},(_,i)=>({stableMs:100-i*2}))).p90Ms,98);
});

test("only bounded numeric entries and Unicode labels, excluding paths or executable fields",async t=>{
  const input={...presets.example,name:"서울 研究室 3"};
  assert.deepEqual(readEntry(json(input)),input);
  assert.equal(signature(input),signature(presets.example));
  for(const bad of [{x:0},{name:""},{name:"a".repeat(41)},{name:"<run>"},{name:"=formula"},
    {kp:[101,0,1]},{kp:["1",0,1]},{kd:[0,11,1]},{offset:[0,0,0,.2]},{offset:[-.31,.1,0]}]){
    assert.throws(()=>readEntry(json({...input,...bad})));
  }
  assert.throws(()=>validateEntry({...input,kp:[NaN,1,2]}));
  assert.throws(()=>readEntry(Buffer.from([255])));
  assert.throws(()=>readEntry(Buffer.alloc(4097)));
  for(const f of [".json","../foo.json","A.json","테스트.json","foo.js","x".repeat(41)+".json"])
    assert.equal(validFilename(f),false);
  const dir=await mkdtemp(join(tmpdir(),"landing-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,"user-test.json");
  await writeFile(file,json(input));
  const [row]=await entries(dir);
  assert.equal(row.inputSha256,await hash(json(input)));
  await symlink(file,join(dir,"alias.json"));
  await assert.rejects(entries(dir),/regular/);
});

test("shared links keep the model, time, gains and scales, with no participant identity",()=>{
  const state={...initial(),entry:withGains([30,20,40,2,2,3,-.12,1e-9,.2],"研究室 42"),locked:true,ms:3000,zoom:true};
  const url=permalink("https://example.org/grid/?name=person#test",state,"ko","light");
  assert.equal(url.hash,"");assert.equal(url.searchParams.has("name"),false);
  assert.equal(url.searchParams.get("model"),modelSha256);
  const restored=parseView(url.searchParams);
  assert.deepEqual(restored,{...state,entry:withGains(paramsOf(state.entry))});
  for(const s of ["v=old","model=1","height=42","height=40&height=44","ms=401","ms=-2","roll=-33",
    "ms=3002","view=something","locked=x","g=1,2,3","preset=__proto__","preset=example&g=0","g=Infinity","deadline=2602"])
    assert.throws(()=>parseView(new URLSearchParams(s)));
});

test("preview reuse, cancellation and an input edit cannot mix different jobs",async()=>{
  let calls=0;
  const solver=new Sweep(()=>({
    async solve(index){calls++;return {row:stored.example.get(index)};},close(){},
  }));
  await solver.run(presets.example,false,()=>{},2);
  assert.equal(calls,24);assert.throws(()=>solver.sorted());
  assert.equal(await solver.run(presets.example,true,()=>{if(solver.rows.size===31)solver.cancel();}),false);
  assert.equal(solver.rows.size,31);
  await solver.run(presets.example,true,()=>{},2);
  assert.equal(calls,780);assert.equal(solver.sorted().length,780);
  await solver.run(presets.reference,false,()=>{});
  assert.equal(calls,804);assert.equal(solver.rows.size,24);
  let resolve;
  const delayed=new Sweep(()=>({solve(){return new Promise(r=>{resolve=r;});},close(){}}));
  const work=delayed.run(presets.example,true,()=>assert.fail("stale record"));
  delayed.clear();resolve({row:stored.example.get(key(preview[0]))});
  assert.equal(await work,false);assert.equal(delayed.rows.size,0);
});

test("trusted records are scoped to runtime and gain vector, never an entry name",async t=>{
  const root=await mkdtemp(join(tmpdir(),"grid-check-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const dir=join(root,"inputs"),cache=join(root,"cache"),output=join(root,"report");
  await mkdir(dir);await mkdir(cache);
  const {fingerprint}=await environment();
  for(const [id,entry] of Object.entries(presets)){
    const record=await hash(fingerprint+" "+signature(entry));
    const file=join(cache,record+".json"),text=await fixture(id);
    await writeFile(file,json({id:record,sha256:"0",text}));
    assert.equal(await lookup(cache,record),undefined);
    await writeFile(file,json({id:record,sha256:await hash(text),text}));
  }
  await writeFile(join(dir,"lab.json"),json({...presets.example,name:"New name"}));
  const {board,events}=await compile({dir,cache,output,log:()=>{}});
  assert.equal(board.mode,"evaluated");assert.equal(board.results.length,3);
  assert.equal(board.results.some(r=>r.id==="example"),false);
  assert.ok(events.every(e=>e.action==="reuse"));
  assert.equal(board.results[0].sha256,board.example.sha256);
  assert.equal(board.results[0].rank,1);
  const local=await compile({dir,cache,output:join(root,"offline"),local:true,log:()=>{}});
  assert.equal(local.board.results.length,2);
});

test("holding trajectories fixed and changing a physics margin can give different counts",async()=>{
  const {rescore,cutoffs,compareMargins,recordedStudy,rerun}=await import("./public/robots/landing-grid/sensitivity.js");
  const info=JSON.parse(await read("landing-grid/margins/recap.json"));
  assert.equal(info.rawSha256,await hash(await read("landing-grid/margins/native.csv")));
  const refs=await Promise.all(Object.keys(presets).map(async id=>({id,source:"reference",sha256:await hash(await fixture(id))})));
  const profiles=recordedStudy(info,{results:refs.slice(0,2),example:refs[2]});
  assert.equal(profiles.length,6);
  for(const [i,profile] of profiles.entries())for(const [id,rows] of Object.entries(stored)){
    const {fixed,rerun:actual}=profile.controllers[id];
    assert.equal(rescore(rows,cutoffs[i]),fixed);
    assert.equal(rerun(profile,presets[id],fixed).rerun,actual);
  }
  assert.throws(()=>rescore(stored.reference,1.05));
  assert.equal(compareMargins(stored.reference,new Map()),null);
  const {pairs,sensitive}=compareMargins(stored.reference,stored.example);
  assert.equal(sensitive,true);assert.deepEqual(pairs.map(c=>c[0]),[752,752,753,754,754,754]);
  assert.deepEqual(profiles.map(p=>p.controllers.reference.rerun),[752,752,752,753,754,754]);
  assert.equal(profiles[3].controllers.reference.disagreements[0].flagMs,1750);
  assert.equal(compareMargins(stored.reference,stored.damped).sensitive,false);
  assert.equal(rerun(profiles[0],references[2],0),null);
});

test("audit all fields in pose order and separate score changes from diagnostics",async()=>{
  const {compareRows}=await import("./public/robots/landing-grid/audit.js");
  const a=stored.reference,b=structuredClone(new Map([...a].reverse()));
  assert.deepEqual(compareRows(a,b),{scores:0,changes:[]});
  b.get(0).peakTiltDeg-=1;
  b.get(3).stableMs=100;
  b.get(779).failure="Changed";
  const {scores,changes}=compareRows(a,b);
  assert.equal(scores,2);
  assert.deepEqual(changes.map(c=>key(c.pose)),[0,3,779]);
  assert.deepEqual(changes.map(c=>c.fields),[["peakTiltDeg"],["stableMs"],["failure"]]);
  b.set(1,b.get(2));
  assert.throws(()=>compareRows(a,b),/Misplaced/);
  b.delete(1);
  assert.throws(()=>compareRows(a,b),/Incomplete/);
});

test("comparison links pin the stored opponent across rank changes without exposing names",async()=>{
  const {baseline,findOpponent,baseId}=await import("./public/robots/landing-grid/opponent.js");
  const record="a1".repeat(32);
  const entry={...presets.example,name:"Test lab"};
  const item={record,rank:2,entry,source:"submission",id:"entry-jane"};
  const state={...initial(),base:baseId(item),opponent:item};
  const url=permalink("https://example.org/grid/",state,"ko","light");
  assert.equal(url.searchParams.get("base"),record);
  assert.doesNotMatch(url.href,/jane|Test/);
  const restored=parseView(url.searchParams);
  restored.opponent=findOpponent([{...item,rank:1}],restored.base);
  assert.deepEqual(baseline(restored),entry);
  assert.deepEqual(baseline(initial()),presets.reference);
  assert.throws(()=>findOpponent([],record));
  for(const id of ["__proto__","entry-jane",record+"a",record.slice(1)])
    assert.throws(()=>parseView(new URLSearchParams({base:id})));
});

test("pose shortcuts rank time gaps only on mutual successes and preserve deterministic ties",async()=>{
  const {highlights}=await import("./public/robots/landing-grid/opponent.js");
  const a=stored.reference,b=stored.example;
  const groups=highlights(a,b);
  assert.deepEqual(groups,highlights(a,new Map([...b].reverse())));
  assert.deepEqual(Object.values(groups).map(rows=>rows.length),[0,2,452,36]);
  assert.deepEqual(groups.fasterRight[0],{index:131,delta:60,when:1506});
  assert.deepEqual(groups.fasterLeft[0],{index:387,delta:14,when:792});
  assert.deepEqual(groups.right.map(row=>row.index),[66,128]);
  assert.deepEqual(highlights(b,a).left,groups.right);
  assert.equal(highlights(a,new Map()).right.length,0);
});
