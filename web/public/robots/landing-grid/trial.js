import {createLandingProbe, protocol} from "../landing/challenge.js";
import {key, feet, samples, stepMs, maxScoreMs, checkRow} from "./protocol.js";

// Read only MuJoCo contacts that the scoring rule flagged in THIS sample.
// Measurements here never change the solver, the contact list or the score.
function contactReader({model,data,mujoco}){
  const geom=name=>mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,name);
  const floor=geom("floor"),exclude=new Set(feet.map(geom));
  return ()=>{
    const list=data.contact;
    let found;
    try{
      for(let j=0;j<list.size();j++){
        const c=list.get(j);
        try{
          const [a,b]=c.geom;
          const other=a===floor?b:b===floor?a:-1;
          if(other<0||exclude.has(other))continue;
          const gap=c.dist*1000;
          if(!found||gap<found.gap||(gap===found.gap&&other<found.geom)){
            found={geom:other,gap,margin:c.includemargin*1000};
          }
        }finally{c.delete();}
      }
    }finally{list.delete();}
    if(!found)throw new Error("Missing disqualifying contact");
    return found;
  };
}

export async function trial(bytes,entry,pose,record=false){
  key(pose);
  const {baseCm,rollDeg}=pose;
  const run=await createLandingProbe(bytes,entry,{height:baseCm/100,rollDeg});
  try{
    const {data,model,mujoco}=run;
    const readContact=contactReader(run);
    const trace=record?{
      qpos:new Float64Array(samples*model.nq),
      velocity:new Float64Array(samples*model.nv),
      tilt:new Float64Array(samples),feet:new Uint8Array(samples),stable:new Uint8Array(samples),
      contacts:new Array(samples).fill(null), nq:model.nq,nv:model.nv,
    }:null;
    const row={baseCm,rollDeg,firstFootMs:null,fourFeetMs:null,nonFootMs:null,firstBody:null,
      firstGeom:null,firstGapMm:null,marginMm:null,minContactGapMm:null,nonFootSamples:0};
    const footKeys=feet.map(name=>"first"+name+"Ms");
    for(const k of footKeys)row[k]=null;
    let minHeight=Infinity,peakTilt=0,seen=0;
    for(let i=0;i<samples;i++){
      run.advanceTo(i*protocol.step);
      const t=i*stepMs,{feet:mask,tilt,nonFoot,stable}=run.metrics();
      const height=data.qpos[2];
      if(i===0){
        const actual=2*Math.atan2(data.qpos[4],data.qpos[3])*180/Math.PI;
        if(mask||nonFoot||Math.abs(actual-rollDeg)>1e-8||Math.abs(height-baseCm/100)>1e-9||
          data.qpos[5]!==0||data.qpos[6]!==0||data.qvel.some(v=>v!==0))throw new Error("Invalid initial state");
      }
      minHeight=Math.min(minHeight,height);
      peakTilt=Math.max(peakTilt,tilt);
      if(mask)row.firstFootMs??=t;
      if(mask===15)row.fourFeetMs??=t;
      if(mask&~seen){
        for(let j=0;j<4;j++)if(mask&(1<<j))row[footKeys[j]]??=t;
        seen|=mask;
      }
      if(nonFoot){
        const c=readContact();
        row.nonFootSamples++;
        if(row.nonFootMs===null){
          row.nonFootMs=t;
          row.firstBody=mujoco.mj_id2name(model,mujoco.mjtObj.mjOBJ_BODY.value,model.geom_bodyid[c.geom]);
          row.firstGeom=c.geom;
          row.firstGapMm=+c.gap.toFixed(8);
          row.marginMm=c.margin;
        }
        row.minContactGapMm=Math.min(row.minContactGapMm??Infinity,c.gap);
        if(trace)trace.contacts[i]=c;
      }
      if(trace){
        trace.qpos.set(data.qpos,i*model.nq);
        trace.velocity.set(data.qvel,i*model.nv);
        trace.feet[i]=mask;
        trace.tilt[i]=tilt;
        trace.stable[i]=+stable;
      }
    }
    const {score,failure,stableStart}=run.metrics();
    row.stableMs=score===null?null:Math.round(score*1000);
    row.failure=failure;
    row.finalStableMs=stableStart*stepMs<=maxScoreMs?stableStart*stepMs:null;
    row.minBaseMm=+(minHeight*1000).toFixed(2);
    row.peakTiltDeg=+peakTilt.toFixed(3);
    if(row.minContactGapMm!==null)row.minContactGapMm=+row.minContactGapMm.toFixed(8);
    if(data.time<protocol.duration-1e-7||!Number.isFinite(data.time))throw new Error("Incomplete integration");
    return {row:checkRow(row),trace};
  }finally{run.dispose();}
}
