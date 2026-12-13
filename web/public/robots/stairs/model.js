import loadMujoco from "@mujoco/mujoco";

export const duration=7.2;
const interval=0.02, stride=0.32, period=1.6, radius=0.022;
const ledges=[0.30,0.62,0.94];
const level=x=>ledges.filter(edge=>x>=edge).length;

const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>{const v=clamp(t);return v*v*(3-2*v);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0);
let runtime;

export async function createStairs(bytes,adaptive,rise=0.075) {
  runtime ??=loadMujoco();
  const mujoco=await runtime, vfs=new mujoco.MjVFS();
  let model;
  try {
    vfs.addBuffer("stairs.mjb",bytes);
    model=mujoco.MjModel.mj_loadModel("stairs.mjb",vfs);
  } finally {vfs.delete();}
  const data=new mujoco.MjData(model);
  const id=name=>mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,name);
  const feet=["FL","FR","RL","RR"].map(id), steps=ledges.map((_,i)=>id(`stair-${i+1}`));
  const top=x=>level(x)*rise;
  const delays=[0,0.38,0.25,0.57];
  const footPose=()=>feet.map(geom=>Array.from(data.geom_xpos.slice(geom*3,geom*3+3)));
  let start,frame,next,priorHits,hits,passed,finished;
  function solve(goals) {
    for (let iteration=0;iteration<8;iteration++) {
      mujoco.mj_kinematics(model,data);
      const current=footPose();
      const errors=current.map((pos,leg)=>pos.map((value,i)=>goals[leg][i]-value));
      if (errors.every(vector=>Math.hypot(...vector)<0.00015)) break;
      const columns=[];
      for (let axis=0;axis<3;axis++) {
        for (let leg=0;leg<4;leg++) data.qpos[7+3*leg+axis]+=0.0001;
        mujoco.mj_kinematics(model,data);
        columns.push(footPose().map((pos,leg)=>pos.map((value,i)=>(value-current[leg][i])/0.0001)));
        for (let leg=0;leg<4;leg++) data.qpos[7+3*leg+axis]-=0.0001;
      }
      for (let leg=0;leg<4;leg++) {
        const [a,b,c]=columns.map(column=>column[leg]);
        const rows=[cross(b,c),cross(c,a),cross(a,b)];
        const determinant=dot(a,rows[0]);
        if (Math.abs(determinant)<1e-6) continue;
        for (let axis=0;axis<3;axis++) {
          const index=3*leg+axis, q=7+index, limit=2*(index+1);
          const delta=Math.min(0.18,Math.max(-0.18,dot(errors[leg],rows[axis])/determinant));
          data.qpos[q]=Math.min(model.jnt_range[limit+1],Math.max(model.jnt_range[limit],data.qpos[q]+delta));
        }
      }
    }
    mujoco.mj_fwdPosition(model,data);
  }
  function sample(time) {
    const x=time*stride/period;
    data.qpos[0]=x;
    data.qpos[2]=0.287+ledges.reduce((height,edge)=>height+rise*smooth((x-edge+0.25)/0.54),0);
    const goals=start.map(([initial,y],leg)=>{
      const progress=Math.max(0,(time-delays[leg])/period);
      const cycle=Math.floor(progress), phase=progress-cycle;
      const from=initial+cycle*stride, to=from+stride;
      const swing=clamp((phase-0.13)/0.55);
      const horizontal=adaptive?smooth((swing-0.28)/0.52):smooth(swing);
      const z=adaptive?(top(from)+(Math.max(top(from),top(to))+0.042-top(from))*smooth(swing/0.28)-
        (Math.max(top(from),top(to))+0.042-top(to))*smooth((swing-0.80)/0.20)):
        (top(from)+(top(to)-top(from))*smooth(swing)+0.027*Math.sin(Math.PI*swing));
      return [from+(to-from)*horizontal,y,radius+z+0.001];
    });
    solve(goals);
    const points=footPose(), contacts=new Set();
    for (const [leg,foot] of feet.entries()) {
      for (const [index,step] of steps.entries()) {
        const edge=ledges[index], point=points[leg];
        if (Math.abs(point[0]-edge)>radius+0.002||point[2]>top(edge)+radius-0.002) continue;
        if (mujoco.mj_geomDistance(model,data,foot,step,0.1,null)<-0.002) contacts.add(`${leg}:${index}`);
      }
    }
    for (const key of contacts) if (!priorHits.has(key)) hits++;
    priorHits=contacts;
    passed=Math.max(passed,ledges.filter(edge=>points.every(point=>point[0]>edge+radius)).length);
    if (passed===3&&finished===null) finished=time;
  }
  function reset() {
    mujoco.mj_resetDataKeyframe(model,data,0);
    mujoco.mj_fwdPosition(model,data);
    start=footPose();
    frame=next=hits=passed=0;
    finished=null;
    priorHits=new Set();
    sample(0);
  }
  function advanceTo(time) {
    const end=Math.floor(Math.min(duration,time)/interval+1e-8);
    while (next<end) {
      next++;
      frame=next*interval;
      sample(frame);
    }
  }
  reset();
  return {mujoco,model,data,spec:{robot:"go2"},reset,advanceTo,
    metrics:()=>({time:frame,hits,passed,finished,contacts:priorHits.size}),
    dispose(){data.delete();model.delete();}};
}
