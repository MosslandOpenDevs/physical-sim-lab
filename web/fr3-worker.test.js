import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {simulate} from "./public/lab/simulate.js";
import {poseAt} from "./public/lab/pose.js";
import {createRunner} from "./public/lab/runner.js";

const bytes=await readFile(new URL("./public/robots/assets/fr3-socket.mjb",import.meta.url));
test("Transferred geometry reconstructs the physical plug position at contact and after withdrawal",async()=>{
  const source=await simulate(bytes,{controller:"Search",offset:3.3,timeMs:20});
  const run=structuredClone(source,{transfer:[source.poses.buffer]});
  assert.equal(source.poses.byteLength,0);
  const plug=run.geometry.names.indexOf("plug");
  const wall=run.geometry.names.indexOf("socket-wall-0-1");
  assert.ok(plug>=0&&wall>=0);
  for(const frame of [0,932,933,1000,1150,2000]){
    const {geom_xpos:p,geom_xmat:m}=poseAt(run,frame);
    let depth=0;
    for(let j=0;j<3;j++){
      const tip=p[plug*3+j]+.02*m[plug*9+3*j+2];
      depth+=(tip-run.focus[j])*m[wall*9+3*j+2];
    }
    assert.ok(Math.abs(depth-run.trace[frame].depth)<1e-9);
  }
});
test("The fallback runner caches identical selections and keeps different controllers separate",async()=>{
  const run=createRunner(bytes);
  const selection={controller:"Direct",offset:3.3,timeMs:20};
  const first=run(selection);
  assert.equal(first,run({...selection}));
  selection.controller="Continuous";
  assert.equal((await first).summary.seated,false);
  assert.equal((await run(selection)).summary.seated,true);
});
