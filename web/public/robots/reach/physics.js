// Module workers do not inherit the page's import map.
async function loadMujoco(){
  const {default:load}=await import(typeof WorkerGlobalScope==="undefined"
    ?"@mujoco/mujoco":"../../vendor/mujoco.js");
  return load();
}
import {protocol as insertion, references, validateEntry} from "../insertion/challenge.js";

const nominal=[0,0.38,insertion.startJoint3,-1.65,0.22,1.7,-0.68];
const active=[0,1,3,4,5,6];
let runtime;

// Partial pivoting on the six-dimensional damped least-squares system.
function solveLinear(matrix, rhs) {
  const rows=matrix.map((row,i)=>[...row,rhs[i]]);
  for (let col=0;col<6;col++) {
    let pivot=col;
    for (let i=col+1;i<6;i++) if (Math.abs(rows[i][col])>Math.abs(rows[pivot][col])) pivot=i;
    [rows[col],rows[pivot]]=[rows[pivot],rows[col]];
    const divisor=rows[col][col];
    for (let j=col;j<=6;j++) rows[col][j]/=divisor;
    for (let i=0;i<6;i++) {
      if (i===col) continue;
      const scale=rows[i][col];
      for (let j=col;j<=6;j++) rows[i][j]-=scale*rows[col][j];
    }
  }
  return rows.map(row=>row[6]);
}

