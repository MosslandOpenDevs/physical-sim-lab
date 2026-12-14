import test from "node:test";
import {weightStudy,weightCSV} from "./public/robots/foothold/clocks/weighting.js";
import assert from "node:assert/strict";
import {sha} from "./fr3-weights.js";
import {saved} from "./foothold-files.js";
import {clockFile,example,reproduce,verify,data,info,raw} from "./verify-clocks.js";
import {order,periods,times,opening,drift,counter,parsed,query,clockCSV,rowOf,offset,request,
  evaluate,compare,profile,mixedSite,rows,nativeWindow,prepareStudy,snap,stride} from "./public/robots/foothold/clocks/study.js";
import {diagnose,traceSha,reference,runtimeCSV,recording,nodeSha} from "./public/robots/foothold/clocks/exception.js";
import {bounds,toTime} from "./public/robots/foothold/clocks/scope.js";
import {label,support} from "./public/robots/foothold/physics.js";

function table(key){
  const path=key+".csv";
  const [head,...lines]=clockFile(path,info.files[path]).toString().trimEnd().split("\n");
  const columns=head.split(",");
  return lines.map(line=>Object.fromEntries(line.split(",").map((v,i)=>[columns[i],
    ["rule","terrain","supportedBy"].includes(columns[i])?v:Number(v)])));
}

test("Seven complete native grids agree with the recorded endpoints and original ankle cases",()=>{
  assert.equal(raw.length,18260928);
  assert.equal(rows,124224);
  assert.equal(info.changedAnywhere,7224);
  assert.throws(()=>prepareStudy(data,info,raw.subarray(1)));
  assert.throws(()=>prepareStudy(data,{...info,periods:[]},raw));
  const counts=[];
  for(const [k,[us,period]] of periods.entries()){
    const path="physics-"+us+"-feedback-"+period+".bin";
    const binary=clockFile(path,info.files[path]);
    assert.equal(binary.length,rows*14*4);
    const records=new DataView(binary.buffer,binary.byteOffset,binary.byteLength);
    let holds=0,changed=0;
    for(let row=0;row<rows;row++){
      const f=records.getFloat32(row*56+4,true);
      const idx=offset(k,row)+20;
      if(f!==raw[idx])assert.fail("Different terminal label at "+k+" "+row);
      if(!f)holds++;
      if(!f!==!raw[idx-1])changed++;
    }
    counts.push(holds);
    assert.equal(info.modes[k].holds,holds);
    assert.equal(info.modes[k].changedAt598,changed);
    if(k<2)for(const site of [0,4,136,300,424,1444,2584,2587]){
      const original=saved({site,us,k:3},17);
      for(const [i,field] of info.fields.entries())
        assert.equal(original[field],records.getFloat32((site*48+17)*56+4*i,true));
    }
  }
  assert.deepEqual(counts,[52709,53582,53666,54285,54158,54600,54516]);
});

test("All 7,056 horizon rows agree with 21 instant and 21 count comparisons from raw native flags",()=>{
  const groups=new Map();
  const lines=table("horizons");
  assert.equal(lines.length,7056);
  for(const item of lines){
    const {a,b,terrain,rule,value,onlyA,onlyB,changed,both,neither,trials,site,draw}=item;
    const key=[a,b,terrain].join("/");
    if(!groups.has(key))groups.set(key,profile(data,item));
    const series=groups.get(key)[rule].find(x=>x.value===value);
    assert.deepEqual(series,{value,onlyA,onlyB,net:onlyB-onlyA});
    assert.equal(changed,onlyA+onlyB);
    assert.equal(trials,changed+both+neither);
    const passes=k=>{
      const history=nativeWindow(data,k,site*48+draw);
      return rule==="time"?!history[times.indexOf(value)]:history.filter(f=>!f).length>=value;
    };
    assert.equal(passes(a)!==passes(b),changed>0);
  }
  assert.equal(groups.size,168);
  const baseline=groups.get("6/5/all");
  assert.deepEqual(baseline.time.slice(-2).map(r=>r.net),[-50,84]);
  assert.equal(baseline.time.filter(r=>r.net>0).length,12);
  assert.equal(baseline.votes.filter(r=>r.net>0).length,16);
});

