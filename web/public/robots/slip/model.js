import {createWalker,duration} from "../g1/physics.js";

export {duration};
const samplePeriod=0.02;

export async function createSlip(bytes,weights,adaptive,{end:patchEnd=3.2,grip=0.08,speed:entrySpeed=1,scale=0.9,slow=0.82,trigger=1.1}={}) {
  const condition=adaptive?(x,speed)=>x>=trigger&&x<patchEnd?
    {speed:speed*slow,hipScale:scale}:{speed,hipScale:1}:undefined;
  const walker=await createWalker(bytes,weights,{condition});
  const id=walker.mujoco.mj_name2id(walker.model,walker.mujoco.mjtObj.mjOBJ_GEOM.value,"low-grip");
  walker.model.geom_friction[id*3]=grip;
  let sample,enter,exit,maxDrift;
  function reset() {
    walker.reset(entrySpeed);
    sample=maxDrift=0;
    enter=exit=null;
  }
  function advanceTo(time) {
    const end=Math.floor(Math.min(time,duration)/samplePeriod+1e-8);
    while(sample<end) {
      walker.advanceTo(++sample*samplePeriod);
      const {time,distance,drift,fallTime}=walker.metrics();
      maxDrift=Math.max(maxDrift,Math.abs(drift));
      if (fallTime===null) {
        if (distance>=1.5&&enter===null) enter=time;
        if (distance>=patchEnd&&exit===null) exit=time;
      }
    }
    // Follow the 2 ms fall clock between the 20 ms course checkpoints.
    // Patch entry, exit and lateral deviation retain their original sampling.
    walker.advanceTo(time);
  }
  reset();
  return {...walker,reset,advanceTo,
    metrics:()=>({...walker.metrics(),enter,exit,maxDrift})};
}
