import {createReach} from "../../robots/reach/physics.js";
import {measurePose} from "./geometry.js";

export const stepSeconds=.002, endStep=2000, dwellSteps=120, stride=5;
export const clockStep=940;
const smooth=v=>v*v*(3-2*v);
const clip=v=>Math.max(0,Math.min(1,v));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const magnitude=values=>Math.hypot(values[0],values[1],values[2]);
const at=(path,index,j)=>{
  const k=Math.floor(index),u=index-k;
  return path[k][j]+(path[Math.min(80,k+1)][j]-path[k][j])*u;
};

// The same arm path is used for every hidden X/Y error. Only the four fixed
// socket wall poses move between trials. The controller cannot read those poses.
export async function createProbe(bytes,{substeps=1}={}){
  if(![1,2,4,8].includes(substeps))throw new Error("Unsupported integration step");
  const reference=await createReach(bytes);
  const {mujoco:mj,model}=reference.freeView;
  if(model.nmocap!==4||model.nsensordata!==6||model.opt.timestep!==stepSeconds||
    model.nq!==7||model.nu!==7)throw new Error("Instrumented FR3 model required");
  model.opt.timestep=stepSeconds/substeps;
  const data=new mj.MjData(model);
  const plug=mj.mj_name2id(model,mj.mjtObj.mjOBJ_GEOM.value,"plug");
  const normalForce=new mj.DoubleBuffer(6);
  const plan=reference.planSocket(0);
  const axes=[plan.side,plan.across,plan.axis];
  const radius=.0012;
  const probePaths=[plan.positions,reference.planSocket(radius).positions,
    reference.planSocket(0,0,radius).positions,reference.planSocket(-radius).positions,
    reference.planSocket(0,0,-radius).positions,plan.positions];
  const walls=[];
  for(const axis of [0,1])for(const sign of [-1,1]){
    const id=mj.mj_name2id(model,mj.mjtObj.mjOBJ_BODY.value,"wall-"+axis+"-"+sign);
    const mocap=model.body_mocapid[id];
    if(!(mocap>=0))throw new Error("Missing wall body");
    walls.push({axis,sign,mocap});
  }
  function configure({dxMm,dyMm,clearanceMm,timeMs}){
    if(![dxMm,dyMm].every(x=>Number.isFinite(x)&&Math.abs(x)<=5)||
      ![.25,.375,.4,.5,.7,.75,1,2].includes(clearanceMm)||![10,13,14,15,20,23,24,25,30].includes(timeMs))
      throw new Error("Unknown probe fixture");
    for(let i=0;i<model.ngeom;i++){
      const name=mj.mj_id2name(model,mj.mjtObj.mjOBJ_GEOM.value,i)??"";
      if(i===plug||name.startsWith("socket-wall-"))model.geom_solref[2*i]=timeMs/1000;
    }
    mj.mj_resetData(model,data);
    const origin=plan.origin.map((v,j)=>v-(dxMm*axes[0][j]+dyMm*axes[1][j])/1000);
    for(const {axis,sign,mocap} of walls){
      for(let j=0;j<3;j++){
        data.mocap_pos[3*mocap+j]=origin[j]+sign*(clearanceMm-2)*axes[axis][j]/1000;
      }
    }
    data.qpos.set(plan.positions[0]);
    data.ctrl.set(plan.positions[0]);
    mj.mj_forward(model,data);
    data.qfrc_applied.set(data.qfrc_bias);
    mj.mj_forward(model,data);
    return {origin,tare:Array.from(data.sensordata)};
  }
  function measure(origin,clearance){
    const relative=origin.map((v,j)=>1000*(data.geom_xpos[3*plug+j]-v));
    const center=axes.map(axis=>dot(axis,relative));
    const basis=[];
    for(const axis of axes)for(let k=0;k<3;k++){
      const i=9*plug+k;
      basis.push(axis[0]*data.geom_xmat[i]+axis[1]*data.geom_xmat[i+3]+axis[2]*data.geom_xmat[i+6]);
    }
    return measurePose(center,basis,clearance);
  }
  function contacts(){
    let load=0,best=0,point=null;
    if(data.ncon){
      const list=data.contact;
      try{
        for(let i=0;i<list.size();i++){
          const contact=list.get(i);
          try{
            if(!contact.geom.includes(plug))continue;
            mj.mj_contactForce(model,data,i,normalForce);
            const normal=normalForce.GetView()[0];
            load+=normal;
            if(normal>best){point=Array.from(contact.pos);best=normal;}
          }finally{contact.delete();}
        }
      }finally{list.delete();}
    }
    return {load,point};
  }
  function run(fixture,{mode="direct",correct=null,record=false,observeOnly=false,commands=false,clocked=false,onHoldSample=null}={}){
    if(!["direct","hold","probe"].includes(mode))throw new Error("Unknown probe mode");
    if(clocked&&mode!=="probe")throw new Error("Timed study requires the probe path");
    if(mode!=="direct"&&!correct&&!observeOnly)throw new Error("Missing correction policy");
    const {origin,tare}=configure(fixture);
    const bias=data.qfrc_bias.slice();
    const inputs=commands?{q0:Array.from(data.qpos),walls:Array.from(data.mocap_pos),ctrl:[],applied:[]}:null;
    const {clearanceMm}=fixture;
    const trace=[],window=[];
    const poses=record?new Float64Array((endStep+1)*model.ngeom*12):null;
    let trigger=null,start=0,shift=null,path=null,peakN=0,peakStep=0,impulseNs=0,stable=null,last;
    // The timed study begins on the same control tick for every trial. It
    // never consults the wrist sensor to decide when to collect observations.
    if(clocked){
      trigger=clockStep;
      start=80*clip((clockStep-125)/1250);
    }
    function jointState(){
      const error=Array.from(data.qpos,(q,j)=>(data.ctrl[j]-q)*1000);
      return error.concat(Array.from(data.qvel));
    }
    function capture(step,phase,wrench,forceN,contact){
      const offset=step*model.ngeom*12;
      poses.set(data.geom_xpos,offset);
      poses.set(data.geom_xmat,offset+3*model.ngeom);
      trace.push({time:step*stepSeconds,phase,wrench,forceN,...contact,...last,q:Array.from(data.qpos)});
    }
    if(record){
      last=measure(origin,clearanceMm);
      capture(0,"Approach",Array(6).fill(0),0,{load:0,point:null});
    }
    for(let step=0;step<endStep;step++){
      let phase="Approach",position=80*clip((step-125)/1250);
      let first=plan.positions,second=first,blend=0;
      if(trigger!==null&&step>=trigger&&mode!=="direct"){
        const elapsed=step-trigger;
        const age=elapsed-dwellSteps;
        if(age<0){
          // Match the time and axial command. Only the lateral motion differs.
          phase=mode==="probe"?"Explore":"Dwell";
          position=start+.35*smooth(clip(elapsed/30));
          if(mode==="probe"){
            const leg=5*elapsed/dwellSteps,k=Math.floor(leg);
            first=probePaths[k];second=probePaths[k+1];blend=smooth(leg-k);
          }
        }else if(age<90){
          phase="Withdraw";
          position=start+.35+(42-start-.35)*smooth(age/90);
        }else if(age<170){
          phase="Shift";
          position=42;second=path;blend=smooth((age-90)/80);
        }else{
          phase="Reinsert";
          position=42+38*clip((age-170)/450);
          first=path;
        }
      }
      for(let j=0;j<model.nu;j++){
        const a=at(first,position,j);
        data.ctrl[j]=blend?a+(at(second,position,j)-a)*blend:a;
        data.qfrc_applied[j]=bias[j];
      }
      if(inputs){
        inputs.ctrl.push(Array.from(data.ctrl));
        inputs.applied.push(Array.from(data.qfrc_applied));
      }
      // Keep command updates, bias sampling and sensor sampling on the same
      // 2 ms clock at every resolution. Hold inputs over the shorter substeps.
      const sampling=clocked&&step>=clockStep&&step<=clockStep+dwellSteps&&(step-clockStep)%stride===0;
      const joints=clocked&&(record||sampling)?jointState():null;
      mj.mj_step(model,data);
      bias.set(data.qfrc_bias);
      const index=step+1;
      const wrench=tare.map((v,i)=>(data.sensordata[i]-v)*(i<3?1:1000));
      const contact=record?contacts():null;
      for(let sub=1;sub<substeps;sub++)mj.mj_step(model,data);
      const forceN=magnitude(wrench);
      // mj_step evaluates the wrench before integration. Align the new
      // clocked traces exactly with the joint readings at the interval start.
      // The original threshold study timestamps the end of the readout tick.
      const sampleStep=clocked?step:index;
      if(clocked&&record)Object.assign(trace[step],{joints,phase,wrench,forceN,...contact});
      if(forceN>peakN){peakN=forceN;peakStep=sampleStep;}
      impulseNs+=forceN*stepSeconds;
      if(trigger===null&&forceN>5){trigger=index;start=position;}
      if(trigger!==null&&sampleStep>=trigger&&sampleStep-trigger<=dwellSteps&&(sampleStep-trigger)%stride===0){
        window.push(clocked?wrench.concat(joints):wrench);
        if(sampleStep===trigger+dwellSteps&&mode!=="direct"){
          if(observeOnly)break;
          // This is the entire learned-policy interface. No simulator state or
          // hidden fixture offset is available through the observation.
          shift=correct({samples:window.map(w=>w.slice()),clearanceMm});
          if(!Array.isArray(shift)||shift.length!==2||!shift.every(v=>Number.isFinite(v)&&Math.abs(v)<=5))
            throw new Error("Invalid two-axis correction");
          path=reference.planSocket(shift[0]/1000,0,shift[1]/1000).positions;
        }
      }
      if(!observeOnly&&(record||index>=1900)){
        mj.mj_fwdPosition(model,data);
        last=measure(origin,clearanceMm);
        if(index>=1900){
          onHoldSample?.(index,last);
          if(last.seated)stable??=index;
          else stable=null;
        }
        if(record)capture(index,phase,wrench,forceN,contact);
      }
    }
    if(!observeOnly&&Math.abs(data.time-endStep*stepSeconds)>1e-8)throw new Error("Unexpected simulation duration");
    const triggerTime=trigger===null?null:trigger*stepSeconds;
    if(observeOnly)return {window,triggerTime};
    if(clocked&&record){
      // A final display-only reading at 4 s, outside the left Riemann sum.
      mj.mj_forward(model,data);
      const wrench=tare.map((v,i)=>(data.sensordata[i]-v)*(i<3?1:1000));
      Object.assign(trace[endStep],{joints:jointState(),wrench,forceN:magnitude(wrench),...contacts()});
    }
    const {depth,margin,tip,seated}=last;
    const held=stable===1900;
    const outcome=held?"Held":seated?"Late":depth<24?"Shallow":"Interference";
    const summary={triggerTime,shiftX:shift?.[0]??null,shiftY:shift?.[1]??null,depthMm:depth,
      tipX:tip[0],tipY:tip[1],marginMm:margin,seated,held,outcome,peakN,peakTime:peakStep*stepSeconds,impulseNs};
    return {trace,poses,summary,window,focus:origin,tare,inputs};
  }
  return {run,model,mujoco:mj,dispose(){normalForce.delete();data.delete();reference.dispose();}};
}
