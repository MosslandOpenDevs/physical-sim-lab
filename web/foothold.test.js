import test from "node:test";
import assert from "node:assert/strict";
import {sha} from "./fr3-weights.js";
import {studyData as data,asset,buffer,json,report,sampling} from "./foothold-files.js";
import {study,nDraws,nSites,code,summary,flag,rigIndex,locate,sitesOf,offset,seeds,pitches,modes,
  dtUs,paired,modelFile} from "./public/robots/foothold/protocol.js";
import {inspect,opening,parsed,focus,query,settings,next,preset,pick} from "./public/robots/foothold/state.js";
import {label,support,foot} from "./public/robots/foothold/physics.js";
import {applyModel,checkScores,scanPair,rowIndex,shiftedScan} from "./public/robots/foothold/registration.js";
import {features,fullGrid} from "./public/robots/foothold/predict.js";
import {traceCSV} from "./public/robots/foothold/record.js";
import {heat,heatInk} from "./public/robots/foothold/plots.js";
import {verify,reproduce} from "./verify-foothold.js";
import {evaluateMix,byDraw,mixes,winningRegions,combineMix,sensitivityCSV} from "./public/robots/foothold/mixture.js";
import {mergeAudits,verifyDrops} from "./public/robots/foothold/audit.js";

const table=json("registration.json");
const close=(x,y,eps=1e-12)=>assert.ok(Math.abs(x-y)<=eps,[x,y,eps].join(" "));
const parse=s=>parsed(new URLSearchParams(s),data);
const add=(a,b)=>a+b;

test("Seven independent checks and the strict edges of the acceptance region",()=>{
  const edge={firstS:0,roll:15*Math.PI/180,pitch:-25*Math.PI/180,tilt:10*Math.PI/180,
    heightM:-.25,limit:false,triangleM2:1e-6,slideM:.04};
  assert.deepEqual(label(edge),{flags:0,code:0});
  const failures=[{firstS:-1},{roll:-1},{pitch:1},{tilt:1},{limit:true},{triangleM2:.999e-6},{slideM:.040000001}];
  for(let f=0;f<128;f++){
    const state=Object.assign({},edge,...failures.filter((_,i)=>f&(1<<i)));
    assert.deepEqual(label(state),{flags:f,code:code(f)});
  }
  assert.equal(label({...edge,heightM:-.250001}).flags,1);
  assert.equal(support([]),0);
  assert.equal(support([[0,1],[1,2],[2,3],[3,4]]),0);
  const corners=[[0,0,-4],[.18,0,0],[.18,.07,1],[0,.07,10]];
  close(support(corners),.0063);close(support(corners.reverse()),.0063);
});

test("All native files agree with release poses, outcome masks and all 20,704 support counts",()=>{
  assert.equal(data.spec.engine,"MuJoCo 4.1.0");
  const fields=data.spec.fields,seen=new Set(),runtime=json("runtime.json");
  let rows=0,holds=0;
  for(const g of Object.values(data.terrains)){
    for(const loc of data.positions.slice(g.start,g.start+g.sites)){
      const {yaw,ix,iy,index,launch}=loc;
      assert.equal(locate(g,yaw,ix,iy),index);
      assert.equal(sitesOf(data,index).length,g.block);
      assert.ok(launch.every(Number.isFinite));
      close(Math.hypot(...launch.slice(3,7)),1);
      close(Math.hypot(...launch.slice(7,9)),.15);
      close(launch[9],-.30);
      seen.add(index);
    }
    for(const us of dtUs){
      const name="records/"+g.name+"-"+us+".bin";
      const records=asset(name,g.files[name]);
      assert.equal(records.length,g.sites*4*nDraws*fields.length*4);
      for(const [k,mode] of modes.entries()){
        const counts=[0,0,0,0],file=modelFile(g,k);
        assert.ok(asset(file,g.files[file]).length>1000);
        for(let i=0;i<g.sites;i++){
          const site=g.start+i,local=[0,0,0,0];
          const start=rigIndex(us,k,site,0);
          for(let d=0;d<nDraws;d++){
            const pos=((k*g.sites+i)*48+d)*fields.length*4;
            const flags=records.readFloatLE(pos+4),state=records.readFloatLE(pos);
            if(flags!==data.flags[start+d]||state!==code(flags)||!Number.isInteger(flags))
              assert.fail([g.name,k,i,d].join("/"));
            if(records.readFloatLE(pos+12)<records.readFloatLE(pos+16)||records.readFloatLE(pos+44)<0||
              records.readFloatLE(pos+48)<0||records.readFloatLE(pos+52)>.6001)
              assert.fail("Out of range physical record");
            local[state]++;counts[state]++;rows++;
          }
          assert.deepEqual(local,summary(data,us,k,site));
        }
        const saved=runtime.results[[g.name,us,mode].join("/")];
        assert.deepEqual(counts,report.outcomes[g.name][us][mode]);
        assert.equal(counts[0],saved.nativeHeld);assert.equal(counts[0],saved.wasmHeld);
        assert.equal(saved.flagChanges,0);
        holds+=counts[0];
      }
    }
  }
  assert.equal(seen.size,2588);assert.equal(rows,993792);assert.equal(holds,258501);
  assert.equal(runtime.totals.traces,20704);
  assert.equal(runtime.flagsSha256,sha(asset("flags.bin")));
});

