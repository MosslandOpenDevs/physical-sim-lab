import {seeds} from "../probe/protocol.js";
export {seeds};
export const study="fr3-inference-v1";
export const learned=["Regressor","Flow1","Flow16","Mean","Aligned"];
export const policies=["Repeat",...learned,"Oracle"];
export const clearances=[.4,.7],times=[14,24];
export const offsets=Array.from({length:16},(_,i)=>(i*48-360)/100);
export const scenarios={
  clean:{us:250,file:"clean.csv",frozen:false},
  frozen:{us:250,file:"frozen.csv",frozen:true},
  coarse:{us:2000,file:"coarse.csv",frozen:false},
};
export function evaluationFixtures(){
  return clearances.flatMap(clearanceMm=>times.flatMap(timeMs=>
    offsets.flatMap(dyMm=>offsets.map(dxMm=>({clearanceMm,timeMs,dxMm,dyMm})))));
}
export function weightsFor(controller){
  return controller==="Flow1"||controller==="Flow16"?"Flow":controller;
}
export function passes(controller){
  return controller==="Flow16"?16:learned.includes(controller)?1:0;
}
export const fixtureKey=f=>[f.clearanceMm,f.timeMs,f.dxMm,f.dyMm].join("/");
export const modelKey=(controller,seed)=>weightsFor(controller)+"-"+seed;
export const caseKey=f=>fixtureKey(f)+"/"+f.controller+"/"+(passes(f.controller)?f.seed:"");
export function group(name,rows,baseline=[]){
  const spec=scenarios[name];
  if(!spec||rows.length!==1024*(spec.frozen?15:17))throw new Error("Missing trial records");
  const map=new Map();
  for(const row of rows){
    if(!policies.includes(row.controller)||!(passes(row.controller)?seeds.includes(row.seed):
      row.seed===null&&!spec.frozen)||map.has(caseKey(row)))throw new Error("Unexpected trial");
    map.set(caseKey(row),row);
  }
  if(spec.frozen){
    for(const row of baseline)if(!passes(row.controller))map.set(caseKey(row),row);
  }
  if(map.size!==17408)throw new Error("Missing references");
  return map;
}
