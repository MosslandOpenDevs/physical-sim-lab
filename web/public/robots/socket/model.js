import {createReach} from "../reach/physics.js";

export const duration=4;
export const offsets=[0,1,3,5];
const dt=.002;
const clip=(t,min,max)=>Math.min(max,Math.max(min,t));
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);

export async function createSocket(bytes,millimetres) {
  const reference=await createReach(bytes);
  const {mujoco,model}=reference.freeView;
  const data=new mujoco.MjData(model);
  const plan=reference.planSocket(millimetres/1000);
  const plug=mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,"plug");
  const force=new mujoco.DoubleBuffer(6);
  let step,peak,contactTime;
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
    contactTime=null;
  }
  function advanceTo(time){
    const end=Math.floor(Math.min(time,duration)/dt+1e-8);
    while(step<end){
      const position=clip((step*dt-.25)/2.5,0,1)*80, index=Math.floor(position);
      const a=plan.positions[index],b=plan.positions[Math.min(80,index+1)];
      for(let i=0;i<model.nu;i++){
        data.ctrl[i]=a[i]+(b[i]-a[i])*(position-index);
        data.qfrc_applied[i]=data.qfrc_bias[i];
      }
      mujoco.mj_step(model,data);
      step++;
      if (!data.ncon) continue;
      const contacts=data.contact;
      let total=0;
      try {
        for (let i=0;i<contacts.size();i++){
          const contact=contacts.get(i);
          try {
            if(!contact.geom.includes(plug)) continue;
            mujoco.mj_contactForce(model,data,i,force);
            total+=force.GetView()[0];
          } finally {contact.delete();}
        }
      } finally {contacts.delete();}
      if (total>.05&&contactTime===null) contactTime=step*dt;
      peak=Math.max(peak,total);
    }
    mujoco.mj_fwdPosition(model,data);
  }
  reset();
  return {mujoco,model,data,focus:plan.origin,spec:{robot:"fr3"},reset,advanceTo,
    metrics(){
      const {depth,side,lateral}=measure();
      return {time:step*dt,depth,side,lateral,peak,contactTime,seated:depth>=.024&&lateral<=.002};
    }, dispose(){force.delete();data.delete();reference.dispose();}};
}
