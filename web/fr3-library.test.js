import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {grid,cases,signals,added,delayFile,restored,restoreFile} from "./public/lab/wrist/protocol.js";
import {parse as parseWrist} from "./public/lab/wrist/view.js";
import {modes} from "./public/robots/foothold/protocol.js";
import {parsed as parseFoot} from "./public/robots/foothold/state.js";
import {parsed as parseTiming} from "./public/robots/foothold/clocks/study.js";
import {studyData} from "./foothold-files.js";
import {collection,collections,describe,distribution,group,isWeight,metricKeys,metricNote,parseSheet,stepUs,subsetCsv,
  ordered,settingsFor,trialLink,validPath,verdict} from "./public/lab/data/library.js";
const insertion=["study.csv",...["continuous","train","test","bias"].map(n=>"feedback/"+n+".csv"),
  ...[15,50,100].map(n=>"stress/sweep-"+n+".csv"),...[17,37,79,101].map(n=>"seeds/flow-"+n+".csv")];
const instrumented=["scores.csv","dt-1000us.csv","dt-500us.csv","dt-250us.csv","seeds.csv","fixtures.csv"];
const balance=["sweep.csv",...[2000,1000,500,250].map(us=>"native/dt-"+us+"us.csv")];
const step=["grid.csv",...["clean","coarse","frozen"].flatMap(s=>[s+".csv","native/"+s+".csv"])];
const wrist=["ridge.csv",...Object.keys(cases).map(s=>s+".csv"),...added.map(delayFile),...restored.map(restoreFile)];
const foothold=["support.csv","estimates.csv","registration.csv"];
const clocks=["pairs.csv","switches.csv","horizons.csv","placements.csv"];
const files={insertion,probe:instrumented,transfer:instrumented,balance,step,wrist,foothold,clocks};
const page=new URL("https://example.org/lab/data/");

test("the table sorts numbers, preserves ties and leaves blanks at the end",()=>{
  const rows=["","7","-1","10","7",""].map((value,i)=>({value,i}));
  const sort=direction=>ordered(rows,"value",direction).map(r=>r.i);
  assert.deepEqual(sort("asc"),[2,1,4,3,0,5]);
  assert.deepEqual(sort("desc"),[3,1,4,2,0,5]);
  assert.deepEqual(sort(""),[0,1,2,3,4,5]);
  const records=Array.from({length:150},(_,i)=>({impulseNs:String(i%2),dxMm:String(i),timeMs:String(i%3)}));
  const sheet={records,fields:Object.keys(records[0])};
  assert.deepEqual(settingsFor(sheet,collection("transfer")),{timeMs:["0","1","2"]});
  assert.deepEqual(settingsFor(sheet,collection("balance")).impulseNs,["0","1"]);
});

test("Only recognized relative data paths and experiment identifiers can be selected",()=>{
  for(const path of ["../data.zip","https://host/a.bin","//host/file.json","path\\file.csv","a.csv?b","%2e%2e/t.csv","w.js"]){
    assert.equal(validPath(path),false);
  }
  assert.equal(collection("missing"),collections[0]);
  assert.equal(collection("probe").trial,"scores.csv");
  assert.equal(collection("transfer").trial,"dt-250us.csv");
  assert.equal(isWeight({path:"windows.bin"}),false);
  assert.equal(isWeight({path:"sweep-17.bin"}),true);
  assert.equal(group({path:"wrenchmix-37.bin"}),"Weights");
  assert.equal(group({path:"native.json"}),"Checks");
  assert.equal(validPath("feedback/motion.bin.gz"),true);
  assert.equal(validPath("feedback/motion.bin.gz.gz"),false);
  assert.equal(isWeight({path:"feedback/motion.bin.gz"}),false);
  assert.equal(stepUs("native/dt-250us.csv",collection("balance")),250);
  assert.equal(describe({path:"jointsmix-37.bin"}),"Joints · mixed · seed 37");
  assert.throws(()=>parseSheet("a,b\n1\n",{rows:1,columns:["a","b"]}),/Malformed/);
  assert.throws(()=>parseSheet("a,b\n1,2\n",{rows:2,columns:["a","b"]}),/metadata/);
});

test("Distribution bins include their lower boundary and the last maximum, while blank values stay separate",()=>{
  const rows=["-1","-0.5","0","0.5","1","","NaN"].map(value=>({value}));
  const summary=distribution(rows,"value",4);
  assert.deepEqual(summary.bins.map(x=>x.rows.length),[1,1,1,2]);
  assert.deepEqual(summary.missing,rows.slice(-2));
  assert.equal(summary.median,0);
  assert.equal(distribution(rows.slice(0,2),"value").median,-.75);
  assert.equal(distribution(rows.slice(2,3),"value").bins.length,1);
  assert.equal(distribution([],"value").median,null);
  assert.equal(distribution(rows.slice(-2),"value").n,0);
});