test("Opening and paired comparisons identify the same draws after a URL round trip",()=>{
  for(const v of [opening,inspect,{...opening,mode:"upright",aim:"a",camera:[.52,1.13,.7],outer:23,center:59},
    {...opening,method:"Pitch20",pitch:20,region:"edge",basis:1000,dx:20,dy:-10,us:1000,ms:499,d:34}]){
    assert.deepEqual(parsed(query(v),data),v);
  }
  assert.deepEqual(parse("a=-1&b=cat&pitch=25&dx=21&seed=2&k=&us=0&d=48&ms=601&region=0&outer=88&center=99&camera=4,0,3"),opening);
  assert.equal(parse("mode=step&us=1000&ms=359").ms,360);
  assert.equal(parse("a=0&b=501").b,0);
  assert.equal(parse("a=489&b=1443").b,489);
  const f=focus(data,opening);
  assert.equal(f.changed,0);assert.deepEqual(f.draws[29],[113,0]);
  assert.deepEqual(f.counts,[0,0,45,3]);
  assert.equal(f.first[0],3);assert.equal(f.second[0],48);
  assert.deepEqual(f.predictions,[.24718818068504333,.24718818068504333]);
  assert.deepEqual(focus(data,{...opening,us:1000}).second[0],46);
  assert.equal(next(f.list,47),f.list[0]);
  assert.equal(next([],9),9);
  const slope=paired(data,...settings({...opening,mode:"ankle",a:2584}));
  assert.deepEqual([slope.first[0],slope.second[0]],[0,39]);
  const tiles=paired(data,...settings({...opening,mode:"step",a:2491}));
  assert.deepEqual([tiles.first[0],tiles.second[0]],[25,37]);
  for(const g of Object.values(data.terrains))for(const angle of data.spec.anglesDeg){
    const {a,b}=preset(data,opening,g.name,angle);
    assert.equal(data.positions[a].yaw,angle);assert.equal(data.positions[b].terrain,g.name);
    assert.equal(pick(data,a,angle),a);
  }
});