test("All pair cells and both directions of every control-only disagreement use the same site and draw",()=>{
  const pairs=table("pairs"),examples=table("switches");
  assert.equal(pairs.length,168);
  assert.equal(examples.length,6541);
  let previous,pop;
  for(const item of pairs){
    if(item.terrain!==previous){
      previous=item.terrain;pop=evaluate(data,{...opening,terrain:previous});
    }
    const {a,b}=item;
    const pair=compare(pop,item);
    assert.equal(pair.onlyA.length,item.onlyA);assert.equal(pair.onlyB.length,item.onlyB);
    assert.equal(pair.both,item.both);assert.equal(pair.neither,item.neither);
    assert.equal(pop.grid[a][b],item.changed);assert.equal(pop.grid[b][a],item.changed);
    assert.equal(pair.changes[0]??pop.first,item.site*48+item.draw);
    if(item.terrain==="all"&&periods[a][0]===periods[b][0]){
      const matching=examples.filter(r=>r.a===a&&r.b===b);
      assert.deepEqual(matching.map(r=>r.site*48+r.draw),pair.changes);
      for(const r of matching){
        const row=r.site*48+r.draw;
        assert.equal(r.flagsA,raw[offset(a,row)+20]);assert.equal(r.flagsB,raw[offset(b,row)+20]);
        assert.equal(r.supportedBy,r.flagsA===0?"A":"B");
      }
    }
  }
});

test("Minimum-count filters agree with the counts at the selected placement and on the full grid",()=>{
  for(const [value,n] of [[11,301],[21,4554]]){
    const v={...opening,rule:"votes",value};
    const pop=evaluate(data,v);
    assert.equal(pop.grid[6][5],n);
  }
  assert.deepEqual(mixedSite(data),{site:415,maximum:300});
  const placements=table("placements");
  assert.equal(placements.length,18116);
  for(const item of placements){
    let majority=0,always=0,mixed=0;
    const start=(rows*item.a+item.site*48);
    for(let j=start;j<start+48;j++){
      const n=data.votes[j];
      if(n>0&&n<21)mixed++;
      if(n>=11)majority++;
      if(n===21)always++;
    }
    assert.deepEqual([item.always,item.mixed,item.majority],[always,mixed,majority]);
  }
});

test("Timing links snap to actual common samples and recover safely from malformed inputs",()=>{
  for(const a of order)for(const b of order)if(a!==b){
    const v={...opening,a,b,ms:600,rule:"votes",value:1,camera:[-.71,1.12,2.3],auditMs:515.5};
    assert.deepEqual(parsed(query(v)),v);
    assert.equal(stride(v),Math.max(periods[a][0],periods[b][0])/1000);
    for(const k of [a,b])assert.equal((snap(v,454.25)*1000)%periods[k][0],0);
  }
  const q=parsed(new URLSearchParams("site=-3&a=2&b=2&d=48&ms=700&rule=votes&value=0&camera=0,0,Infinity"));
  assert.equal(q.site,opening.site);assert.equal(q.value,11);assert.notEqual(q.a,q.b);
  assert.equal(q.ms,600);assert.equal(q.d,13);assert.equal(q.camera,null);
  assert.equal(parsed(new URLSearchParams("auditMs=2.5")).auditRange,"whole");
  assert.equal(parsed(new URLSearchParams("rule=time&value=598")).ms,598);
  assert.equal(toTime(650,52,[560,600]),560);
  assert.equal(toTime(650,631,[560,600]),600);
  assert.throws(()=>evaluate(data,{...opening,value:599}));
});

