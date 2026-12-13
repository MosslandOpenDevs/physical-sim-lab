import {createWalker,duration} from "../g1/physics.js";

export {duration};
const samplePeriod=0.02;

export async function createSlip(bytes,weights,adaptive) {
  const condition=adaptive?(x,speed)=>x>=1.1&&x<3.2?
    {speed:0.82,hipScale:0.9}:{speed,hipScale:1}:undefined;
  const walker=await createWalker(bytes,weights,{condition});
  let sample,enter,exit,maxDrift;
  function reset() {
    walker.reset(1);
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
        if (distance>=3.2&&exit===null) exit=time;
      }
    }
  }
  reset();
  return {...walker,reset,advanceTo,
    metrics:()=>({...walker.metrics(),enter,exit,maxDrift})};
}
