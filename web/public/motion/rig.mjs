import * as T from 'three';
import {RoundedBoxGeometry} from './data/library/RoundedBoxGeometry.js';
import {arms} from './kinetics.mjs';
const v=p=>new T.Vector3(...p);
const xyz=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const midpoint=(a,b)=>a.clone().lerp(b,.5);
const delta=(a,b)=>a.clone().sub(b);
const direction=(a,b)=>delta(a,b).normalize();
const up=xyz(0,1,0),forward=xyz(0,0,1);
const orient=axis=>new T.Quaternion().setFromUnitVectors(up,axis);
const identity=new T.Quaternion();
const heading=(across,vertical)=>{
 const n=across.clone().cross(vertical).normalize();
 if(n.lengthSq()<1e-4)return identity;
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across, n.clone().cross(across), n));
};
const graphite=0x303547,black=0x182237,white=0xf5f2e9,copper=0xfd6337,teal=0x057a80;
const skin=0xedb398,darkTrim=0x403139;
const ellipsoid=new T.SphereGeometry(.5,20,14);
const rounded=new RoundedBoxGeometry(1,1,1,3,.22);
const hard=new RoundedBoxGeometry(1,1,1,2,.12);
const spool=new T.CylinderGeometry(.5,.5,1,20);
const tube=new T.CylinderGeometry(.41,.5,1,16);
const led=new T.MeshBasicMaterial();
const coat=new T.MeshStandardMaterial({metalness:.13,roughness:.54});
const soft=new T.MeshStandardMaterial({metalness:.04,roughness:.73});
const types={orb:[ellipsoid,soft,480],box:[rounded,coat,190],bevel:[hard,coat,130],
 rim:[spool,coat,110],segment:[tube,soft,225],light:[rounded,led,60]};
