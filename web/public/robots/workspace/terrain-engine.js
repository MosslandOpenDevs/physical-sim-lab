import {createWalker} from "../g1/physics.js";
import {profile,ground,fields} from "./courses.js";
export const digest="a07426c47ca3c53bd0afc6799b4cd1f8aed9d3e86365c91da5870fa948ae16da";
export async function engine(bytes,weights){
  let course,series,poses,contact,entry,fall,impact,hit,report;
  const w=await createWalker(bytes,weights,{afterStep});
  const {model:m,data:d,mujoco:mj}=w;
  const n=m.nbody,buf=new mj.DoubleBuffer(6);
  if(n!==14||m.ngeom!==36||m.body_bvhnum[0]!==7)throw Error("Unexpected course model");
  // Conservatively enclose every course variant in the static world's BVH.
  for(let i=0;i<7;i++)for(const axis of [0,2])m.bvh_aabb[6*i+3+axis]+=1;
  function afterStep(step){
    if(report&&step%160===0)report(step/4000);
    const i=step-1,s=series;
    poses.set(d.xpos,i*7*n);
    poses.set(d.xquat,i*7*n+3*n);
    const [x,y,z]=d.xpos.subarray(3,6);
    s.pelvisX[i]=x;s.pelvisY[i]=y;s.pelvisZ[i]=z;
    s.clearance[i]=z-ground(course,x,y);
    s.tiltDeg[i]=Math.acos(Math.max(-1,1-2*(d.xquat[5]**2+d.xquat[6]**2)))*180/Math.PI;
    s.comZ[i]=d.subtree_com[5];
    for(let j=6;j<m.nv;j++)s.torque[i]=Math.max(s.torque[i],Math.abs(d.qfrc_actuator[j]));
    const list=d.contact;
    try{
      for(let j=0;j<list.size();j++){
        const c=list.get(j);
        try{
          const [a,b]=c.geom;
          if(a>=4&&b>=4)continue;
          const id=a<4?a:b,foot=m.geom_bodyid[a<4?b:a];
          mj.mj_contactForce(m,d,j,buf);
          const f=buf.GetView(),r=c.frame;
          if(f[0]<=0)continue;
          if(foot!==7&&foot!==13){
            if(impact===null){
              impact=i*2;
              hit={body:mj.mj_id2name(m,mj.mjtObj.mjOBJ_BODY.value,foot),
                point:Array.from(c.pos,value=>+value.toFixed(4))};
            }
            continue;
          }
          if(id===2)entry??=i*2;
          const side=foot===7?0:1,k=side?"rightN":"leftN";
          const load=(a<4?1:-1)*(r[2]*f[0]+r[5]*f[1]+r[8]*f[2]);
          if(load<=0)continue;
          const off=6*i+3*side;
          for(let axis=0;axis<3;axis++)contact[off+axis]+=load*c.pos[axis];
          s[k][i]+=load;
        }finally{c.delete();}
      }
    }finally{list.delete();}
    for(const side of [0,1]){
      const load=s[side?"rightN":"leftN"][i],off=6*i+3*side;
      if(load>0)for(let k=0;k<3;k++)contact[off+k]/=load;
      if(load>20&&i){
        const at=i*7*n+3*(side?13:7);
        s.loadedSpeed[i]=Math.max(s.loadedSpeed[i],Math.hypot(poses[at]-poses[at-7*n],poses[at+1]-poses[at+1-7*n])/.002);
      }
    }
    if(s.clearance[i]<.5&&s.tiltDeg[i]>=45)fall??=i*2;
  }
  function run(c,onProgress){
    report=onProgress;
    course=c;entry=fall=impact=hit=null;
    for(const [i,p] of profile(c).entries()){
      const id=i+1;
      m.geom_pos.set([p.x,0,p.z],3*id);
      m.geom_quat.set([Math.cos(p.pitch/2),0,Math.sin(p.pitch/2),0],4*id);
      m.geom_sameframe[id]=0;
      m.geom_size[3*id]=m.geom_aabb[6*id+3]=p.length/2;
      m.geom_rbound[id]=Math.hypot(p.length/2,2.5,.04);
      m.geom_friction[id*3]=p.mu;
    }
    w.reset(1);
    if(Math.abs(d.geom_xpos[8]-m.geom_pos[8])>1e-8||Math.abs(d.geom_xmat[20]-Math.sin(profile(c)[1].pitch))>1e-8)
      throw Error("Static geometry did not update");
    series=Object.fromEntries(fields.map(k=>[k,new Float64Array(4000)]));
    poses=new Float32Array(4000*7*n);contact=new Float64Array(4000*6);
    w.advanceTo(8);
    if(w.metrics().unstable)throw Error("Unstable integration");
    const end=(fall??7998)/2;
    const start=(entry??0)/2;
    const peak=Math.max(...series.loadedSpeed.slice(start,end+1));
    const peakMs=2*series.loadedSpeed.indexOf(peak,start);
    const result=fall!==null?"fell":series.pelvisX.at(-1)>3.2?"passed":"short";
    return {course:c,series,poses,contact,summary:{id:c.id,entry,fall,impact,hit,peakMs,result,peak:+peak.toFixed(3),x:+series.pelvisX[end].toFixed(3)}};
  }
  return {run,mujoco:mj,model:m,dispose(){buf.delete();w.dispose();}};
}