for(const source of collections)test("All "+source.key+" tables preserve rows, labels and exact replay links",()=>{
  let n=0,playable=0;
  for(const path of files[source.key]){
    assert.ok(validPath(path));
    const url=new URL("./public/lab/data/"+source.base+path,import.meta.url);
    const csv=readFileSync(url,"utf8");
    const lines=csv.trimEnd().split(/\r?\n/);
    const sheet=parseSheet(csv,{path,rows:lines.length-1,columns:lines[0].split(",")});
    if(source.key==="foothold"){
      const sites=settingsFor(sheet,source).site;
      if(path==="registration.csv")assert.equal(sites,undefined);
      else assert.deepEqual(sites,Array.from({length:2588},(_,i)=>String(i)));
    }
    const keys=metricKeys(sheet.fields);
    assert.ok(keys.length);
    for(const key of keys)assert.ok(metricNote(key,source));
    const metric=sheet.fields.includes("marginMm")?"marginMm":keys[0];
    const result=distribution(sheet.records,metric);
    assert.equal(result.bins.reduce((s,b)=>s+b.rows.length,0)+result.missing.length,sheet.records.length);
    for(const b of result.bins)for(const r of b.rows){
      const v=Number(r[metric]);
      assert.ok(v>=b.lo&&(b.last?v<=b.hi:v<b.hi));
    }
    assert.equal(subsetCsv(sheet,sheet.records).replaceAll("\r",""),lines.join("\n")+"\n");
    for(const r of sheet.records){
      n++;
      assert.ok(verdict(r));
      const href=trialLink(source,path,r);
      if(["fixtures.csv","seeds.csv","feedback/train.csv","grid.csv"].includes(path)||path.startsWith("native/")){
        assert.equal(href,null);continue;
      }
      playable++;
      const target=new URL(href,page);
      assert.equal(target.origin,page.origin);
      const query=target.searchParams;
      if(source.key==="clocks"){
        const v=parseTiming(query);
        assert.equal(target.pathname,"/robots/foothold/clocks/");
        assert.deepEqual([v.site,v.d,v.a,v.b,v.terrain,v.rule,v.value],
          [+r.site,+r.draw,+r.a,+r.b,r.terrain,r.rule??"time",Number(r.value??600)]);
        assert.ok(v.terrain==="all"||v.terrain===studyData.positions[v.site].terrain);
      }else if(source.key==="foothold"){
        assert.equal(target.pathname,"/robots/foothold/");
        const v=parseFoot(query,studyData);
        assert.equal(v.a,Number(r.site));assert.equal(v.b,v.a);
        assert.equal(v.mode,"step");
        if(path==="support.csv"){
          assert.equal(modes[v.k],r.controller);
          assert.equal(v.d,Number(r.example));
        }else{
          assert.equal(v.method,r.controller);
          assert.equal(v.seed,Number(r.seed||1731));
          if(path==="registration.csv"){
            assert.deepEqual([v.dx,v.dy],[Number(r.xErrorMm),Number(r.yErrorMm)]);
            assert.equal(target.hash,"#alignment");
          }else assert.equal(target.hash,"#scan");
        }
      }else if(source.key==="balance"){
        assert.equal(target.pathname,"/robots/balance/");
        for(const [param,key] of [["a","phaseMs"],["angle","directionDeg"],["j","impulseNs"],["width","durationMs"]])
          assert.equal(query.get(param),r[key]);
        assert.equal(Number(query.get("b")),(Number(r.phaseMs)+50)%800);
        assert.equal(verdict(r),r.fallTime?"Fall":"No fall");
        if(r.fallTime)assert.equal(Number(query.get("ms")),Math.round(1000*Number(r.fallTime))-2400-Number(r.phaseMs));
      }else if(source.key==="wrist"){
        const v=parseWrist(query);
        assert.equal(target.pathname,"/lab/wrist/");
        assert.equal(v.a,r.controller);
        assert.equal(v.seed,Number(r.seed||1731));
        for(const [k,num] of Object.entries(grid[v.index]))assert.equal(num,Number(r[k]));
        if(path==="ridge.csv"){
          assert.equal(cases[v.s].start,Number(r.start));
          assert.equal(cases[v.s].length,Number(r.length));
        }else if(path.startsWith("duration/"))assert.equal(path,delayFile(signals[v.s].length*10));
        else if(path.startsWith("restore/")){
          assert.equal(path,restoreFile(v.restore));
          assert.equal(v.a,v.b);
          assert.equal(v.s,"tail");
          assert.ok(v.pair);
        }else assert.equal(path,v.s+".csv");
      }else if(source.key==="insertion"){
        const controller=path.startsWith("seeds/")?"Flow "+path.match(/\d+/)[0]:r.controller;
        assert.equal(query.get("ac"),controller);
        assert.equal(query.get("offset")??query.get("a"),r.offset);
        assert.equal(query.get("tau")??query.get("at"),r.timeMs);
        if(r.friction){
          assert.equal(query.get("study"),"stress");
          assert.equal(query.get("mu"),r.friction);
          assert.equal(query.get("tilt"),r.tiltDeg);
        }
        if(path.endsWith("bias.csv"))assert.equal(query.get("bias"),"0.75");
      }else{
        assert.equal(target.pathname,"/lab/"+source.key+"/");
        assert.equal(query.get("a"),r.controller);
        for(const [field,key] of [["x","dxMm"],["y","dyMm"],["c","clearanceMm"],["t","timeMs"]]){
          assert.equal(query.get(field),r[key]);
        }
        if(source.key==="step"){
          assert.equal(query.get("ra")+".csv",path);
          assert.equal(query.get("rb"),query.get("ra"));
          assert.equal(query.get("sa"),r.seed||"1731");
        }else assert.equal(Number(query.get("us")),stepUs(path,source));
      }
    }
  }
  assert.equal(n,{insertion:16605,probe:74544,transfer:56384,balance:20484,step:101376,wrist:145408,foothold:67513,clocks:31881}[source.key]);
  assert.equal(playable,{insertion:16419,probe:48552,transfer:32768,balance:4096,step:50176,wrist:145408,foothold:67513,clocks:31881}[source.key]);
});
