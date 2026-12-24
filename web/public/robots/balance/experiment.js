import {createWalker} from "../g1/physics.js";
import {createObserver} from "./observer.js";
import {dt,lastStep,pulse,settings,traceFields} from "./protocol.js";

const quietStart=Math.round(settings.warmup/dt);
const required=Math.round(settings.windowMs/(1000*dt));
const hypot=Math.hypot;

function captureBuffer(bodies){
  return {
    poses:new Float32Array((lastStep+1)*bodies*7),
    series:Object.fromEntries(traceFields.map(k=>[k,new Float64Array(lastStep+1)])),
  };
}

export async function createExperiment(bytes,weights){
  const walker=await createWalker(bytes,weights,{beforeStep,afterStep});
  const {mujoco:mj,model,data}=walker;
  const body=name=>mj.mj_name2id(model,mj.mjtObj.mjOBJ_BODY.value,name);
  const pelvis=body("pelvis");
  const feet=["left","right"].map(side=>body(side+"_ankle_roll_link"));
  const floor=mj.mj_name2id(model,mj.mjtObj.mjOBJ_GEOM.value,"floor");
  if(model.opt.timestep!==dt||floor<0||pelvis!==1||feet[0]!==7||feet[1]!==13)
    throw new Error("G1 pulse test requires the pinned walking model");
  const observer=createObserver(mj,model,data,feet);
  const force=new mj.DoubleBuffer(6);
  const exact={},rounded={},load={};
  let output,disturbance,readings,stats,firstInBand,fallen,controls,targets,states,report;
  function pose(i){
    const {poses,series:s}=output;
    const base=i*model.nbody*7;
    poses.set(data.xpos,base);
    poses.set(data.xquat,base+3*model.nbody);
    const q=data.xquat;
    s.tiltDeg[i]=Math.acos(Math.max(-1,Math.min(1,1-2*(q[5]**2+q[6]**2))))*180/Math.PI;
  }
  function measureBase(i){
    const {series:s}=output;
    const pos=data.qpos,vel=data.qvel;
    if(states)states.set(pos,i*model.nq);
    s.pelvisX[i]=pos[0];s.pelvisY[i]=pos[1];s.pelvisZ[i]=pos[2];
    s.vx[i]=vel[0];s.vy[i]=vel[1];s.vz[i]=vel[2];
  }
  // Independent simulator readout, used only for support labels and display.
  // Convert the contact-frame force on geom 2 into the world's vertical axis.
  function supportLoads(points){
    load.left=load.right=0;
    if(!data.ncon)return;
    const list=data.contact;
    const ids=model.geom_bodyid;
    try{
      for(let j=0;j<list.size();j++){
        const contact=list.get(j);
        try{
          const pair=contact.geom;
          if(pair[0]!==floor&&pair[1]!==floor)continue;
          const sign=pair[0]===floor?1:-1;
          const foot=ids[sign===1?pair[1]:pair[0]];
          if(foot!==feet[0]&&foot!==feet[1])continue;
          mj.mj_contactForce(model,data,j,force);
          const frame=contact.frame,f=force.GetView();
          const vertical=sign*(f[0]*frame[2]+f[1]*frame[5]+f[2]*frame[8]);
          if(points&&vertical>0)points.push([contact.pos[0],contact.pos[1]]);
          if(foot===feet[0])load.left+=vertical;else load.right+=vertical;
        }finally{contact.delete();}
      }
    }finally{list.delete();}
  }
  function beforeStep(i,target){
    const on=disturbance.first<=i&&i<disturbance.stop;
    const field=data.xfrc_applied;
    field[pelvis*6]=on?disturbance.x:0;
    field[pelvis*6+1]=on?disturbance.y:0;
    readings=!!output||i>=quietStart&&i<disturbance.stop;
    if(readings)observer.before();
    if(output){
      measureBase(i);
      output.series.pushX[i]=field[pelvis*6];
      output.series.pushY[i]=field[pelvis*6+1];
    }
    if(controls)controls.set(data.ctrl,i*model.nu);
    if(targets&&i%settings.controlSteps===0)targets.set(target,i*model.nu/settings.controlSteps);
  }
  function afterStep(completed){
    if(report&&completed%160===0)report(completed/lastStep);
    const i=completed-1;
    const {first,stop}=disturbance;
    stats.maxDrift=Math.max(stats.maxDrift,Math.abs(data.qpos[1]-model.qpos0[1]));
    if(data.qpos[2]<settings.fallHeight)fallen=true;
    if(!fallen&&completed>=stop&&stats.speedReturn===null){
      if(Math.abs(data.qvel[0]-settings.command)<=settings.tolerance){
        firstInBand??=completed;
        if(completed-firstInBand>=required)stats.speedReturn=(firstInBand-stop)*dt;
      }else firstInBand=null;
    }
    if(readings){
      observer.prepare();
      observer.read(false,exact);
      observer.read(true,rounded);
      if(i>=first&&i<stop){
        stats.estX+=dt*exact.x;stats.estY+=dt*exact.y;
        stats.roundedX+=dt*rounded.x;stats.roundedY+=dt*rounded.y;
        stats.rawX+=dt*exact.rawX;stats.rawY+=dt*exact.rawY;
      }else if(i>=quietStart&&i<first){
        stats.quietRms+=exact.x**2+exact.y**2;
        stats.roundedQuietRms+=rounded.x**2+rounded.y**2;
        stats.rawQuietRms+=exact.rawX**2+exact.rawY**2;
      }
    }
    // Pose, loads and finite-difference estimates are indexed by interval
    // START. State at 8 s is appended separately and has no outgoing interval.
    // Use the last undisturbed interval for the pre-pulse stance label.
    const probe=output?.probe;
    if(probe){
      // Pelvis subtree includes all moving links of this single free robot.
      probe.com.set(data.subtree_com.subarray(3,6),3*i);
      let peak=0;
      for(let j=6;j<model.nv;j++)peak=Math.max(peak,Math.abs(data.qfrc_actuator[j]));
      probe.torque[i]=peak;
      probe.contacts[i]=[];
    }
    if(output||i===first-1)supportLoads(probe?.contacts[i]);
    if(i===first-1){stats.leftN=load.left;stats.rightN=load.right;}
    if(output){
      pose(i);
      const s=output.series;
      s.leftN[i]=load.left;s.rightN[i]=load.right;
      s.estimateX[i]=exact.x;s.estimateY[i]=exact.y;
      s.roundedX[i]=rounded.x;s.roundedY[i]=rounded.y;
      s.rawX[i]=exact.rawX;s.rawY[i]=exact.rawY;
      s.leftEstimateN[i]=exact.left;s.rightEstimateN[i]=exact.right;
    }
  }
  function run(fixture,{record=false,commands=false,jointStates=false,diagnostics=false,onProgress}={}){
    report=onProgress;
    if(jointStates&&!record)throw new Error("Joint states require trace recording");
    states=jointStates?new Float64Array((lastStep+1)*model.nq):null;
    disturbance=pulse(fixture);
    output=record?captureBuffer(model.nbody):null;
    if(record&&diagnostics)output.probe={
      com:new Float64Array(lastStep*3),torque:new Float64Array(lastStep),contacts:[],
    };
    controls=commands?new Float64Array(lastStep*model.nu):null;
    targets=commands?new Float64Array(lastStep*model.nu/settings.controlSteps):null;
    firstInBand=null;
    fallen=false;
    stats={estX:0,estY:0,roundedX:0,roundedY:0,rawX:0,rawY:0,
      quietRms:0,roundedQuietRms:0,rawQuietRms:0,maxDrift:0,speedReturn:null};
    walker.reset(settings.command);
    walker.advanceTo(settings.duration);
    const metrics=walker.metrics();
    if(metrics.unstable||metrics.time!==settings.duration)throw new Error("Unstable integration");
    const {first,stop,x,y}=disturbance;
    for(const field of ["quietRms","roundedQuietRms","rawQuietRms"])
      stats[field]=Math.sqrt(stats[field]/(first-quietStart));
    const difference=(a,b)=>hypot(x*(stop-first)*dt-a,y*(stop-first)*dt-b);
    stats.err=difference(stats.estX,stats.estY);
    stats.roundedErr=difference(stats.roundedX,stats.roundedY);
    stats.rawErr=difference(stats.rawX,stats.rawY);
    const {durationMs,phaseMs,directionDeg,impulseNs}=fixture;
    const summary={durationMs,phaseMs,directionDeg,impulseNs,...metrics,...stats};
    if(output){
      measureBase(lastStep);
      pose(lastStep);
      for(const k of traceFields.slice(7))output.series[k][lastStep]=NaN;
    }
    const result={summary,...output,controls,targets,states};
    output=null;controls=targets=states=null;
    return result;
  }
  return {run,model,mujoco:mj,dispose(){observer.dispose();force.delete();walker.dispose();}};
}
