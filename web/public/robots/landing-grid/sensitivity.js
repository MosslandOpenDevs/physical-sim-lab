import {modelSha256,presetOf,presets} from "./protocol.js";

// Count recoveries on the existing trajectory, leaving the support test intact.
// Unrecorded distances are censored above the original contact margin.
export const cutoffs=[1,.995,.99,.95,.5,0];
export function rescore(rows,cutoff){
  if(!cutoffs.includes(cutoff))throw new Error("Outside the recorded contact band");
  let passed=0;
  for(const r of rows.values())if(r.finalStableMs!==null&&
    (r.minContactGapMm===null||r.minContactGapMm>cutoff))passed++;
  return passed;
}
export function compareMargins(a,b){
  if(a.size!==780||b.size!==780)return null;
  const pairs=cutoffs.map(x=>[rescore(a,x),rescore(b,x)]);
  const order=new Set(pairs.map(([l,r])=>Math.sign(l-r)));
  return {pairs,sensitive:order.size>1};
}
export function recordedStudy(meta,board){
  if(meta.model!==modelSha256||cutoffs.length!==meta.profiles.length)throw Error("Wrong study version");
  for(const item of [...board.results.filter(r=>r.source==="reference"),board.example]){
    if(meta.recordSha256[item.id]!==item.sha256)throw Error("Incompatible study data");
  }
  for(const [i,profile] of meta.profiles.entries()){
    if(cutoffs[i]!==profile.cutoffMm||!Object.keys(presets).every(id=>{
      const entry=profile.controllers[id];
      return entry&&[entry.rerun,entry.fixed].every(v=>Number.isInteger(v)&&v>=0&&v<=780);
    }))throw Error("Incomplete study");
  }
  return meta.profiles;
}
export function rerun(profile,entry,fixed){
  const id=presetOf(entry),item=id&&profile?.controllers[id];
  // If a local rescore differs, leave the native comparison blank.
  return item?.fixed===fixed?item:null;
}