test("Changing sensor pitch changes no physics and removes some indistinguishable pairs",()=>{
  for(const [j,pitch] of pitches.entries()){
    const v={...opening,pitch,method:"Pitch"+pitch},f=focus(data,v);
    assert.equal(f.changed,[0,9,36][j]);
    assert.equal(f.scans[0].values.length,[28,91,325][j]);
    assert.deepEqual(settings(v),settings(opening));
    assert.equal(fullGrid(f.scans[0]).length,325);
    assert.equal(features(f.method,f.scans[1]).length,330);
    let count=0,matches=0;
    for(const g of Object.values(data.terrains)){
      const cells=new Map();
      for(const site of data.positions.slice(g.start,g.start+g.sites)){
        const values=offset(data,site.index,pitch).values.map(Math.fround);
        const key=[site.yaw,...values].join(",");
        const held=summary(data,2000,3,site.index)[0];
        const prev=cells.get(key)??[];
        matches+=prev.length;
        count+=prev.filter(n=>held!==n).length;
        cells.set(key,[...prev,held]);
      }
      for(const [a,b,gain,split] of report.sampling[g.name][pitch].examples){
        const info=focus(data,{...v,a,b});
        assert.equal(info.changed,0);assert.equal(info.list.length,split);
        assert.equal(info.second[0]-info.first[0],gain);
      }
    }
    assert.equal(count,[776,233,196][j]);assert.equal(matches,[4765,3308,3207][j]);
  }
  assert.throws(()=>features("Pitch10",offset(data,489,40)),/resolution/);
  assert.throws(()=>offset(data,489,15),/height sensor/);
});

test("Scores reproduce per-drop Brier, per-site absolute error and bin-weighted calibration",()=>{
  assert.equal(report.methods.length*nSites,46584);
  for(const us of dtUs){
    const held=data.positions.map(p=>summary(data,us,3,p.index)[0]);
    for(const [name,y] of Object.entries(data.predictions)){
      const ref=report.metrics.all[us][name];
      let brier=0,mae=0;
      const bins=Array(10).fill(0);
      y.forEach((p,i)=>{
        assert.ok(p>=0&&p<=1);
        const rate=held[i]/48;
        brier+=rate*(1-p)**2+(1-rate)*p*p;mae+=Math.abs(p-rate);
        bins[Math.min(9,Math.floor(10*p))]+=p-rate;
      });
      assert.equal(ref.sites,nSites);assert.equal(ref.held,held.reduce(add,0));
      close(brier/nSites,ref.brier);close(mae/nSites,ref.mae);
      close(bins.map(Math.abs).reduce(add,0)/nSites,ref.ece);
    }
  }
});

test("Shifted measurements use the local foot axes and verify against the frozen network",()=>{
  const loc=data.positions[1189],g=data.terrains[loc.terrain];
  assert.equal(loc.yaw,90);
  const original=offset(data,loc.index,10),moved=shiftedScan(g,loc,10,20,10);
  close(moved.points[0][0]-original.points[0][0],-.010);
  close(moved.points[0][1]-original.points[0][1],.020);
  checkScores(table,sha(asset("report.json")));
  assert.throws(()=>checkScores({...table,scores:table.scores.slice(1)},table.reportSha256));
  for(const [index,s] of table.scores.entries()){
    assert.equal(rowIndex(+s.controller.slice(5),s.seed,s.xErrorMm,s.yErrorMm),index);
  }
  for(let i=0;i<=1000;i++){
    const x=i/1000,rgb=heat(x).match(/\d+/g).map(n=>n/255);
    const [r,g,b]=rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    const y=.2126*r+.7152*g+.0722*b;
    assert.ok((heatInk(x)==="#000000"?(y+.05)/.05:1.05/(y+.05))>=4.5);
  }
});

test("Measured scans and network inputs can be verified independently of the 3D renderer",async()=>{
  const m={...data,digest:path=>sha(asset(path))};
  for(const pitch of pitches)for(const seed of seeds){
    const v={...opening,pitch,seed,method:"Pitch"+pitch,dx:-20,dy:10};
    const name=v.method+"-"+seed,s=sampling.weights[name];
    const apply=applyModel(name,sampling,buffer(asset(s.file,s.sha256)));
    const scan=scanPair(m,v,focus(data,v),table,sampling,apply);
    const check=await verify(JSON.parse(JSON.stringify(scan)));
    assert.ok(check.maxAbsVsTorch<1e-5);
    scan.samples[0].shifted.input[4]+=.01;
    await assert.rejects(verify(scan),/Measurement mismatch/);
  }
});

