import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {study,parse} from "./public/lab/shapes/pilot/data.js";
import {createRig} from "./public/lab/shapes/physics.js";
import {crosscheck} from "./public/lab/shapes/records.js";
import {decode} from "./public/lab/shapes/policy.js";

const read=path=>readFileSync(new URL("./public/lab/shapes/"+path,import.meta.url));
const rows=study(String(read("pilot/runs.csv")),String(read("pilot/phases.csv")));
test("48 clearance trials reproduce native outcomes and 384 recording peaks",async()=>{
  const rig=await createRig(new Uint8Array(read("../../robots/assets/fr3-probe.mjb")));
  try{
    let packet;
    for(const r of rows){
      if(r.id%4===0)packet=rig.prepare(r,{dense:true});
      const shift=decode(new Uint8Array(read("fits/"+r.policy+".bin")).buffer,r.signals)(packet,r.freeze);
      const run=rig.finish(shift);
      assert.deepEqual(crosscheck(run.summary,r),[],String(r.id));
      for(const [phase,s] of r.samples.entries()){
        let peak=phase;
        for(let j=phase;j<run.fine.wall.length;j+=8)if(run.fine.wall[j]>run.fine.wall[peak])peak=j;
        assert.equal(peak*250,s.peakUs);
        assert.ok(Math.abs(run.fine.wall[peak]-s.peakN)<.02);
      }
    }
  }finally{rig.dispose();}
});

test("paired clearance controls, clock isolation and phase-order reversal",()=>{
  const records=parse(String(read("pilot/clocks.csv")));
  assert.equal(records.length,144);
  for(const [block,expected] of [[0,[7,7,11,0,2]],[1,[7,7,11,0,2]],[2,[7,7,2]]]){
    const group=records.slice(block*48,block*48+48);
    const held=[];
    for(let k=0;k<4;k++)for(let i=k;i<48;i+=4){
      const r=group[i];
      assert.equal(r.integrationUs,block===2?500:250);
      assert.equal(r.commandUs,block===1?1000:2000);
      assert.equal(r.id,i);
      assert.equal(r.packet,group[i-k].packet);
      if(!block)for(const key of Object.keys(r))if(!["integrationUs","commandUs"].includes(key))
        assert.equal(r[key],rows[i][key]);
      if(k===1)for(const key of Object.keys(r))if(!["id","freeze"].includes(key))assert.equal(r[key],group[i-1][key]);
      if(r.outcome==="held")held.push(i>>2);
    }
    assert.deepEqual(held,expected);
  }
  const reversals=[];
  for(let j=0;j<12;j++){
    const a=rows[4*j],b=rows[4*j+2];
    const diff=a.samples.map((s,i)=>s.peakN-b.samples[i].peakN);
    if(Math.min(...diff)<0&&Math.max(...diff)>0)reversals.push(j);
  }
  assert.deepEqual(reversals,[10]);
});
