import loadMujoco from "@mujoco/mujoco";

export const duration=10;
const dt=0.002;
const xml=`<mujoco model="cart transport">
<option timestep="0.002" integrator="implicitfast"/>
<default><geom friction="0.65 0.005 0.0001"/></default>
<worldbody>
  <geom name="floor" type="plane" size="0 0 0.05" contype="4" conaffinity="2"/>
  <geom name="door-left" type="box" pos="2.45 0.89 0.95" size="0.10 0.48 0.95" contype="8" conaffinity="1"/>
  <geom name="door-right" type="box" pos="2.45 -0.89 0.95" size="0.10 0.48 0.95" contype="8" conaffinity="1"/>
  <geom name="threshold" type="box" pos="2.45 0 0.012" size="0.13 0.41 0.012" contype="0" conaffinity="0"/>
  <geom name="bay" type="box" pos="3.74 1.2 -0.006" size="0.54 0.52 0.007" contype="0" conaffinity="0"/>
  <body name="cart" pos="0 0.28 0.20">
    <joint type="slide" axis="1 0 0" damping="3"/>
    <joint type="slide" axis="0 1 0" damping="3"/>
    <joint type="hinge" axis="0 0 1" damping="2"/>
    <geom name="cart-deck" type="box" size="0.38 0.30 0.045" mass="20" contype="1" conaffinity="10" friction="0.30 0.005 0.0001" priority="1"/>
    <geom name="cart-handle" type="capsule" fromto="-0.34 -0.25 0.32 -0.34 0.25 0.32" size="0.022" contype="0" conaffinity="0"/>
    <geom name="cart-support" type="capsule" fromto="-0.34 0 0 -0.34 0 0.32" size="0.022" contype="0" conaffinity="0"/>
    ${[-1,1].flatMap(x=>[-1,1].map(y=>`<geom name="wheel-${x}-${y}" type="cylinder" pos="${x*0.26} ${y*0.26} -0.11" euler="90 0 0" size="0.082 0.04" contype="0" conaffinity="0"/>`)).join("")}
  </body>
  <body name="cargo" pos="0 0.28 0.346"><freejoint/>
    <geom name="cargo" type="box" size="0.19 0.16 0.10" mass="4" contype="2" conaffinity="5"/>
  </body>
  <body name="operator" mocap="true" pos="-0.62 0.28 0">
    <geom name="operator-body" type="capsule" fromto="0 0 0.70 0.04 0 1.18" size="0.115" contype="0" conaffinity="0"/>
    <geom name="operator-head" type="sphere" pos="0.043 0 1.36" size="0.10" contype="0" conaffinity="0"/>
    <geom name="operator-arm-left" type="capsule" fromto="0.045 0.14 1.12 0.30 0.20 0.53" size="0.044" contype="0" conaffinity="0"/>
    <geom name="operator-arm-right" type="capsule" fromto="0.045 -0.14 1.12 0.30 -0.20 0.53" size="0.044" contype="0" conaffinity="0"/>
  </body>
  ${[-1,1].map((sign,index)=>`<body name="leg-${index}" mocap="true" pos="-0.62 ${0.28+sign*0.075} 0"><geom name="operator-leg-${index}" type="capsule" fromto="0 0 0.09 0 0 0.68" size="0.059" contype="0" conaffinity="0"/></body>`).join("")}
</worldbody></mujoco>`;
const clamp=(value,limit)=>Math.max(-limit,Math.min(limit,value));
let runtime;

export async function createCart(adaptive) {
  runtime ??=loadMujoco();
  const mujoco=await runtime, vfs=new mujoco.MjVFS();
  let model;
  try {
    vfs.addBuffer("cart.xml",new TextEncoder().encode(xml));
    model=mujoco.MjModel.mj_loadXML("cart.xml",vfs);
  } finally {vfs.delete();}
  const data=new mujoco.MjData(model), force=new mujoco.DoubleBuffer(6);
  const id=name=>mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,name);
  const doors=new Set([id("door-left"),id("door-right")]);
  let steps,peak,dropped,finished,doorLoad,corner;
  function reset() {
    mujoco.mj_resetData(model,data);
    steps=peak=doorLoad=0;
    corner=false;
    dropped=finished=null;
    display();
  }
  function display() {
    const [x,y,yaw]=data.qpos, worldY=y+0.28;
    const stride=0.10*Math.min(1,Math.hypot(data.qvel[0],data.qvel[1])*2);
    const forward=[Math.cos(yaw),Math.sin(yaw)];
    const side=[-forward[1],forward[0]];
    data.mocap_pos.set([x-0.62*forward[0],worldY-0.62*forward[1],0]);
    for (let i=0;i<2;i++) {
      const swing=Math.sin((x+y)*16+i*Math.PI);
      const along=-0.65+stride*swing, across=i?0.075:-0.075;
      data.mocap_pos.set([x+along*forward[0]+across*side[0],worldY+along*forward[1]+across*side[1],0],(i+1)*3);
      const angle=stride*swing*0.9;
      const c=Math.cos(yaw/2),s=Math.sin(yaw/2);
      data.mocap_quat.set([c*Math.cos(angle),-s*Math.sin(angle),c*Math.sin(angle),s*Math.cos(angle)],(i+1)*4);
    }
    data.mocap_quat.set([Math.cos(yaw/2),0,0,Math.sin(yaw/2)],0);
    mujoco.mj_fwdPosition(model,data);
  }
  function monitor() {
    doorLoad=0;
    if (data.ncon) {
      const contacts=data.contact;
      try {
        for (let index=0;index<contacts.size();index++) {
          const contact=contacts.get(index);
          try {
            const [a,b]=contact.geom;
            if (doors.has(a)||doors.has(b)) {
              mujoco.mj_contactForce(model,data,index,force);
              doorLoad=Math.max(doorLoad,force.GetView()[0]);
            }
          } finally {contact.delete();}
        }
      } finally {contacts.delete();}
    }
    peak=Math.max(peak,doorLoad);
    if (dropped===null&&data.qpos[5]<0.20) dropped=steps*dt;
    if (finished===null&&data.qpos[0]>=3.42&&data.qpos[1]>=0.72&&Math.abs(data.qpos[2]-Math.PI/2)<0.16) finished=steps*dt;
  }
  function advanceTo(time) {
    const end=Math.floor(Math.min(time,duration)/dt+1e-8);
    while (steps<end) {
      const [x,y,yaw]=data.qpos,[vx,vy,w]=data.qvel;
      if (x>=3.25) corner=true;
      const goalY=corner?0.92:adaptive&&x>0.35?-0.28:0;
      const targetYaw=corner?Math.PI/2:0;
      const speed=corner?clamp((3.72-x)*2,0.52):adaptive&&doorLoad>70?0:
        adaptive&&x>1.35?0.44:0.86;
      const targetVy=clamp((goalY-y)*2,corner?0.50:0.28);
      const resistance=x>2.26&&x<2.64?Math.sign(vx)*Math.min(25,Math.abs(vx)*40):0;
      data.qfrc_applied[0]=clamp((speed-vx)*87,65)-resistance;
      data.qfrc_applied[1]=clamp((targetVy-vy)*90,50);
      data.qfrc_applied[2]=clamp((targetYaw-yaw)*72-w*10,20);
      mujoco.mj_step(model,data);
      steps++;
      monitor();
    }
    display();
  }
  reset();
  return {mujoco,model,data,spec:{robot:"cart"},reset,advanceTo,
    metrics:()=>({time:steps*dt,distance:data.qpos[0],peak,dropped,finished}),
    dispose(){force.delete();data.delete();model.delete();}};
}
