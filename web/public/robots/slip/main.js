import {fetchAsset,mountReplay,seconds} from "../replay.js";
import {createSlip,duration} from "./model.js";

await mountReplay({
  duration,
  async load(){
    const [model,policy]=await Promise.all([fetchAsset("../g1/g1-slip.mjb.gz",{gzip:true}),fetchAsset("../g1/policy.f32")]);
    return Promise.all([false,true].map(adaptive=>createSlip(new Uint8Array(model),new Float32Array(policy),adaptive)));
  },
  labels:["Low-grip entry","Low-grip exit while upright","Max lateral deviation","Fall time","Forward distance"],
  describe({enter,exit,maxDrift,fallTime,distance,unstable},done){
    return {state:unstable?"Unstable":fallTime!==null?"Fell":exit!==null?"Cleared upright":enter!==null?"On patch":done?"Did not reach patch":"Approach",
      values:[seconds(enter),seconds(exit),`${maxDrift.toFixed(2)} m`,seconds(fallTime),`${distance.toFixed(2)} m`]};
  },
});