export async function createReach(bytes) {
  runtime ??= loadMujoco();
  const mujoco=await runtime;
  const vfs=new mujoco.MjVFS();
  let model;
  try {
    vfs.addBuffer("fr3.mjb",bytes);
    model=mujoco.MjModel.mj_loadModel("fr3.mjb",vfs);
  } finally {vfs.delete();}
  const data=new mujoco.MjData(model);
  const lockedData=new mujoco.MjData(model);
  const column=mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,"column");
  const robotGeoms=Array.from(model.geom_bodyid,(body,index)=>({body,index}))
    .filter(({body,index})=>body!==0&&index!==column).map(({index})=>index);

  function pose(state,q) {
    state.qpos.set(q);
    mujoco.mj_fwdPosition(model,state);
    return {position:state.site_xpos.slice(0,3),rotation:state.site_xmat.slice(0,9)};
  }
  function error(current,target) {
    const a=current.rotation,b=target.rotation;
    const residual=Array.from(target.position,(value,i)=>5*(value-current.position[i]));
    let x=0,y=0,z=0;
    for (let col=0;col<3;col++) {
      x+=a[col+3]*b[col+6]-a[col+6]*b[col+3];
      y+=a[col+6]*b[col]-a[col]*b[col+6];
      z+=a[col]*b[col+3]-a[col+3]*b[col];
    }
    return [...residual,0.5*x,0.5*y,0.5*z];
  }
  function match(seed,swivel,target) {
    const q=seed.slice();
    q[2]=swivel;
    for (let iteration=0;iteration<32;iteration++) {
      const residual=error(pose(data,q),target);
      if (Math.hypot(...residual)<0.0002) break;
      const derivatives=active.map(joint=>{
        const shifted=q.slice();
        shifted[joint]+=0.0001;
        return error(pose(data,shifted),target).map((value,i)=>(value-residual[i])/0.0001);
      });
      const dot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0);
      const normal=derivatives.map((a,i)=>derivatives.map((b,j)=>dot(a,b)+(i===j?0.00004:0)));
      const delta=solveLinear(normal,derivatives.map(row=>-dot(row,residual)));
      for (const [i,joint] of active.entries()) {
        const value=q[joint]+Math.max(-0.22,Math.min(0.22,delta[i]));
        q[joint]=Math.max(model.jnt_range[2*joint],Math.min(model.jnt_range[2*joint+1],value));
      }
    }
    return q;
  }
  function evaluate(state,q,target) {
    const current=pose(state,q);
    const positionError=Math.hypot(...target.position.map((v,i)=>v-current.position[i]));
    const trace=target.rotation.reduce((sum,v,i)=>sum+v*current.rotation[i],0);
    const angleError=Math.acos(Math.max(-1,Math.min(1,(trace-1)/2)))*180/Math.PI;
    const clearance=Math.min(...robotGeoms.map(i=>mujoco.mj_geomDistance(model,state,i,column,1,null)));
    return {q,positionError,angleError,clearance};
  }

  function compare(yaw,offset) {
    const seed=nominal.slice();
    seed[0]=yaw;
    for (const state of [data,lockedData]) state.mocap_pos[1]=offset;
    const target=pose(lockedData,seed);
    const locked=evaluate(lockedData,seed,target);
    let free=locked;
    if (locked.clearance<0.005) {
      search: for (let step=1;step<=12;step++) {
        for (const sign of [1,-1]) {
          const swivel=seed[2]+sign*step*0.12;
          const candidate=evaluate(data,match(seed,swivel,target),target);
          if (candidate.positionError>0.001||candidate.angleError>0.2) continue;
          if (candidate.clearance>free.clearance) free=candidate;
          if (free.clearance>=0.005) break search;
        }
      }
    }
    pose(data,free.q);
    return {locked,free,target:target.position};
  }
  function planInsertion(offset,entry=references[1]) {
    const tuned=validateEntry(entry);
    for (const state of [data,lockedData]) state.mocap_pos[1]=offset;
    const socket=pose(lockedData,nominal);
    const axis=[socket.rotation[2],socket.rotation[5],socket.rotation[8]];
    const targetAt=distance=>({
      position:socket.position.map((value,i)=>value-distance*axis[i]),
      rotation:socket.rotation,
    });
    const start=match(nominal,nominal[2],targetAt(insertion.approach));
    function route({joint3,prep:preparation}) {
      const prep=joint3===nominal[2]?0:preparation;
      const samples=[];
      let q=start;
      let outcome="Seated";
      for (let index=0;index<=insertion.samples;index++) {
        const t=index/insertion.samples;
        const progress=Math.max(0,(t-prep)/(1-prep));
        const blend=prep?Math.min(1,t/prep):0;
        const angle=nominal[2]+(joint3-nominal[2])*blend*blend*(3-2*blend);
        if (index) q=match(q,angle,targetAt(insertion.approach*(1-progress)));
        const result=evaluate(data,q,targetAt(insertion.approach*(1-progress)));
        samples.push({...result,depth:insertion.approach*progress});
        if (result.clearance<=0) outcome=index?"Column contact":"Start overlaps";
        else if (result.positionError>0.001||result.angleError>0.2) outcome="Pose limit";
        if (outcome!=="Seated") break;
      }
      return {samples,outcome,minClearance:Math.min(...samples.map(sample=>sample.clearance))};
    }
    const direct=route(references[0]);
    const detour=route(tuned);
    return {direct,detour,socket:socket.position,axis};
  }
  function planSocket(lateral,tiltDeg=0,offsetY=0) {
    const goal=pose(lockedData,nominal);
    const axis=[goal.rotation[2],goal.rotation[5],goal.rotation[8]];
    const side=[goal.rotation[0],goal.rotation[3],goal.rotation[6]];
    const across=[goal.rotation[1],goal.rotation[4],goal.rotation[7]];
    // Rotate the commanded wrist about its nominal local Y axis. Keep the
    // socket frame and wrist translation fixed so tilt also moves the tip.
    const rotation=goal.rotation.slice();
    if(tiltDeg){
      const angle=tiltDeg*Math.PI/180;
      for(let i=0;i<3;i++){
        rotation[3*i]=side[i]*Math.cos(angle)-axis[i]*Math.sin(angle);
        rotation[3*i+2]=side[i]*Math.sin(angle)+axis[i]*Math.cos(angle);
      }
    }
    let q=nominal;
    const positions=Array.from({length:81},(_,index)=>{
      const progress=index/80, ramp=progress*progress*(3-2*progress);
      const position=goal.position.map((value,i)=>value-axis[i]*.075*(1-ramp)+side[i]*lateral);
      if(offsetY)for(let i=0;i<3;i++)position[i]+=across[i]*offsetY;
      q=match(q,nominal[2],{position,rotation});
      return q;
    });
    return {positions,origin:Array.from(goal.position,(value,i)=>value+.020*axis[i]),axis,side,across};
  }
  function displayInsertion(direct,detour) {
    pose(lockedData,direct.q);
    pose(data,detour.q);
  }
  const view=state=>({mujoco,model,data:state,spec:{robot:"fr3"}});
  return {compare,planSocket,planInsertion,displayInsertion,lockedView:view(lockedData),freeView:view(data),
    dispose(){lockedData.delete();data.delete();model.delete();}};
}
