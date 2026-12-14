import { createPolicy } from "./policy.js";

import { protocol, references, validateEntry } from "./challenge.js";

export const duration=protocol.duration;
const {step:dt, controlSteps, warmup, fallHeight}=protocol;
const neutral=new Float32Array([-0.1,0,0,0.3,-0.2,0,-0.1,0,0,0.3,-0.2,0]);
const kp=[100,100,100,150,40,40,100,100,100,150,40,40];
const kd=[2,2,2,4,2,2,2,2,2,4,2,2];
let runtime;

// Workers use the vendored module because they do not inherit HTML import maps.
async function loadMujoco(){
  const {default:load}=await import(typeof WorkerGlobalScope==="undefined"
    ?"@mujoco/mujoco":"../../vendor/mujoco.js");
  return load();
}

export async function createWalker(bytes,weights,{condition,beforeStep,afterStep}={}) {
  runtime ??= loadMujoco();
  const mujoco=await runtime;
  const vfs=new mujoco.MjVFS();
  let model;
  try {
    vfs.addBuffer("g1.mjb",bytes);
    model=mujoco.MjModel.mj_loadModel("g1.mjb",vfs);
  } finally {vfs.delete();}
  const data=new mujoco.MjData(model);
  const policy=createPolicy(weights);
  const observation=new Float32Array(47), target=new Float32Array(12);
  let lastAction=new Float32Array(12), step, count, squares, fallTime, speed, minHeight, tuning, unstable;
  function reset(command,entry=references[0]) {
    tuning=validateEntry(entry);
    mujoco.mj_resetData(model,data);
    mujoco.mj_forward(model,data);
    policy.reset();
    lastAction.fill(0);
    target.set(neutral);
    step=count=squares=0;
    fallTime=null;
    unstable=false;
    minHeight=data.qpos[2];
    speed=command;
  }
  function infer() {
    const {speed:command,hipScale}=condition?.(data.qpos[0],speed) ?? {speed,hipScale:1};
    const [w,x,y,z]=data.qpos.slice(3,7);
    observation.set([
      data.qvel[3]*0.25,data.qvel[4]*0.25,data.qvel[5]*0.25,
      2*(-z*x+w*y),-2*(z*y+w*x),1-2*(w*w+z*z),command*2,0,0,
    ]);
    for(let i=0;i<12;i++) {
      observation[9+i]=data.qpos[7+i]-neutral[i];
      observation[21+i]=data.qvel[6+i]*0.05;
      observation[33+i]=lastAction[i];
    }
    const phase=2*Math.PI*(step*dt%0.8)/0.8;
    observation[45]=Math.sin(phase);
    observation[46]=Math.cos(phase);
    lastAction=policy.act(observation);
    for(let i=0;i<12;i++) {
      const pair=i%6;
      target[i]=neutral[i]+0.25*lastAction[i]*tuning.scale[pair]*(pair===0?hipScale:1)+tuning.offset[pair];
    }
  }
  function advanceTo(time) {
    const end=Math.min(Math.round(duration/dt),Math.floor(time/dt+1e-9));
    while(step<end&&!unstable) {
      for(let i=0;i<12;i++) data.ctrl[i]=kp[i]*(target[i]-data.qpos[7+i])-kd[i]*data.qvel[6+i];
      // The unmodified challenge supplies neither of these experiment hooks.
      beforeStep?.(step,target);
      mujoco.mj_step(model,data);
      step++;
      if (!data.qpos.every(Number.isFinite) || !data.qvel.every(Number.isFinite) ||
          Math.abs(data.time-step*dt)>dt/2) {
        unstable=true;
        break;
      }
      minHeight=Math.min(minHeight,data.qpos[2]);
      if(fallTime===null && data.qpos[2]<fallHeight) fallTime=step*dt;
      if(step>=Math.round(warmup/dt)) {squares+=(data.qvel[0]-speed)**2;count++;}
      afterStep?.(step);
      if(step%controlSteps===0) infer();
    }
    if (!unstable) mujoco.mj_fwdPosition(model,data);
  }
  function metrics() {
    return {time:step*dt,distance:data.qpos[0]-model.qpos0[0], drift:data.qpos[1]-model.qpos0[1],
      forwardSpeed:data.qvel[0],rmse:count?Math.sqrt(squares/count):null,fallTime,minHeight,unstable};
  }
  reset(0.5);
  return { mujoco,model,data,spec:{robot:"g1"},reset,advanceTo,metrics,
    dispose(){data.delete();model.delete();} };
}
