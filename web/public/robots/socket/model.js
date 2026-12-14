import {createReach} from "../reach/physics.js";

export const duration=4;
export const offsets=[0,1,3,5];
const dt=.002;
const clip=(t,min,max)=>Math.min(max,Math.max(min,t));
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);

export async function createSocket(bytes,millimetres,{timeMs=20,search=false,record=false,continuous=false,correct=null,tiltDeg=0,friction=null}={}) {
  if (![10,15,20,25,30].includes(timeMs)) throw new Error("Unsupported contact time constant");
  if (!Number.isFinite(tiltDeg)||Math.abs(tiltDeg)>4) throw new Error("Unsupported wrist tilt");
  if (friction!==null&&![.15,.5,1].includes(friction)) throw new Error("Unsupported friction");
  const reference=await createReach(bytes);
  const {mujoco,model}=reference.freeView;
  const data=new mujoco.MjData(model);
  const plan=reference.planSocket(millimetres/1000,tiltDeg);
  const plug=mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,"plug");
  const force=new mujoco.DoubleBuffer(6);
  for(let i=0;i<model.ngeom;i++){
    const name=mujoco.mj_id2name(model,mujoco.mjtObj.mjOBJ_GEOM.value,i)??"";
    if(i===plug||name.startsWith("socket-wall-")){
      model.geom_solref[i*2]=timeMs/1000;
      if(friction!==null)model.geom_friction[i*3]=friction;
    }
  }
  // The fixed search probes both sides. A supplied correction uses a single relative move.
  const paths=[plan.positions];
  if(search&&!correct){
    for(const delta of [-3.5,3.5]) paths.push(reference.planSocket((millimetres+delta)/1000,tiltDeg).positions);
  }
  const trace=[];
  let rewind,command,centroid,correction,observation;
  let step,peak,contactTime,peakTime,attempt,trigger,previousLoad,committed;
  function targetAt(time) {
    const normal=clip((time-.25)/2.5,0,1)*80;
    if (!search) return {position:normal,path:0};
    if (!committed && previousLoad>5 && (trigger===null||time-trigger>=.72) && attempt<(correct?1:2)) {
      if(correct){
        observation={centroidMm:centroid,loadN:previousLoad};
        correction=correct({...observation});
        if(!Number.isFinite(correction)||Math.abs(correction)>8) throw new Error("Invalid correction");
        paths[1]=reference.planSocket((millimetres+correction)/1000,tiltDeg).positions;
      }
      rewind=continuous?command:54;
      trigger=time;
      attempt++;
    }
    if (trigger===null) return {position:normal,path:0};
    const elapsed=time-trigger;
    // Unload above the rim, translate laterally, then advance to waypoint 58.
    if(elapsed<.18) return {position:rewind-(rewind-42)*elapsed/.18,path:attempt-1};
    if(elapsed<.34) return {position:42,path:attempt-1,blend:(elapsed-.18)/.16};
    if (elapsed<.72) return {position:42+16*(elapsed-.34)/.38,path:attempt};
    if(measure().depth>.004) committed=true;
    return {position:58+22*clip((elapsed-.72)/.52,0,1),path:attempt};
  }
  function measure(){
    const center=data.geom_xpos.slice(3*plug,3*plug+3);
    const relative=Array.from(center,(value,i)=>value-plan.origin[i]);
    const forward=[data.geom_xmat[9*plug+2],data.geom_xmat[9*plug+5],data.geom_xmat[9*plug+8]];
    const depth=dot(relative,plan.axis)+.020*dot(forward,plan.axis);
    const side=dot(relative,plan.side);
    const perpendicular=relative.map((value,i)=>value-dot(relative,plan.axis)*plan.axis[i]);
    return {depth,side,lateral:Math.hypot(...perpendicular)};
  }
  function reset(){
    mujoco.mj_resetData(model,data);
    data.qpos.set(plan.positions[0]);
    data.ctrl.set(plan.positions[0]);
    mujoco.mj_forward(model,data);
    step=peak=0;
    contactTime=peakTime=trigger=null;
    attempt=previousLoad=command=centroid=0;
    observation=correction=null;
    committed=false;
    trace.length=0;
    if(record) trace.push({time:0,...measure(),load:0,point:null,q:Array.from(data.qpos),attempt});
  }
  function advanceTo(time){
    const end=Math.floor(Math.min(time,duration)/dt+1e-8);
    while(step<end){
      const {position,path,blend=0}=targetAt(step*dt);
      command=position;
      const index=Math.floor(position);
      const a=paths[path][index],b=paths[path][Math.min(80,index+1)];
      for(let i=0;i<model.nu;i++){
        data.ctrl[i]=a[i]+(b[i]-a[i])*(position-index);
        if (blend) data.ctrl[i]+=blend*(paths[path+1][index][i]-a[i]);
        data.qfrc_applied[i]=data.qfrc_bias[i];
      }
      mujoco.mj_step(model,data);
      step++;
      if (!data.ncon&&!record&&!search) continue;
      const contacts=data.contact;
      let total=0,moment=0,strongest=0,point=null;
      try {
        for (let i=0;i<contacts.size();i++){
          const contact=contacts.get(i);
          try {
            if(!contact.geom.includes(plug)) continue;
            mujoco.mj_contactForce(model,data,i,force);
            const normal=force.GetView()[0];
            total+=normal;
            if(correct&&attempt===0){
              // Normal-load centroid along the plug's local X axis. No socket position enters this measurement.
              for(let j=0;j<3;j++){
                moment+=normal*(contact.pos[j]-data.geom_xpos[3*plug+j])*data.geom_xmat[9*plug+j*3];
              }
            }
            if(record&&normal>strongest){
              point=Array.from(contact.pos);
              strongest=normal;
            }
          } finally {contact.delete();}
        }
      } finally {contacts.delete();}
      if (total>.05&&contactTime===null) contactTime=step*dt;
      if(total>peak) {peakTime=step*dt;peak=total;}
      if(correct&&total>0)centroid=1000*moment/total;
      previousLoad=total;
      if(record){
        mujoco.mj_fwdPosition(model,data);
        trace.push({time:step*dt,...measure(),load:total,point,q:Array.from(data.qpos),attempt});
      }
    }
    mujoco.mj_fwdPosition(model,data);
  }
  reset();
  function showFrame(index){
    const pose=reference.lockedView.data;
    pose.qpos.set(trace[index].q);
    mujoco.mj_fwdPosition(model,pose);
  }
  return {mujoco,model,data,trace,showFrame,replay:{...reference.lockedView,focus:plan.origin},focus:plan.origin,spec:{robot:"fr3"},reset,advanceTo,
    feedback:()=>({observation,correction}),
    metrics(){
      const {depth,side,lateral}=measure();
      return {time:step*dt,depth,side,lateral,peak,contactTime,peakTime,attempt,seated:depth>=.024&&lateral<=.002};
    }, dispose(){force.delete();data.delete();reference.dispose();}};
}