test("Mixtures respect common loads, time steps and the choice of terrain weights",()=>{
  const rows=byDraw(data,table,buffer(asset("registration.bin",table.dataSha256)));
  assert.equal(Object.keys(rows).length,486);
  const check=(seed,region,basis,[center,,outer])=>evaluateMix(rows,{seed,region,basis,center,outer});
  for(const seed of seeds){
    for(const [point,best] of [[mixes.exact,10],[mixes.uniform,20],[mixes.far,40]]){
      const result=check(seed,"sites",2000,point);
      assert.equal(pitches[result.order.first],best);
      assert.equal(result.consistent,48);
      if(best===20)pitches.forEach((pitch,i)=>close(result.scores[i],table.aggregates["Pitch"+pitch+"-"+seed].all.brier));
    }
    const demo=check(seed,"terrains",2000,mixes.far);
    assert.equal(pitches[demo.order.first],20);
    assert.equal(sensitivityCSV(demo).trim().split("\n").length,50);
    if(seed===37){
      assert.ok(demo.low<0&&demo.high>0);
      assert.equal(demo.consistent,34);
      const finer=check(seed,"terrains",1000,mixes.far);
      assert.equal(pitches[finer.order.first],10);assert.equal(finer.consistent,22);
    }
    for(const region of ["sites","terrains",...Object.keys(data.terrains)]){
      for(const us of dtUs){
        const {scores,omit,corners}=check(seed,region,us,[45,22,33]);
        const fields=winningRegions(corners);
        let area=0;
        for(const [i,polygon] of fields.entries()){
          for(const [j,a] of polygon.entries()){
            const b=polygon[(j+1)%polygon.length];
            area+=.5*(a[0]*b[1]-b[0]*a[1]);
            close(a.reduce(add,0),100);
            assert.ok(a.every(v=>v>=-1e-12));
            const score=combineMix(corners[i],a);
            assert.ok(corners.every(y=>score<=combineMix(y,a)+1e-12));
          }
          close(omit.map(row=>row[i]).reduce(add,0)/nDraws,scores[i]);
        }
        close(area,5000,1e-8);
      }
    }
  }
  const probe=check(1731,"sites",2000,mixes.near);
  assert.equal(probe.consistent,41);
  assert.throws(()=>check(37,"sites",1000,[95,0,9]),/Invalid weights/);
  assert.throws(()=>byDraw(data,table,new ArrayBuffer(123)),/length/);
});

test("The live WASM trace reproduces release, force onset, peak, terminal state and saved trajectory",async()=>{
  const saved=await reproduce(opening),csv=traceCSV(saved);
  const stats=await verify(saved,csv);
  assert.equal(stats.csvChecked,true);
  assert.deepEqual(stats.frames,[301,301]);
  assert.equal(csv.trim().split("\n").length,603);
  for(const episode of saved.entries){
    const {summary:s,trace,controller}=episode;
    assert.equal(controller,"AnkleUpright");
    close(trace[0].time,0);close(trace.at(-1).time,.6);
    const first=trace.find(f=>f.points.length);
    close(first.time,s.firstS);
    const load=saved.draw;
    for(const state of trace){
      assert.ok(Math.hypot(...state.torque)<=200+1e-10);
      assert.ok(state.command.every(n=>Math.abs(n)<=50));
      close(Math.hypot(...state.force),state.time<first.time?0:load.massKg*load.pushToWeight*9.81);
      close(state.area,support(state.points));
    }
    close(s.slideM,Math.max(...trace.map(f=>f.endSlideM)));
    close(s.peakN,Math.max(...trace.map(f=>f.normalN)));
    close(s.peakS,trace.find(f=>f.normalN===s.peakN).time);
  }
  await assert.rejects(verify(saved,csv+"extra"),/CSV differs/);
  saved.entries[0].trace[263].normalN+=1;
  await assert.rejects(verify(saved),/Measurement mismatch/);
  await assert.rejects(verify({study,version:1,query:"x".repeat(1001)}),/Unsupported/);
});

