import {createStairs,duration as approach} from "../stairs/model.js";

export const duration=approach;
export const courses={low:{rise:.045,file:"go2-stairs-low"},medium:{rise:.075,file:"go2-stairs"},high:{rise:.10,file:"go2-stairs-high"}};
const dt=.002, controlSteps=10;
const clamp=(value,limit)=>Math.min(limit,Math.max(-limit,value));

export async function createDynamicStairs(bytes,adaptive,rise) {
  const reference=await createStairs(bytes,adaptive,rise);
  const {mujoco,model}=reference;
  const data=new mujoco.MjData(model);
  const id=name=>mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,name);
  const feet=["FL","FR","RL","RR"].map(id);
  const terrain=new Set(["floor","stair-1","stair-2","stair-3"].map(id));
  const ledges=[.30,.62,.94];
  let step,slip,fall,finish,passed,prior,priorSupport,support;
  function sample() {
    const items=data.contact, grounded=new Set();
    try {
      for(let i=0;i<items.size();i++){
        const contact=items.get(i);
        try {
          const [a,b]=contact.geom;
          if (terrain.has(a)&&feet.includes(b)) grounded.add(b);
          if (terrain.has(b)&&feet.includes(a)) grounded.add(a);
        } finally {contact.delete();}
      }
    } finally {items.delete();}
    const points=feet.map(foot=>Array.from(data.geom_xpos.slice(3*foot,3*foot+3)));
    points.forEach(([x,y],i)=>{
      if (grounded.has(feet[i])&&priorSupport.has(feet[i])) {
        const distance=Math.hypot(x-prior[i][0],y-prior[i][1]);
        if (distance>.002) slip+=distance;
      }
    });
    const [, ,z,w,x,y]=data.qpos;
    const floor=rise*ledges.filter(edge=>data.qpos[0]>=edge).length;
    const tilt=Math.acos(Math.max(-1,Math.min(1,1-2*(x*x+y*y))));
    const time=step*dt;
    if (fall===null&&(z-floor<.105||tilt>.85||!Number.isFinite(w))) fall=time;
    if(fall===null){
      passed=Math.max(passed,ledges.filter(edge=>points.every(point=>point[0]>edge+.022)&&data.qpos[0]>edge).length);
      if(passed===3&&finish===null) finish=time;
    }
    prior=points;
    priorSupport=grounded;
    support=grounded.size;
  }
  function reset(){
    reference.reset();
    mujoco.mj_resetData(model,data);
    data.qpos.set(reference.data.qpos);
    data.qvel[0]=.20;
    mujoco.mj_forward(model,data);
    step=slip=passed=support=0;
    fall=finish=null;
    prior=[];
    priorSupport=new Set();
    sample();
  }
  function advanceTo(time){
    const end=Math.floor(Math.min(time,duration)/dt+1e-8);
    while(step<end){
      if(step%controlSteps===0) reference.advanceTo(step*dt);
      const target=reference.data.qpos;
      for(let i=0;i<12;i++){
        const torque=55*(target[7+i]-data.qpos[7+i])-3.2*data.qvel[6+i];
        data.ctrl[i]=clamp(torque,Math.abs(model.actuator_ctrlrange[2*i+1]));
      }
      mujoco.mj_step(model,data);
      step++;
      if(step%controlSteps===0) sample();
    }
    mujoco.mj_fwdPosition(model,data);
  }
  reset();
  return {mujoco,model,data,spec:{robot:"go2"},reset,advanceTo,
    metrics:()=>({time:step*dt,slip,fall,finish,passed,support,distance:data.qpos[0]}),
    dispose(){data.delete();reference.dispose();}};
}