test("Actual frame exports preserve the feedback hold, all prefix labels and three selected contrasts",async()=>{
  const cases=[[opening,[32,0]],[counter,[0,32]],[drift,[64,0]],[{...opening,a:0,b:3},null]];
  for(const [v,expected] of cases){
    const saved=await reproduce(v);
    const spec=request(data,v);
    assert.deepEqual(spec[0].initial,spec[1].initial);assert.deepEqual(spec[0].draw,spec[1].draw);
    if(expected)assert.deepEqual(saved.entries.map(e=>e.summary.flags),expected);
    const [first,last]=bounds("touch",saved.entries);
    assert.equal(last-first,40);
    for(const entry of saved.entries){
      assert.ok(entry.matched);
      assert.equal(entry.trace.length,600000/entry.stepUs+1);
      assert.deepEqual(entry.windows,nativeWindow(data,entry.mode,rowOf(v)));
      for(let j=0;j<entry.trace.length;j++){
        const f=entry.trace[j];
        if(j*entry.stepUs%entry.feedbackUs){
          assert.deepEqual(f.command,entry.trace[j-1].command);assert.deepEqual(f.torque,entry.trace[j-1].torque);
        }
        assert.equal(f.area,support(f.points));
      }
      for(const [i,time] of times.entries()){
        const f=entry.trace[time*1000/entry.stepUs];
        const {flags}=label({...f,heightM:f.center[2],firstS:entry.summary.firstS,triangleM2:f.area});
        assert.equal(flags,entry.windows[i]);
      }
    }
    const csv=clockCSV(saved);
    assert.equal(csv.trimEnd().split("\n").length,saved.entries.reduce((n,e)=>n+e.trace.length,1));
    const result=await verify(JSON.parse(JSON.stringify(saved)),csv);
    assert.equal(result.maxAbs,0);
    assert.ok(result.csvChecked);assert.ok(result.replayCsvByteIdentical);
    if(v===opening){
      assert.deepEqual(saved.entries.map(e=>e.trace.at(-1).points.length),[1,5]);
      await assert.rejects(verify(saved,csv+"1"),/CSV differs/);
      saved.entries[1].trace[12].command[0]+=1;
      await assert.rejects(verify(saved),/Measurement mismatch/);
    }
  }
});

test("The native and web exception at site 1947 stays visible down to individual contacts",async()=>{
  const saved=await reproduce(reference);
  assert.equal(sha(clockFile("trace.json")),traceSha);
  const native=example();
  const node=JSON.parse(clockFile("trace-node.json",nodeSha));
  const check=diagnose(data,native,recording(native,node));
  const live=diagnose(data,native,saved.entries[0]);
  assert.equal(live.count,check.count);
  assert.deepEqual(check.flags.map(a=>a.at(-1)),[32,0]);
  assert.equal(check.count,38);assert.equal(check.first,1031);assert.equal(check.maximum,1135);
  assert.ok(Math.abs(check.peak-.694960521)<1e-5);
  assert.deepEqual(check.traces.map(t=>t.at(-1).points.length),[2,4]);
  assert.equal(runtimeCSV(check).trimEnd().split("\n").length,1202);
  assert.equal(saved.entries[0].matched,false);assert.equal(saved.entries[0].verified,false);
  assert.deepEqual((await verify(saved)).allFlagsMatched,[false,true]);
  native.frames[1200][2]=.5;
  assert.throws(()=>diagnose(data,native,saved.entries[0]),/Inconsistent native contacts/);
});

import {summarize,precisionCSV,precisionDigests} from "./public/robots/foothold/clocks/precision.js";

test("One neighbouring double per control update, two directions and two independent browser records",()=>{
  const reports=Object.entries(precisionDigests).map(([engine,digest])=>{
    const report=JSON.parse(clockFile("rounding-"+engine+".json",digest));
    assert.equal(report.modelSha256,data.terrains.tiles.files["models/tiles-ankle.mjb"]);
    return summarize(report,info);
  });
  assert.deepEqual(reports.map(r=>r.base.flags),[0,32]);
  assert.deepEqual(reports.map(r=>r.changes),[[46,40],[61,59]]);
  assert.deepEqual(reports.map(r=>r.torques),[[253,248],[250,249]]);
  assert.deepEqual(reports.map(r=>Math.max(...r.last)),[312,288]);
  const [chrome,kit]=reports.map(r=>r.report.rows[0]);
  assert.equal(chrome.trials[1].adjusted,kit.value);
  assert.equal(kit.trials[0].adjusted,chrome.value);
  assert.deepEqual(chrome.trials[1].delta,[0,2**-49]);
  assert.deepEqual(kit.trials[0].delta,[0,-(2**-49)]);
  assert.deepEqual([chrome.trials[1].flags,kit.trials[0].flags],[0,0]);
  const bytes=Buffer.alloc(8);
  const repr=n=>{bytes.writeDoubleLE(n);return bytes.readBigUInt64LE();};
  for(const {report,base,changes} of reports){
    const totals=[0,0];
    for(const [i,r] of report.rows.entries()){
      assert.equal(r.ms,34+2*i);
      for(const [k,v] of r.trials.entries()){
        assert.equal(repr(v.adjusted)-repr(r.value),k===0?-1n:1n);
        assert.equal(v.flags,v.areaMm2<1?32:0);
        assert.equal(v.flags,v.history.at(-1));
        assert.ok(v.history.every(f=>f===0||f===32));
        assert.equal(v.contacts,v.flags?2:4);
        assert.equal(v.different,base.flags!==v.flags?38:0);
        assert.equal(v.first,v.different?515.5:null);
        assert.ok(v.maxUm>=0&&v.maxUm<.7);
        if(v.flags!==base.flags)totals[k]++;
      }
    }
    assert.deepEqual(totals,changes);
    const clone=structuredClone(report);
    clone.rows[0].trials[0].adjusted=clone.rows[0].value;
    assert.throws(()=>summarize(clone,info),/perturbation/);
  }
  const csv=precisionCSV(reports).trimEnd().split("\n");
  assert.equal(csv.length,1133);
  assert.equal(csv[0].split(",").length,45);
  assert.ok(csv.every(s=>s.split(",").length===45));
  const opts=parsed(new URLSearchParams("probeMs=288&neighbour=1"));
  assert.equal(opts.probeMs,288);
  assert.equal(opts.neighbour,1);
  assert.deepEqual(parsed(query(opts)),opts);
  assert.equal(parsed(new URLSearchParams("probeMs=599&neighbour=3")).probeMs,34);
});

