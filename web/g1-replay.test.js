import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {root,setup,sha256} from "./g1-balance-files.js";
import {decode,frames,selectedCSV} from "./public/robots/balance/feedback/motion.js";
import {lastStep,reference} from "./public/robots/balance/protocol.js";

const info=JSON.parse(await readFile(new URL("feedback/motion.json",root)));
const bytes=gunzipSync(await readFile(new URL("feedback/motion.bin.gz",root)));
const raw=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const runs=decode(info,raw);

test("the four no-push recordings retain all joint states, binary layout and feedback decisions",async()=>{
  assert.equal(sha256(bytes),info.sha256);
  assert.equal(runs.torque.summary.firstOver1mmS,3.662);
  assert.equal(runs.torque.summary.fallTime,4.398);
  assert.equal(runs.target.summary.fallTime,null);
  assert.equal(runs.policy.summary.fallTime,null);
  assert.ok(runs.torque.series.commandRmseNm.subarray(0,lastStep).every(x=>x===0));
  assert.ok(runs.torque.summary.maxM>2.7);
  assert.ok(runs.target.summary.maxM<3e-6);
  assert.ok(runs.policy.summary.maxM<4e-8);
  const native=JSON.parse(await readFile(new URL("feedback.json",root)));
  for(const mode of info.modes.slice(1))assert.deepEqual(info.checks[mode],native.rows[0][mode]);
  const lines=selectedCSV(info,runs,["torque","target"]).trim().split("\n");
  assert.equal(lines.length,8003);
  assert.equal(lines[1].split(",").length,27);
  assert.deepEqual(lines[4001].split(",").slice(22,25),["","",""]);
  assert.throws(()=>decode(info,raw.slice(0,-8)));
  const damaged=raw.slice(0);
  new Float64Array(damaged)[402]=NaN;
  assert.throws(()=>decode(info,damaged));
});

test("the lightweight viewer agrees with MuJoCo forward kinematics at all 16,004 frames",async()=>{
  const lab=await setup();
  const {model,mujoco:mj}=lab;
  const data=new mj.MjData(model);
  try{
    const run=lab.run(reference,{record:true,jointStates:true});
    const targets=new Float64Array(model.nq);
    for(const [mode,trial] of Object.entries(runs)){
      const poses=frames(trial.fields,info.geometry);
      let maxPosition=0,maxRotation=0;
      for(let j=0;j<=lastStep;j++){
        const offset=j*model.nbody*7;
        for(let k=0;k<model.nq;k++)targets[k]=trial.fields[k][j];
        if(mode==="browser"){
          for(let k=0;k<model.nq;k++)assert.ok(Math.abs(targets[k]-run.states[j*model.nq+k])<1e-7);
          if(j<lastStep){
            assert.ok(Math.abs(trial.series.leftN[j]-run.series.leftN[j])<1e-5);
            assert.ok(Math.abs(trial.series.rightN[j]-run.series.rightN[j])<1e-5);
          }
        }
        data.qpos.set(targets);
        mj.mj_kinematics(model,data);
        const xyz=data.xpos,q=data.xquat;
        for(let k=0;k<xyz.length;k++)maxPosition=Math.max(maxPosition,Math.abs(poses[offset+k]-xyz[k]));
        for(let k=0;k<q.length;k++)maxRotation=Math.max(maxRotation,Math.abs(poses[offset+xyz.length+k]-q[k]));
      }
      assert.ok(maxPosition<5e-7,mode+" position "+maxPosition);
      assert.ok(maxRotation<5e-8,mode+" quaternion "+maxRotation);
    }
  }finally{data.delete();lab.dispose();}
});