export class Cast {
 constructor(world){
  this.group=new T.Group();world.add(this.group);
  this.pools={};this.tmp=new T.Matrix4();this.rgb=new T.Color();
  for(const [name,[geometry,material,count]] of Object.entries(types)){
   const mesh=new T.InstancedMesh(geometry,material,count);
   mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.count=0;this.pools[name]=mesh;this.group.add(mesh);
  }

 }
 shape(name,position,rotation,dimensions,colour){
  const m=this.pools[name];if(m.count>=m.instanceMatrix.count)return;
  const a=v(dimensions);if(a.x<=0||a.y<=0||a.z<=0)return;
  m.setMatrixAt(m.count,this.tmp.compose(position,rotation,a));
  m.setColorAt(m.count++,this.rgb.set(colour));
 }
 ball(point,size,colour){this.shape('orb',point,identity,[size,size,size],colour)}
 beam(a,b,width,colour,style='segment',depth=width){
  const d=delta(b,a);if(d.lengthSq()<1e-9)return;
  this.shape(style,midpoint(a,b),orient(d.clone().normalize()),[width,d.length(),depth],colour);
 }
 draw(group,robot,ceiling){
  Object.values(this.pools).forEach(m=>m.count=0);
  for(const a of group)this.person(a,robot,ceiling);
  for(const m of Object.values(this.pools)){
   m.instanceMatrix.needsUpdate=true;
   if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }

 }
 person(actor,robot,maxBend){
  const q=actor.points.map(v),l=v(actor.chest),base=v(actor.waist);
  const right=direction(q[11],q[12]),sky=direction(l,base),orientation=heading(right,sky);
  const width=T.MathUtils.clamp(q[11].distanceTo(q[12]),.27,.43);
  const trunk=T.MathUtils.clamp(l.distanceTo(base),.32,.64);
  const n=forward.clone().applyQuaternion(orientation);
  const accent=actor.id%2===1?copper:teal;
  const cloth=new T.Color().setRGB(...actor.colour.map(x=>Math.max(27,x)/255),T.SRGBColorSpace).lerp(new T.Color(0x577ca6),.11);
  const shell=robot?white:cloth;
  const world=(c,r)=>(x,y,z)=>xyz(x,y,z).applyQuaternion(r).add(c);
  const torso=world(l,orientation);
  const u=actor.face;
  const eyes=midpoint(q[2],q[5]);
  const estimate=midpoint(q[7],q[8]).lerp(q[0],.23);
  const neck=l.clone().addScaledVector(sky,.067);
  let head=estimate;
  if(estimate.distanceTo(l)>.42||estimate.distanceTo(l)<.094)head=l.clone().addScaledVector(sky,.211);
  const tilt=u?new T.Quaternion().setFromEuler(new T.Euler(u[7]*.76,u[5]*.82,u[6],'YXZ')):
    heading(direction(q[7],q[8]),direction(eyes,l));
  const headAt=world(head,tilt);
  const h=robot?.245:.215;
  this.beam(neck,head,.098,robot?graphite:skin);
  this.beam(l,neck,.125,robot?accent:cloth,'rim');
  const jacket=torso(0,-trunk*.3,0);
  this.shape('box',jacket,orientation,[width*.97,trunk*.86,.197],shell);
  this.shape('box',torso(0,-trunk*.74,0),orientation,[width*.78,trunk*.42,.166],robot?graphite:cloth);
  this.shape('bevel',torso(0,-trunk*.72,0),orientation,[width*.8,.028,.175],robot?accent:graphite);
  this.shape('box',base,orientation,[width*.88,.153,.167],robot?white:black);
  if(robot){
   this.shape('box',torso(0,-.075,.091),orientation,[.132,.044,.031],graphite);
   this.shape('light',torso(.003,-.074,.108),orientation,[.079,.011,.006],accent);
   for(const x of [-.037,0,.037])
    this.shape('bevel',torso(x,-.149,.099),orientation,[.019,.025,.006],graphite);
   this.shape('box',torso(0,-.092,-.104),orientation,[.163,.192,.079],graphite);
   this.shape('box',torso(0,-.085,-.142),orientation,[.124,.025,.014],accent);
   this.shape('box',head,tilt,[h,h*.90,h*.85],white);
   this.shape('box',headAt(0,.002,.073),tilt,[.229,.139,.094],graphite);
   this.shape('box',headAt(0,.001,.094),tilt,[.213,.128,.064],black);
   for(const i of [-1,1]){
    const a=headAt(i*.112,0,0),b=headAt(i*.136,0,0);
    this.beam(a,b,.108,graphite,'rim');this.beam(b,headAt(i*.144,0,0),.08,accent,'rim');
    this.beam(headAt(i*.144,0,0),headAt(i*.146,0,0),.032,white,'rim');
   }
   this.shape('bevel',headAt(0,.110,-.003),tilt,[.046,.01,.109],accent);
  }else{
   const hair=actor.trim?new T.Color().setRGB(...actor.trim.tone.map(x=>x/255),T.SRGBColorSpace).lerp(new T.Color(darkTrim),.12):darkTrim;
   const length=actor.trim?.cover||0;
   if(length>.05){
    const h=.144+.237*length;
    this.shape('box',headAt(0,.093-h*.5,-.083),tilt,[.204,h,.09],hair);
    for(const i of [-1,1]){
     const down=h*(i===1?.96:.89);
     const curl=new T.Quaternion().setFromAxisAngle(forward,.085*i);
     const rim=tilt.clone().multiply(curl);
     this.shape('box',headAt(.097*i,.092-down*.5,.001),rim,[.036,down,.12],hair);
     const gleam=hair.clone().lerp(new T.Color(0xebbc83),.095);
     this.shape('box',headAt(.103*i,.08-down*.42,.041),rim,[.016,down*.82,.049],gleam);
    }
   }
   this.shape('box',head,tilt,[.187,.208,.19],skin);
   this.shape('box',headAt(0,.079,-.019),tilt,[.203,.086,.205],hair);
   this.shape('box',headAt(0,.021,-.077),tilt,[.199,.163,.087],hair);
   this.shape('box',headAt(-.047,.071,.064),tilt.clone().multiply(new T.Quaternion().setFromAxisAngle(forward,.20)),[.116,.052,.087],hair);
   this.shape('box',headAt(.063,.074,.051),tilt.clone().multiply(new T.Quaternion().setFromAxisAngle(forward,-.25)),[.084,.056,.097],hair);
   this.shape('orb',headAt(0,-.014,.095),tilt,[.023,.024,.027],0xde8c75);
   this.shape('bevel',torso(0,-trunk*.315,.099),orientation,[.008,trunk*.68,.007],white);
   for(const i of [-1,1]){
    this.ball(headAt(.096*i,-.002,.002),.042,skin);
    this.shape('bevel',headAt(.04*i,.027+(u?.[4]||0)*.02,.099),tilt,[.036,.007,.007],hair);
   }
  }
  for(const i of [-1,1]){
   const height=(robot?.036:.024)*(1-.89*(u?.[i>0?0:1]||0));
   this.shape(robot?'light':'orb',headAt(i*.042,robot?.01:0,robot?.126:.095),tilt,[robot?.021:.015,height,.009],robot?0x84ffeb:black);
  }
  const smile=u?.[3]||0;
  this.shape(robot?'light':'box',headAt(0,robot?-.026:-.045,robot?.126:.096),tilt,[.028+smile*.049,.005+(u?.[2]||0)*.061,.007],robot?0x84ffeb:0x813d42);
  for(const i of [-1,1])if(smile>.09){
    this.beam(headAt(i*(.012+smile*.024),robot?-.026:-.045,robot?.126:.096),
      headAt(i*(.018+smile*.028),(robot?-.026:-.045)+smile*.017,robot?.127:.096),.006,robot?0x84ffeb:0x813d42,'rim');
  }
  for(const joint of arms(actor,robot?maxBend:180)){
   const i=joint.side,shoulder=q[11+i],elbow=q[13+i],wrist=v(joint.tip);
   const warning=robot&&joint.delta>0;
   if(actor.score[11+i]>=.36 && actor.score[13+i]>=.36){
    this.ball(shoulder,.137,robot?graphite:shell);
    this.beam(shoulder,elbow,.099,robot?black:cloth);
    this.beam(shoulder.clone().lerp(elbow,.08),shoulder.clone().lerp(elbow,.74),.119,shell,'box',.112);
    this.beam(shoulder.clone().lerp(elbow,.59),shoulder.clone().lerp(elbow,.68),.121,robot?accent:white,'box',.115);
    this.ball(elbow,.101,warning?copper:graphite);
    if(actor.score[15+i]<.36){
     this.ball(elbow,.107,0xd89c52);
    }else{
     this.beam(elbow,wrist,.081,robot?graphite:skin);
     this.beam(elbow.clone().lerp(wrist,.15),elbow.clone().lerp(wrist,.84),.098,shell,'box',.093);
     this.beam(elbow.clone().lerp(wrist,.81),elbow.clone().lerp(wrist,.90),.089,robot?graphite:cloth,'rim');
     this.ball(wrist,.06,robot?accent:skin);
     if(joint.fingers){
      const palm=joint.fingers.map(v);
      const knuckle=midpoint(palm[5],palm[17]).lerp(palm[9],.58);
      const root=midpoint(palm[0],knuckle);
      const side=direction(palm[5],palm[17]),long=direction(knuckle,wrist);
      const radius=T.MathUtils.clamp(palm[5].distanceTo(palm[17]),.038,.104);
      this.shape('bevel',root,heading(side,long),[radius*1.17,Math.max(.022,wrist.distanceTo(knuckle)),radius*.43],robot?white:skin);
      for(const k of [1,5,9,13,17]){
       this.beam(k===1?wrist:root,palm[k],.021,robot?graphite:skin);
       for(let j=k;j<k+3;j++){
        const d=.019-(j-k)*.0017;
        this.ball(palm[j],d,robot?graphite:skin);
        this.beam(palm[j].clone().lerp(palm[j+1],robot?.13:0),palm[j+1],d,robot?(j===k+2?accent:white):skin);
       }
       this.ball(palm[k+3],.014,actor.held[i]?0xffce58:robot?accent:skin);
      }
     }else{
      const point=wrist.clone().addScaledVector(direction(wrist,elbow),.052);
      this.shape('box',point,orient(direction(wrist,elbow)),[.068,.103,.056],robot?white:skin);
     }

    }
   }
  }
  for(let i=0;i<2;i++){
   if(actor.upper||Math.min(actor.score[23+i],actor.score[25+i])<.36)continue;
   const hip=q[23+i],knee=q[25+i],ankle=q[27+i],toe=q[31+i].clone();
   this.ball(hip,.13,graphite);this.beam(hip,knee,.133,graphite);
   this.beam(hip.clone().lerp(knee,.10),hip.clone().lerp(knee,.86),.143,robot?shell:graphite,'box',.141);
   this.ball(knee,.121,robot?accent:graphite);
   if(actor.score[27+i]<.36)continue;
   this.beam(knee,ankle,.099,graphite);
   this.beam(knee.clone().lerp(ankle,.12),knee.clone().lerp(ankle,.87),.129,robot?shell:graphite,'box');
   const along=direction(toe,ankle);if(along.lengthSq()<.01)along.copy(n);
   const shoe=heading(up.clone().cross(along).normalize(),up);
   const sole=ankle.clone().addScaledVector(along,.054);sole.y-=.046;
   this.beam(ankle,sole,.085,graphite,'rim');
   this.shape('box',sole,shoe,[.115,.114,.235],white);
   this.shape('bevel',sole.clone().addScaledVector(up,-.045),shoe,[.122,.036,.242],robot?graphite:accent);
  }
 }
}