test("Per-placement and per-terrain rates reconstruct all 7,056 published timing rows",()=>{
  const byKey=new Map();
  for(const row of table("horizons")){
    const key=[row.a,row.b,row.rule,row.value].join("/");
    if(!byKey.has(key))byKey.set(key,[]);
    byKey.get(key).push(row);
  }
  assert.equal(byKey.size,882);
  for(const group of byKey.values()){
    const raw=group.find(r=>r.terrain==="all");
    const {full,cuts}=weightStudy(data,raw);
    assert.equal(full.net,raw.onlyB-raw.onlyA);
    assert.equal(full.total,raw.trials);
    assert.equal(full.placement,100*(raw.onlyB-raw.onlyA)/raw.trials);
    const expected=group.filter(r=>r!==raw);
    assert.equal(expected.length,7);
    const avg=expected.reduce((sum,r)=>sum+(r.onlyB-r.onlyA)/r.trials,0)*100/7;
    assert.ok(Math.abs(full.terrain-avg)<1e-12);
    for(const [i,r] of full.rows.entries()){
      const original=expected.find(row=>row.terrain===r.terrain);
      for(const field of ["trials","onlyA","onlyB"]){
        assert.equal(r[field],original[field]);
        // Over 48 omissions every original pair is retained exactly 47 times.
        assert.equal(cuts.reduce((n,c)=>n+c.rows[i][field],0),47*r[field]);
      }
    }
  }
});

test("Removing draw 45 reverses the equal-terrain result at 600 ms and links back to its omitted pair",()=>{
  const results=times.map(value=>weightStudy(data,{...opening,value}));
  assert.equal(results.filter(r=>r.full.placement*r.full.terrain<0).length,10);
  const r=results.at(-1);
  assert.equal(r.full.terrain.toFixed(7),"-0.1017090");
  assert.equal(r.full.placement.toFixed(7),"0.0676198");
  assert.deepEqual(r.terrainFlips,[45]);
  assert.deepEqual(r.placementFlips,[]);
  const example=r.cuts[45];
  assert.equal(example.first,2584);assert.equal(example.total,121636);
  assert.equal(example.terrain.toFixed(7),"0.0429153");
  assert.equal(weightCSV(r).trimEnd().split("\n").length,344);
  const inverse=weightStudy(data,{...opening,a:5,b:6});
  for(const c of r.cuts){
    assert.equal(Math.abs(inverse.cuts[c.draw].terrain+c.terrain),0);
    assert.equal(Math.abs(inverse.cuts[c.draw].placement+c.placement),0);
    if(c.first<0)continue;
    const row=c.first*48+c.draw;
    assert.notEqual(raw[offset(6,row)+20]===0,raw[offset(5,row)+20]===0);
  }
  const v={...opening,omitDraw:45};
  assert.deepEqual(parsed(query(v)),v);
  for(const val of ["48","-1","NaN","5.5",""])assert.equal(parsed(new URLSearchParams({omitDraw:val})).omitDraw,-1);
  assert.ok(!query(opening).has("omitDraw"));
  assert.throws(()=>weightStudy(data,{...opening,value:599}));
});
