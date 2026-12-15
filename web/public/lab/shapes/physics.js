// One independent, clocked MuJoCo run per fixture. Siblings fork at 2.300 s
// from the entire integration state, including the solver warm start.
import {createReach} from "../../robots/reach/physics.js";
import {aperture,dot,measure,outcome} from "./geometry.js";

export const blocks={primary:[250,"probe"],medium:[500,"probe"],coarse:[2000,"probe"],axial:[250,"straight"]};
const clamp=x=>Math.max(0,Math.min(x,1));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const interp=(path,n,j)=>{
  const k=Math.floor(n);
  return path[k][j]+(path[Math.min(80,k+1)][j]-path[k][j])*(n-k);
};

function commands(paths,isProbe){
  const start=80*(940-125)/1250;
  return Array.from({length:1150},(_,i)=>{
    let position=80*clamp((i-125)/1250);
    let a=paths[0],b=a,t=0;
    if(i>=1060)position=start+.35+(42-start-.35)*smooth((i-1060)/90);
    else if(i>=940){
      position=start+.35*smooth((i-940)/30);
      if(isProbe){
        const k=Math.floor((i-940)/24);
        a=paths[k];b=paths[k+1];t=smooth(((i-940)%24)/24);
      }
    }
    return a[0].map((_,j)=>{
      const p=interp(a,position,j);
      return p+t*(interp(b,position,j)-p);
    });
  });
}

