// Independent replay of the native G1 ankle drop. This is a small,
// unconstrained load over a sole, not a complete walking controller.
let runtime;
async function load(){
  const {default:start}=await import(typeof WorkerGlobalScope==="undefined"?
    "@mujoco/mujoco":"../../vendor/mujoco.js");
  return start();
}
const radians=Math.PI/180;
const clip=(x,n)=>Math.max(-n,Math.min(n,x));

export function support(points){
  let largest=0;
  for(let i=0;i<points.length;i++){
    const a=points[i];
    for(let j=i+1;j<points.length;j++){
      const b=points[j];
      for(let k=j+1;k<points.length;k++){
        const c=points[k];
        const twice=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        largest=Math.max(largest,.5*Math.abs(twice));
      }
    }
  }
  return largest;
}
export function label({firstS,heightM,roll,pitch,tilt,limit,triangleM2,slideM}){
  const flags=Number(firstS<0||heightM<-.25)|
    Number(Math.abs(roll)>15*radians)<<1|Number(Math.abs(pitch)>25*radians)<<2|
    Number(tilt>10*radians)<<3|Number(limit)<<4|Number(triangleM2<1e-6)<<5|Number(slideM>.04)<<6;
  return {code:flags&1?3:flags&62?2:flags&64?1:0,flags};
}
export async function foot(bytes){
  const mj=await(runtime??=load());
  let model;
  const vfs=new mj.MjVFS();
  try{
    vfs.addBuffer("rig.mjb",bytes);
    model=mj.MjModel.mj_loadModel("rig.mjb",vfs);
  }finally{vfs.delete();}
  const m=model,d=new mj.MjData(m),normal=new mj.DoubleBuffer(6);
  const sole=m.ngeom-1,order=m.nu;
  if(m.nq!==7+order||m.nv!==6+order||![0,2].includes(order)||m.nbody!==4||
      mj.mj_name2id(m,mj.mjtObj.mjOBJ_GEOM.value,"sole")!==sole)
    throw new Error("Unexpected G1 foot");
  function contacts(){
    const points=[];
    if(!d.ncon)return points;
    const list=d.contact;
    try{
      for(let i=0;i<list.size();i++){
        const c=list.get(i);
        try{points.push(Array.from(c.pos));}finally{c.delete();}
      }
    }finally{list.delete();}
    return points;
  }
  function run(initial,draw,us,upright,record=true,feedbackUs=us,measurePeak=record,observe=false){
    if(initial.length!==10||draw.length!==4||!initial.every(Number.isFinite)||!draw.every(Number.isFinite)||
      ![2000,1000,500,250].includes(us)||![us,2000].includes(feedbackUs)||typeof upright!=="boolean")
      throw new Error("Invalid foot-drop parameters");
    const stride=feedbackUs/us;
    const [mass,friction,ratio,direction]=draw;
    if(mass<=0||mass>53||friction<.3||friction>1||ratio<0||ratio>.3)throw new Error("Invalid draw");
    const dt=us*1e-6,last=600000/us;
    m.opt.timestep=dt;
    m.body_mass[1]=mass;
    m.body_inertia.fill(.4*mass*.095*.095,3,6);
    m.geom_friction[sole*3]=friction;
    mj.mj_setConst(m,d);mj.mj_resetData(m,d);
    const pos=d.qpos,vel=d.qvel,external=d.xfrc_applied,ctrl=d.ctrl;
    pos.set(initial.slice(0,7));vel.set(initial.slice(7,10));
    const push=mass*9.81*ratio,fx=push*Math.cos(direction),fy=push*Math.sin(direction);
    let firstS=-1,x0=0,y0=0,slideM=0,endSlideM=0,peakN=0,peakS=0,limit=false;
    let heightM=0,roll=0,pitch=0,tilt=0,triangleM2=0;
    const trace=[],windows=observe?new Uint8Array(21):null,sample=2000/us;
    const B=d.xmat.subarray(9,18),R=d.geom_xmat.subarray(9*sole,9*sole+9);
    const point=d.geom_xpos.subarray(3*sole,3*sole+3);
    const range=m.jnt_range;
    for(let i=0;i<=last;i++){
      mj.mj_step1(m,d);
      const t=i*dt,x=point[0]-.006*R[2],y=point[1]-.006*R[5];
      heightM=point[2]-.006*R[8];
      if(firstS<0&&d.ncon>0){firstS=t;x0=x;y0=y;}
      if(firstS>=0){endSlideM=Math.hypot(x-x0,y-y0);slideM=Math.max(slideM,endSlideM);}
      external[6]=firstS<0?0:fx;
      external[7]=firstS<0?0:fy;
      tilt=Math.acos(clip(B[8],1));
      const update=i%stride===0;
      if(upright&&update){
        const wx=B[0]*vel[3]+B[1]*vel[4]+B[2]*vel[5];
        const wy=B[3]*vel[3]+B[4]*vel[4]+B[5]*vel[5];
        const sin=Math.hypot(B[2],B[5]),gain=sin>1e-10?400*tilt/sin:400;
        const mx=gain*B[5]-32*wx,my=-gain*B[2]-32*wy;
        const scale=200/Math.max(200,Math.hypot(mx,my));
        external[9]=mx*scale;external[10]=my*scale;
      }
      for(let j=0;j<order;j++){
        const q=pos[7+j];
        if(update)ctrl[j]=clip(-40*q-2*vel[6+j],50);
        if(q<=range[2+2*j]||q>=range[3+2*j])limit=true;
      }
      const sampleNow=observe&&last-i<=20*sample&&(last-i)%sample===0;
      if(record||i===last||sampleNow){
        pitch=Math.asin(clip(-R[6],1));roll=Math.atan2(R[7],R[8]);
      }
      const points=record||sampleNow?contacts():null;
      if(sampleNow){
        windows[20-(last-i)/sample]=label({firstS,heightM,roll,pitch,tilt,limit,triangleM2:support(points),slideM}).flags;
      }
      let frame;
      if(record){
        frame={time:t,center:[x,y,heightM],load:Array.from(d.xipos.subarray(3,6)),
          body:Array.from(d.xpos.subarray(3,12)),quat:Array.from(d.xquat.subarray(4,16)),
          roll,pitch,tilt,anklePitch:pos[7]??0,ankleRoll:pos[8]??0,limit,
          command:[ctrl[0]??0,ctrl[1]??0],force:[external[6],external[7]],
          torque:[external[9],external[10]],points,area:support(points),
          endSlideM,slideM,normalN:0};
        trace.push(frame);
      }
      if(i<last)mj.mj_step2(m,d);else mj.mj_forward(m,d);
      if(record||measurePeak){
        let total=0;
        for(let j=0;j<d.ncon;j++){
          mj.mj_contactForce(m,d,j,normal);total+=normal.GetView()[0];
        }
        if(frame)frame.normalN=total;
        if(total>peakN){peakN=total;peakS=t;}
      }
    }
    if(Math.abs(d.time-.6)>1e-8)throw new Error("Divergent foot simulation");
    triangleM2=support(contacts());
    const summary={firstS,slideM,endSlideM,heightM,roll,pitch,tilt,
      anklePitch:pos[7]??0,ankleRoll:pos[8]??0,triangleM2,peakN:measurePeak||record?peakN:null,peakS:measurePeak||record?peakS:null};
    const result=label({...summary,limit});
    if(windows&&windows[20]!==result.flags)throw new Error("Invalid prefix observation");
    return {summary:{...result,...summary},trace,...(windows?{windows}:{})};
  }
  return {run,dispose(){normal.delete();d.delete();model.delete();}};
}
