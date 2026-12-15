// Independent model instance per drop. The four foot margins, floor, initial pose,
// gains and 2 ms clocks remain fixed. The challenge evaluator is never mutated.
import {createLandingProbe} from "../../landing/challenge.js";
import {key,stepMs,lastMs,samples,feet,maxScoreMs,presets} from "../protocol.js";
import {margins,profiles} from "./conditions.js";

function setMargins(run,mode){
  const {mujoco,model}=run;
  const geom=name=>mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,name);
  const floor=geom("floor"),footIds=new Set(feet.map(geom));
  const others=new Set();
  if(model.ngeom!==24||floor!==0||footIds.has(-1)||footIds.size!==4||model.geom_gap.some(Boolean)||
    model.geom_margin[floor]!==0||model.opt.timestep!==stepMs/1000)throw new Error("Wrong Go2 model");
  for(let i=1;i<model.ngeom;i++){
    if(model.geom_margin[i]!==.001)throw new Error("Unexpected model margin");
    if(!footIds.has(i)){
      model.geom_margin[i]=margins[mode]/1000;
      others.add(i);
    }
  }
  if(others.size!==19||[...others].some(i=>model.geom_margin[i]!==margins[mode]/1000)||
    [...footIds].some(i=>model.geom_margin[i]!==.001))throw new Error("Failed to isolate non-foot margins");
  run.reset();
  if(run.data.ncon!==0)throw new Error("Initial overlap");
  return {floor,others};
}
function nearest(data,{floor,others}){
  const list=data.contact;
  let gap=Infinity,geom;
  try{
    for(let j=0;j<list.size();j++){
      const c=list.get(j);
      try{
        const [a,b]=c.geom,other=a===floor?b:b===floor?a:-1;
        if(others.has(other)&&c.dist*1000<gap){gap=c.dist*1000;geom=other;}
      }finally{c.delete();}
    }
  }finally{list.delete();}
  if(!Number.isFinite(gap))throw new Error("Non-foot contact missing");
  return {gap,geom};
}

export async function runMargin(bytes,{heightCm,rollDeg,id,mode},record=false){
  key({baseCm:heightCm,rollDeg});
  if(!Object.hasOwn(profiles,id)||!Object.hasOwn(margins,mode))throw new Error("Unknown setting");
  const run=await createLandingProbe(bytes,presets[profiles[id]],{height:heightCm/100,rollDeg});
  try{
    const {data,model}=run;
    const parts=setMargins(run,mode);
    const row={heightCm,rollDeg,id,mode,firstOtherMs:null,minOtherDistanceMm:null};
    const trace=record?{nq:model.nq,qpos:new Float64Array(samples*model.nq),feet:new Uint8Array(samples),
      stable:new Uint8Array(samples),contacts:new Array(samples).fill(null)}:null;
    for(let i=0;i<samples;i++){
      const t=i*stepMs;
      run.advanceTo(t/1000);
      const m=run.metrics();
      if(m.nonFoot){
        const contact=nearest(data,parts);
        row.firstOtherMs??=t;
        row.minOtherDistanceMm=Math.min(row.minOtherDistanceMm??Infinity,contact.gap);
        if(trace)trace.contacts[i]=contact;
      }
      if(trace){
        trace.qpos.set(data.qpos,i*model.nq);
        trace.feet[i]=m.feet;
        trace.stable[i]=+m.stable;
      }
    }
    const {score,failure,stableStart,complete}=run.metrics();
    if(!complete||!(Math.abs(data.time-lastMs/1000)<1e-8))throw new Error("Incomplete run");
    row.stableMs=score===null?null:Math.round(1000*score);
    row.failure=failure;
    row.finalStableStartMs=stableStart*stepMs<=maxScoreMs?stableStart*stepMs:null;
    return {row,trace};
  }finally{run.dispose();}
}