export async function createRig(bytes){
  const arm=await createReach(bytes);
  const {mujoco:mj,model}=arm.freeView;
  if(model.nq!==7||model.nu!==7||model.nmocap!==4||model.nsensordata!==6||model.opt.timestep!==.002)
    throw new Error("Instrumented FR3 required");
  const d=new mj.MjData(model),force=new mj.DoubleBuffer(6),quat=new mj.DoubleBuffer(4);
  const state=mj.mjtState.mjSTATE_INTEGRATION.value;
  const stateWidth=mj.mj_stateSize(model,state),buffer=new mj.DoubleBuffer(stateWidth);
  let checkpoints,scratch,epoch;
  const goal=arm.planSocket(0),axes=[goal.side,goal.across,goal.axis];
  const base=goal.positions,paths=[base,
    arm.planSocket(.0012).positions,arm.planSocket(0,0,.0012).positions,
    arm.planSocket(-.0012).positions,arm.planSocket(0,0,-.0012).positions,base];
  const prelude={straight:commands(paths,false),probe:commands(paths,true)};
  const geom=name=>mj.mj_name2id(model,mj.mjtObj.mjOBJ_GEOM.value,name);
  const plug=geom("plug"),walls=new Map();
  for(const pair of [0,1])for(const sign of [-1,1]){
    const name="wall-"+pair+"-"+sign;
    const id=geom("socket-"+name);
    const mocap=model.body_mocapid[mj.mj_name2id(model,mj.mjtObj.mjOBJ_BODY.value,name)];
    if(!(mocap>=0)||id<0||model.geom_solref[2*id]!==.02)throw new Error("Wrong wall");
    walls.set(id,{pair,sign,mocap});
  }
  const components=12*model.ngeom;
  let shape,origin,tare,bias,substeps,packet,trace,poses,stats,saved,record,fixture,fine;
  const localPoint=p=>{
    const rel=origin.map((v,k)=>(p[k]-v)*1000);
    return axes.map(a=>dot(a,rel));
  };
  const localAxis=(g,col)=>{
    const i=g*9+col,mat=d.geom_xmat;
    return axes.map(a=>a[0]*mat[i]+a[1]*mat[i+3]+a[2]*mat[i+6]);
  };
  function configure({block,family,xMm,clearanceMm}){
    if(!Object.hasOwn(blocks,block)||!Number.isFinite(xMm)||Math.abs(xMm)>3.8)
      throw new Error("Unsupported fixture");
    shape=aperture(family,clearanceMm);
    const [us]=blocks[block];substeps=2000/us;
    model.opt.timestep=us/1e6;
    mj.mj_resetData(model,d);
    origin=goal.origin.map((v,j)=>v-xMm*axes[0][j]/1000);
    for(const {pair,sign,mocap} of walls.values()){
      const [u,v]=shape.normals[pair];
      const [c,s]=pair===0?[u,v]:[v,-u];
      const rotation=[];
      for(let j=0;j<3;j++){
        const a=axes[0][j],b=axes[1][j];
        rotation.push(c*a+s*b,-s*a+c*b,axes[2][j]);
        d.mocap_pos[3*mocap+j]=origin[j]+sign*(shape.half[pair]-7)*(u*a+v*b)/1000;
      }
      mj.mju_mat2Quat(quat,rotation);
      d.mocap_quat.set(quat.GetView(),mocap*4);
    }
    d.qpos.set(base[0]);d.ctrl.set(base[0]);
    mj.mj_forward(model,d);
    d.qfrc_applied.set(d.qfrc_bias);
    mj.mj_forward(model,d);
    if(d.ncon!==0)throw new Error("Initial overlap");
    for(const [id,{pair,sign}] of walls){
      const x=localPoint(d.geom_xpos.subarray(3*id,3*id+3)),n=localAxis(id,pair);
      if(Math.abs(dot(x,n)*sign-3-shape.half[pair])>1e-8||Math.abs(x[2]-15)>1e-8||
        shape.normals[pair].some((v,i)=>Math.abs(v-n[i])>1e-10))throw new Error("Wall placement");
    }
    tare=Array.from(d.sensordata);bias=d.qfrc_bias.slice();
  }
  function contact(withPosition=record,source=d){
    let active=false,load=0,best=-1,point=null,wall=null;
    if(source.ncon){
      const list=source.contact;
      try{
        for(let i=0;i<list.size();i++){
          const item=list.get(i);
          try{
            const [a,b]=item.geom,id=a===plug?b:b===plug?a:-1;
            if(!walls.has(id)||item.efc_address<0)continue;
            active=true;mj.mj_contactForce(model,source,i,force);
            const n=Math.max(0,force.GetView()[0]);
            load+=n;
            if(withPosition&&n>best){
              const {pair,sign}=walls.get(id);
              best=n;point=localPoint(item.pos);wall=[pair,sign];
            }
          }finally{item.delete();}
        }
      }finally{list.delete();}
    }
    return {active,load,point,wall};
  }
  function capture(i){
    const offset=i*components;
    poses.set(d.geom_xpos,offset);
    poses.set(d.geom_xmat,offset+3*model.ngeom);
    const center=localPoint(d.geom_xpos.subarray(plug*3,plug*3+3));
    const basis=[];
    for(let j=0;j<3;j++)for(const [k,v] of localAxis(plug,j).entries())basis[k*3+j]=v;
    return measure(center,basis,shape);
  }
  function measureFast(source=d){
    const p=3*plug,r=9*plug,x=source.geom_xpos,m=source.geom_xmat;
    const a=1000*(x[p]-origin[0]),b=1000*(x[p+1]-origin[1]),c=1000*(x[p+2]-origin[2]);
    const center=[],basis=[];
    for(const axis of axes){
      center.push(a*axis[0]+b*axis[1]+c*axis[2]);
      for(let j=0;j<3;j++)basis.push(m[r+j]*axis[0]+m[r+j+3]*axis[1]+m[r+j+6]*axis[2]);
    }
    return measure(center,basis,shape);
  }
  function sample(i,command){
    const ms=i*2,reading=i>=940&&i<=1060&&(i-940)%5===0;
    let q,vel;
    if(i<2000){
      d.ctrl.set(command);d.qfrc_applied.set(bias);
      // Keep exactly one integration state per control tick, after holding
      // commands and bias. Intermediate poses can be reconstructed on demand.
      if(checkpoints){
        mj.mj_getState(model,d,buffer,state);
        checkpoints.set(buffer.GetView(),i*stateWidth);
      }
      if(record||reading){q=Array.from(d.qpos);vel=Array.from(d.qvel);}
      mj.mj_step(model,d);bias.set(d.qfrc_bias);
    }else mj.mj_fwdPosition(model,d);
    // Position and solver values belong to the start of the 2 ms tick. The
    // final 4.000 s pose has no subsequent interval and no force sample.
    const pose=record?capture(i):i>=1150?measureFast():null;
    if(i>=1150){
      if(!pose.seated)stats.lastMiss=i;
      if(i>=1900){
        if(pose.seated)stats.seatedSamples++;
        stats.holdGapMm=pose.gap==null?NaN:Math.min(stats.holdGapMm,pose.gap);
      }
    }
    if(i===2000){
      if(record)trace.push({ms,...pose,q:Array.from(d.qpos),vel:Array.from(d.qvel),wrench:null,
        command:null,wrist:null,load:null,active:null,point:null,wall:null});
      return pose;
    }
    const wrench=tare.map((v,j)=>(d.sensordata[j]-v)*(j<3?1:1000));
    const wrist=Math.hypot(...wrench.slice(0,3));
    const info=contact();
    if(info.active)stats.firstContactMs??=ms;
    if(info.load>stats.peakContactN){stats.peakContactN=info.load;stats.peakContactMs=ms;}
    if(i>=1150)stats.peakRetryN=Math.max(stats.peakRetryN,info.load);
    stats.peakWristN=Math.max(stats.peakWristN,wrist);
    stats.contactImpulseNs+=info.load*.002;
    if(reading)packet.set([...wrench,...q.map((v,j)=>1000*(command[j]-v)),...vel],(i-940)*4);
    if(record)trace.push({ms,...pose,q,vel,wrench,wrist,command:Array.from(command),...info});
    if(fine){
      fine.wall[i*substeps]=info.load;fine.wrist[i*substeps]=wrist;
    }
    // Post-hoc observation only. The control signal, bias and learned input
    // are still sampled at their original times.
    for(let j=1;j<substeps;j++){
      mj.mj_step(model,d);
      if(fine){
        fine.wall[i*substeps+j]=d.ncon?contact(false).load:0;
        const v=d.sensordata;
        fine.wrist[i*substeps+j]=Math.hypot(v[0]-tare[0],v[1]-tare[1],v[2]-tare[2]);
      }
    }
  }
  function prepare(setting,{save=false,dense=save,inspectable=false}={}){
    epoch=Symbol("prepared fixture");
    checkpoints=inspectable?new Float64Array(stateWidth*2000):null;
    saved=null;fixture={...setting};record=save;configure(fixture);
    packet=new Float32Array(500);trace=[];
    fine=dense?{wall:new Float64Array(substeps*2000),wrist:new Float64Array(substeps*2000),us:2000/substeps}:null;
    poses=record?new Float32Array(2001*components):null;
    stats={firstContactMs:null,peakContactN:0,peakContactMs:null,peakRetryN:0,peakWristN:0,
      contactImpulseNs:0,seatedSamples:0,holdGapMm:Infinity,lastMiss:1149};
    const path=prelude[blocks[fixture.block][1]];
    for(let i=0;i<1150;i++)sample(i,path[i]);
    if(Math.abs(d.time-2.3)>1e-8||!packet.every(Number.isFinite))throw new Error("Observation clock");
    mj.mj_getState(model,d,buffer,state);
    saved={state:buffer.GetView().slice(),bias:bias.slice(),stats:{...stats},trace:trace.slice(),poses,fine};
    return packet.slice();
  }
  function finish(shift){
    if(!saved||shift.length!==2||!shift.every(v=>Number.isFinite(v)&&Math.abs(v)<=5))
      throw new Error("Invalid correction");
    const [sx,sy]=shift;
    const path=arm.planSocket(sx/1000,0,sy/1000).positions;
    mj.mj_setState(model,d,saved.state,state);
    stats={...saved.stats};bias=saved.bias.slice();trace=saved.trace.slice();
    if(record)poses=saved.poses.slice();
    if(saved.fine)fine={wall:saved.fine.wall.slice(),wrist:saved.fine.wrist.slice(),us:saved.fine.us};
    for(let i=1150;i<2000;i++){
      const cmd=base[42].map((v,j)=>i<1230?v+(path[42][j]-v)*smooth((i-1150)/80):
        interp(path,42+38*clamp((i-1230)/450),j));
      sample(i,cmd);
    }
    const last=sample(2000);
    if(Math.abs(d.time-4)>1e-8||!Number.isFinite(last.depth))throw new Error("Integration failed");
    const {lastMiss,...scores}=stats;
    if(!Number.isFinite(scores.holdGapMm))scores.holdGapMm=null;
    const summary={...scores,shiftXmm:sx,shiftYmm:sy,errorMm:Math.hypot(fixture.xMm+sx,sy),
      depthMm:last.depth,gapMm:last.gap,heldMs:Math.max(0,(1999-lastMiss)*2),
      outcome:outcome(last,stats.seatedSamples)};
    if((summary.heldMs>=200)!==(summary.outcome==="held"))throw new Error("Invalid hold count");
    const result=record?{summary,trace,poses,focus:origin,tare,axes,fine}:{summary,fine};
    if(checkpoints)result.checkpoint={epoch,states:checkpoints.slice()};
    return result;
  }
  function inspect(checkpoint,us){
    if(!checkpoints||!checkpoint||checkpoint.epoch!==epoch||!Number.isInteger(us)||us<0||
      us>=4000000||us%(2000/substeps)!==0)throw Error("Invalid physics instant");
    const tick=Math.floor(us/2000),start=tick*stateWidth;
    scratch??=new mj.MjData(model);
    mj.mj_setState(model,scratch,checkpoint.states.subarray(start,start+stateWidth),state);
    // The same integrator, warm start and held inputs as the scored run.
    // Work on a separate MjData. Never interpolate a force or contact.
    const extra=(us%2000)/(2000/substeps);
    for(let j=0;j<extra;j++)mj.mj_step(model,scratch);
    if(Math.abs(scratch.time-us/1e6)>1e-8)throw Error("Checkpoint time mismatch");
    const q=Array.from(scratch.qpos),vel=Array.from(scratch.qvel),command=Array.from(scratch.ctrl);
    mj.mj_step(model,scratch);
    const pose=measureFast(scratch),info=contact(true,scratch);
    const wrench=tare.map((v,j)=>(scratch.sensordata[j]-v)*(j<3?1:1000));
    const joints=new Float32Array(components);
    joints.set(scratch.geom_xpos);joints.set(scratch.geom_xmat,3*model.ngeom);
    return {sample:{us,ms:us/1000,...pose,...info,q,vel,command,wrench,wrist:Math.hypot(...wrench.slice(0,3))},
      poses:joints};
  }
  return {prepare,finish,inspect,model,mujoco:mj,dispose(){
    scratch?.delete();buffer.delete();force.delete();quat.delete();d.delete();arm.dispose();
  }};
}
