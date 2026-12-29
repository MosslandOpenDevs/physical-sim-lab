import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {courses,profile,ground} from "./public/robots/workspace/courses.js";
import {examples} from "./public/robots/workspace/terrain-labels.js";
const rows=JSON.parse(readFileSync(new URL("./public/robots/workspace/terrain.json",import.meta.url)));
test("G1 deck top and terrain-relative fall datum agree across each span",()=>{
  for(const c of courses){
    for(const {x,z,pitch,length} of profile(c)){
      for(const fraction of [-.499,0,.499]){
        const u=fraction*length;
        const wx=x+u*Math.cos(pitch)+.04*Math.sin(pitch);
        const wz=z-u*Math.sin(pitch)+.04*Math.cos(pitch);
        assert(Math.abs(wz-ground(c,wx,0))<1e-10);
      }
    }
  }
});
test("issue 04 distinguishes falls from incomplete crossings and links real events",()=>{
  assert.deepEqual(rows.map(r=>r.id),courses.map(c=>c.id));
  assert.deepEqual(["passed","fell","short"].map(k=>rows.filter(r=>r.result===k).length),[12,4,1]);
  for(const r of rows){
    assert.equal(r.result,r.fall!==null?"fell":r.x>3.2?"passed":"short");
    assert.equal(r.impact===null,r.hit===null);
    for(const key of ["entry","impact","fall","peakMs"])if(r[key]!==null)
      assert(r[key]>=0&&r[key]<8000&&r[key]%2===0);
  }
  const get=id=>rows.find(r=>r.id===id);
  for(const [a,b,ms] of examples)assert(get(a)&&get(b)&&ms%2===0);
  assert.equal(get("stairs3").fall-get("stairs3").impact,124);
  assert.equal(get("stairs4").result,"short");
  assert.equal(get("slick4").peakMs,3308);
  assert(get("dip4").x>3.2&&get("dip4").fall);
});

import {supportWindows} from "./public/robots/workspace/support.js";

test("support windows require a fixed mismatch and exclude the first fall sample",()=>{
  const run=(leftN,rightN,fall=null)=>({series:{leftN,rightN},summary:{fall}});
  const loads=(n,x)=>Array(n).fill(x);
  const b=run(loads(21,20),loads(21,0));
  const a=run([...loads(9,21),...loads(12,0)],[...loads(9,0),...loads(12,21)],38);
  assert.deepEqual(supportWindows(a,b),[{start:18,end:38,left:2,right:0}]);
  assert.deepEqual(supportWindows(b,a),[{start:18,end:38,left:0,right:2}]);
  a.summary.fall=36;
  assert.deepEqual(supportWindows(a,b),[]);
  assert.deepEqual(supportWindows(b,b),[]);
  a.summary.fall=null;
  assert.equal(supportWindows(a,b)[0].end,42);
});