test("Sampled native and WASM runs at site 1585 distinguish outcome equality from geometry equality",async()=>{
  const sample=json("contacts.json").examples[0],v=await reproduce(inspect);
  assert.equal(sample.site,1585);assert.equal(sample.nativePoints.length,8);
  assert.equal(sample.frame.points.length,5);assert.equal(Math.fround(support(sample.nativePoints)),sample.saved.triangleM2);
  assert.ok(Math.abs(support(sample.nativePoints)-support(sample.frame.points))>.001);
  assert.deepEqual(v.entries.map(r=>r.verified),[true,true]);
  assert.deepEqual(v.entries.map(r=>r.summary.flags),[0,0]);
  assert.deepEqual(v.entries.map(r=>r.trace.length),[301,601]);
  assert.equal((await verify(v,traceCSV(v))).csvChecked,true);
});

test("Runner rejects invalid controls and resets cleanly between step and load changes",async()=>{
  const g=data.terrains.ramp,file=modelFile(g,3),rig=await foot(new Uint8Array(asset(file,g.files[file])));
  const initial=data.positions[g.start].launch,draw=data.spec.draws[2];
  try{
    assert.throws(()=>rig.run(initial,draw,499,true));
    assert.throws(()=>rig.run(initial,[NaN,.5,.1,0],1000,false));
    assert.throws(()=>rig.run(initial,[1,10,10,0],2000,true));
    const baseline=rig.run(initial,draw,2000,true,false);
    for(const us of dtUs)for(const d of [45,3,47]){
      const run=rig.run(initial,data.spec.draws[d],us,false,false);
      assert.equal(run.summary.flags,flag(data,us,2,g.start,d));
    }
    assert.deepEqual(rig.run(initial,draw,2000,true,false),baseline);
  }finally{rig.dispose();}
  for(const request of [{rank:-1},{parts:0},{parts:17},{site:-2},{site:2588},{site:1,parts:2}]){
    await assert.rejects(verifyDrops(request),/Unknown check/);
  }
  assert.throws(()=>mergeAudits([{study:"other"}]),/Unknown study/);
  assert.throws(()=>mergeAudits([
    {study,hashes:{table:"first"},results:{},totals:{maxAbs:{},changes:[]}},
    {study,hashes:{table:"other"},results:{},totals:{maxAbs:{},changes:[]}},
  ]),/Inconsistent/);
});


test("Both full browser reports cover every site, mode, time step and draw with the same source hashes",()=>{
  for(const name of ["chromium","webkit"]){
    const audit=json("../replay-"+name+".json");
    assert.equal(audit.study,study);assert.equal(audit.site,null);
    assert.equal(audit.browser,name);assert.equal(audit.checksums,true);
    assert.equal(Object.keys(audit.hashes).length,31);
    for(const [file,hash] of Object.entries(audit.hashes))assert.equal(sha(asset(file)),hash);
    assert.equal(Object.keys(audit.results).length,56);
    let total=0,frames=0,held=0;
    for(const g of Object.values(data.terrains))for(const us of dtUs)for(const mode of modes){
      const entry=audit.results[[g.name,us,mode].join("/")];
      assert.equal(entry.trials,g.sites*nDraws);
      assert.equal(entry.frames,entry.trials*(600000/us+1));
      assert.equal(entry.nativeHeld,report.outcomes[g.name][us][mode][0]);
      assert.equal(entry.webHeld,entry.nativeHeld);
      assert.equal(entry.flagChanges+entry.outcomeChanges+entry.holdChanges,0);
      assert.deepEqual(entry.changes,[]);
      for(const [field,measurement] of Object.entries(entry.worst)){
        const {web,native}=measurement;
        close(Math.abs(web-native),entry.maxAbs[field]);
      }
      total+=entry.trials;frames+=entry.frames;held+=entry.webHeld;
    }
    assert.equal(total,993792);assert.equal(total,audit.totals.trials);
    assert.equal(frames,448200192);assert.equal(frames,audit.totals.frames);
    assert.equal(held,258501);assert.equal(held,audit.totals.webHeld);
    assert.equal(audit.totals.triangleOverOneMm2,name==="chromium"?1:0);
    assert.equal(audit.totals.peakTimeChanges,0);
    assert.ok(audit.totals.maxAbs.peakN<.008);
  }
});
