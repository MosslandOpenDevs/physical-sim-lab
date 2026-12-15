import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {createRig,blocks} from "./public/lab/shapes/physics.js";
import {initialClock,normalizeClock,readClock,writeClock,recording,periods,logCSV} from "./public/lab/shapes/clock.js";
import {parseTable,preset,selectPair} from "./public/lab/shapes/records.js";

const read=file=>readFileSync(new URL("./public/lab/shapes/"+file,import.meta.url));
const records=parseTable(String(read("data/runs.csv")));
const model=Uint8Array.from(read("../../robots/assets/fr3-probe.mjb"));
const example={...preset,family:"square",c:.4,x:-3.2,a:"straight-joints",b:"straight-both"};
const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,[a,b].join(" vs "));

test("offset clock preserves the first tied maximum, count and half-open horizon",()=>{
  for(const us of periods){
    const wall=new Float64Array(4000000/us);
    wall[0]=3;wall[2000/us]=3;wall[wall.length-1]=5;
    for(const every of periods.filter(step=>step>=us)){
      for(let phase=0;phase<every;phase+=us){
        const r=recording({wall,us},{every,phase});
        assert.equal(r.offsets.length,every/us);
        assert.equal(r.count,4000000/every);
        assert.equal(r.max,5);
        assert.equal(r.selected.phase,phase);
        if(phase===every-us)assert.equal(r.selected.time,4000000-us);
        else if(phase===0)assert.equal(r.selected.time,0);
        else assert.equal(r.selected.time,null);
        const cut=recording({wall,us},{every,phase,trim:true});
        assert.equal(cut.max,3);
        assert.equal(cut.offsets[0].time,0);
        assert.equal(cut.count,3998000/every);
      }
    }
  }
  assert.throws(()=>recording({us:250,wall:[]},{}));
  const wall=new Float64Array(2000);wall[2]=NaN;
  assert.throws(()=>recording({us:2000,wall},{}));
});

test("clock settings keep only available periods and valid offsets",()=>{
  const f=initialClock();
  const valid={every:1000,phase:500,trim:true,side:0};
  const url=writeClock(new URL("https://example.invalid/?family=skew"),valid);
  assert.deepEqual(normalizeClock(readClock(url.search),250),valid);
  assert.deepEqual(normalizeClock(readClock(url.search),2000),{...valid,every:2000,phase:0});
  assert.equal(writeClock(url,f).search,"?family=skew");
  for(const q of ["?phase=250&phase=0","?every=200&phase=100","?phase=-1&trim=2",
    "?every=250&every=500&phase=2000","?phase=1e3&side=both","?every=7&phase=8000"]){
    assert.deepEqual(normalizeClock(readClock(q),250),f);
  }
  const source={id:"knownOffset",fine:{us:250,wall:new Float64Array(16000)}};
  const csv=logCSV([source,source],true);
  assert.equal(csv.trimEnd().split("\n").length,31);
  assert.match(csv,/A,knownOffset,250,3998000,1000,500,3998,,0,0/);
  assert.throws(()=>logCSV([source,{...source,id:"=calc"}],false));
});

test("exact contact replay restores both branches, every integration step and the terminal force",async()=>{
  const rig=await createRig(model);
  try{
    let stale;
    for(const block of Object.keys(blocks)){
      const pair=selectPair(records,{...example,block});
      const us=blocks[block][0];
      const command=r=>[r.shiftXmm,r.shiftYmm];
      const raw=rig.prepare(pair[0],{save:true,inspectable:true});
      const outcomes=pair.map(r=>rig.finish(command(r)));
      assert.throws(()=>rig.inspect(stale,0));
      stale=outcomes[0].checkpoint;
      for(const bad of [NaN,undefined,-us,4000000,1,50000.001])assert.throws(()=>rig.inspect(stale,bad));
      for(const run of [...outcomes].reverse()){
        const width=run.poses.length/2001;
        for (const t of [0,1500000,1864000,2070000,2298000,2300000,3240000,3998000]){
          for(let j=0;j<2000;j+=us){
            const at=t+j,idx=at/us;
            const {sample,poses}=rig.inspect(run.checkpoint,at);
            assert.equal(sample.us,at);
            close(sample.load,run.fine.wall[idx]);
            close(sample.wrist,run.fine.wrist[idx]);
            assert.equal(sample.point!==null,sample.active);
            if(j===0){
              const k=t/2000,r=run.trace[k];
              close(sample.depth,r.depth);
              assert.deepEqual(sample.point,r.point);
              assert.deepEqual(sample.wall,r.wall);
              assert.deepEqual(sample.q,r.q);
              assert.deepEqual(poses,run.poses.slice(k*width,(k+1)*width));
            }
          }
        }
      }
      if(block==="primary"){
        const b=outcomes[1];
        const {sample}=rig.inspect(b.checkpoint,3998250);
        close(sample.load,264.4480198355621,.000001);
        assert.ok(sample.load-b.trace[1999].load>116);
        assert.ok(sample.point?.every(Number.isFinite));
        const full=recording(b.fine,{every:2000,phase:250});
        assert.equal(full.selected.time,3998250);
        close(full.span,96.99757114294246,.000001);
        close(recording(b.fine,{every:2000,trim:true}).span,.377969,.000001);
      }
      // Inspecting a sample does not mutate the fork point or the score.
      assert.deepEqual(rig.finish(command(pair[0])).summary,outcomes[0].summary);
      assert.deepEqual(rig.prepare(pair[0]),raw);
      assert.deepEqual(rig.finish(command(pair[1])).summary,outcomes[1].summary);
      assert.throws(()=>rig.inspect(stale,0));
    }
  }finally{rig.dispose();}
});
