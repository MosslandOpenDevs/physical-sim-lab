import {createLandingProbe} from "../../landing/challenge.js";
import {samples,stepMs,presets} from "../protocol.js";
import {crossSection} from "../section.js";
import {runMargin} from "./experiment.js";
import {fixedResult,margins} from "./conditions.js";

export function setPose(pose,trace,i){
  pose.data.qpos.set(trace.qpos.subarray(i*trace.nq,(i+1)*trace.nq));
  pose.mujoco.mj_fwdPosition(pose.model,pose.data);
}

export async function comparison(bytes,setting){
  const base=await runMargin(bytes,{...setting,mode:"reference"},true);
  const rerun=await runMargin(bytes,setting,true);
  const pair=[base,rerun];
  const pose=await createLandingProbe(bytes,presets.reference,{height:.4,rollDeg:8});
  const {model,mujoco:mj}=pose;
  try{
    // Use the same geometry in both views. With no flagged contact, pick the
    // lower rear thigh at first foot contact as a reproducible reference.
    const contact=base.trace.contacts.find(Boolean)??rerun.trace.contacts.find(Boolean);
    const firstFoot=base.trace.feet.findIndex(Boolean);
    let index=contact?.geom;
    if(!index){
      const thighs=[];
      setPose(pose,base.trace,Math.max(0,firstFoot));
      for(let i=1;i<model.ngeom;i++){
        const label=mj.mj_id2name(model,mj.mjtObj.mjOBJ_BODY.value,model.geom_bodyid[i]);
        if(["RL_thigh","RR_thigh"].includes(label))thighs.push(i);
      }
      index=thighs.sort((a,b)=>crossSection(pose,a).gapMm-crossSection(pose,b).gapMm)[0];
    }
    const body=mj.mj_id2name(model,mj.mjtObj.mjOBJ_BODY.value,model.geom_bodyid[index]);
    for(const {trace} of pair){
      trace.gap=new Float64Array(samples);
      for(let i=0;i<samples;i++){
        setPose(pose,trace,i);
        trace.gap[i]=crossSection(pose,index).gapMm;
      }
    }
    const firstDifference=base.trace.gap.findIndex((g,i)=>Math.abs(g-rerun.trace.gap[i])>1e-6);
    return {pair,index,body,hasContact:!!contact,firstFootMs:firstFoot<0?null:firstFoot*stepMs,
      divergenceMs:firstDifference<0?null:firstDifference*stepMs,
      fixed:fixedResult(base.row,setting.mode)};
  }finally{pose.dispose();}
}

export function traceCSV({pair,index,body}){
  const columns=["heightCm","rollDeg","id","marginMm","geom","body","ms","originalGapMm","rerunGapMm",
    "originalContactGeom","originalMinContactMm","rescoredContact","rerunContactGeom","rerunMinContactMm",
    "originalFootMask","rerunFootMask","originalStable","rerunStable"];
  const [a,b]=pair.map(r=>r.trace),{heightCm,rollDeg,id,mode}=pair[1].row;
  const limit=margins[mode];
  const rows=[columns.join(",")];
  for(let i=0;i<samples;i++){
    const left=a.contacts[i],right=b.contacts[i];
    rows.push([heightCm,rollDeg,id,limit,index,body,i*stepMs,a.gap[i],b.gap[i],left?.geom,left?.gap,
      Number(!!left&&Number(left.gap.toFixed(8))<=limit),right?.geom,right?.gap,
      a.feet[i],b.feet[i],a.stable[i],b.stable[i]].join(","));
  }
  return rows.join("\n")+"\n";
}
