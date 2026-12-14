// A second, disjoint evaluation grid for the scheduled probe. The fitted
// data never include a test coordinate, clearance or contact time constant.
import {fittingFixtures as halton} from "../probe/protocol.js";
export {seeds} from "../probe/protocol.js";

export const study="timed-probe-v1";
export const clearances=[.375,.75];
export const testTimes=[13,23];
export const offsets=Array.from({length:16},(_,i)=>(i-7.5)*.5);
export const learned=["Wrench","WrenchMix","Joints","JointsMix","Fusion","FusionMix"];
export const policies=["Repeat",...learned,"Oracle"];
export const streams=[
  "Fx_N","Fy_N","Fz_N","Tx_Nmm","Ty_Nmm","Tz_Nmm",
  ...Array.from({length:7},(_,i)=>"error"+(i+1)+"_mrad"),
  ...Array.from({length:7},(_,i)=>"velocity"+(i+1)+"_rad_s"),
];
export const splitSeed=260415;
export function evaluationFixtures(){
  return clearances.flatMap(clearanceMm=>testTimes.flatMap(timeMs=>
    offsets.flatMap(dyMm=>offsets.map(dxMm=>({clearanceMm,timeMs,dxMm,dyMm})))));
}

// Fisher-Yates with a fixed Mulberry32 stream. Stratify by split,
// clearance and stiffness. Each stratum differs by at most one sample.
export function fittingFixtures(){
  let seed=splitSeed;
  function random(){
    seed=(seed+0x6D2B79F5)>>>0;
    let t=Math.imul(seed^(seed>>>15),1|seed);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  const fixtures=halton(250),strata=new Map();
  for(const row of fixtures){
    const key=[row.split,row.clearanceMm,row.timeMs].join("/");
    if(!strata.has(key))strata.set(key,[]);
    strata.get(key).push(row);
  }
  let n=0;
  for(const rows of strata.values()){
    for(let i=rows.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [rows[i],rows[j]]=[rows[j],rows[i]];
    }
    for(const row of rows)row.mixedUs=[2000,1000,500][n++%3];
  }
  return fixtures;
}
