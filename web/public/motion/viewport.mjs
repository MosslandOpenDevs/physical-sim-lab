import * as T from 'three';
import {OrbitControls} from './data/library/OrbitControls.js';
import {Cast} from './rig.mjs';
import {project,focal,arms,clamp,biggest} from './kinetics.mjs';
const lines=[[7,3,2,1,0,4,5,6,8],[11,12,24,23,11],[11,13,15],[12,14,16],[23,25,27,29,31,27],[24,26,28,30,32,28]];
const fingers=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
const v=p=>new T.Vector3(...p);
function ground(){
 const base=new T.Group();
 const grid=new T.GridHelper(16,64,0x7c8194,0x8296a9);
 grid.material.transparent=true;grid.material.opacity=.21;base.add(grid);
 const halo=document.createElement('canvas');halo.width=halo.height=128;
 const g=halo.getContext('2d'),falloff=g.createRadialGradient(64,64,0,64,64,64);
 falloff.addColorStop(0,'#14162680');falloff.addColorStop(.48,'#211a3036');falloff.addColorStop(1,'#23304700');
 g.fillStyle=falloff;g.fillRect(0,0,128,128);
 const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(halo),transparent:true,depthWrite:false});
 const shade=new T.PlaneGeometry(1.08,.8);const shadows=[];
 for(let i=0;i<4;i++){const m=new T.Mesh(shade,material);m.rotation.x=-Math.PI/2;shadows.push(m);base.add(m)}
 return {base,shadows,grid};
}
const segments=(ctx,points,connections,sz,tint,confidence)=>{
 ctx.strokeStyle='#172433ae';ctx.lineJoin='round';ctx.lineCap='round';
 for(const pen of [sz+1.7,sz]){
  if(pen===sz)ctx.strokeStyle=tint;
  ctx.lineWidth=pen;ctx.beginPath();
  for(const line of connections){
   let active=false;
   for(const k of line){
    if(confidence&&confidence[k]<.36){active=false;continue}
    if(active)ctx.lineTo(...points[k]);else ctx.moveTo(...points[k]);active=true;
   }
  }
  ctx.stroke();
 }
};
export function skeleton(canvas,frame,ratio,choice=null){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const toScreen=p=>project(p,ratio).map((u,i)=>u*(i?h:w));
 const pen=clamp(h/270,1.5,4.5);
 const points=frame.group.map(a=>toScreen(a.chest));
 for(const a of frame.group){
  if(choice&&choice.id!==a.id)continue;
  const colour=a.id%2?'#ff9169':'#91f8ec';
  const pts=a.points.map(toScreen);
  segments(ctx,pts,lines,pen,colour,a.score);
  for(const i of [0,11,12,13,14,15,16,23,24,25,26,27,28]){
   if(a.score[i]<.36)continue;
   ctx.fillStyle='white';ctx.strokeStyle='#19233d';ctx.lineWidth=1.4;
   ctx.beginPath();ctx.arc(...pts[i],pen*1.95,0,2*Math.PI);ctx.fill();ctx.stroke();
  }
  for(const [side,hand] of a.hands.entries())if(hand){
   ctx.save();
   if(a.held[side])ctx.setLineDash([pen*2,pen]);
   segments(ctx,hand.map(toScreen),fingers,pen*.78,a.held[side]?'#ffe576':'#72fff0');
   ctx.restore();
  }
  if(choice&&biggest([a],180,choice)){
   const wrist=pts[15+choice.side];
   ctx.save();ctx.beginPath();ctx.arc(...wrist,pen*4.25,0,Math.PI*2);
   ctx.strokeStyle='#162733';ctx.lineWidth=pen*2.6;ctx.stroke();
   ctx.strokeStyle='#fff';ctx.lineWidth=pen*1.4;ctx.stroke();ctx.restore();
  }
  if(frame.multi||frame.group.length>1){
   const [left,top]=toScreen(a.chest),size=Math.max(12,Math.round(pen*6));
   ctx.save();ctx.font=`bold ${size}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';
   const lean=points.length>1?left<=Math.min(...points.map(p=>p[0])):left>w/2;
   const x=clamp(left+size*(lean?-2.85:2.85),size*1.25,w-size*1.25);
   const y=clamp(top+size*1.38,size,h-size);
   ctx.strokeStyle=colour;ctx.lineWidth=1.1*pen;ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(x,y);ctx.stroke();
   ctx.fillStyle='#172234';ctx.beginPath();ctx.roundRect(x-size*1.18,y-size*.74,size*2.36,size*1.48,size*.55);ctx.fill();
   ctx.fillStyle=colour;ctx.fillText('#'+a.id,x,y);ctx.restore();
  }
 }
}
export class Viewport{
 constructor(element,stamp,markers,changed){
  this.markers=markers;
  this.el=element;this.stamp=stamp;
  const render=new T.WebGLRenderer({canvas:element,alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:false});
  this.render=render;render.setClearColor(0,0);render.autoClear=false;
  this.world=new T.Scene();
  this.cast=new Cast(this.world);
  this.floor=ground();this.world.add(this.floor.base);
  const light=(x,y,z,c,brightness)=>{
   const sun=new T.DirectionalLight(c,brightness);sun.position.set(x,y,z);this.world.add(sun)
  };
  light(-2.8,4.6,3.7,0xfff2df,2.0);light(3.4,1.3,1.6,0xe3eeff,.83);light(.6,2.6,-3.5,0xffdae0,1.9);
  this.world.add(new T.HemisphereLight(0xfffdf9,0xb1c2e9,1.33));
  this.cam=new T.PerspectiveCamera(31,1,.015,62);
  this.photo=new T.PerspectiveCamera(2*Math.atan(.5/focal)*180/Math.PI,1,.005,62);
  this.orbit=new OrbitControls(this.cam,element);
  this.orbit.maxPolarAngle=.94*Math.PI;this.orbit.minPolarAngle=.06*Math.PI;
  this.orbit.enableDamping=false;this.orbit.zoomSpeed=1.11;this.orbit.rotateSpeed=.68;
  this.orbit.minDistance=.18;this.orbit.maxDistance=17;
  this.orbit.addEventListener('change',changed);this.orbit.addEventListener('start',()=>{this.follow=false});
  this.trail=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xff734c,transparent:true,opacity:.6}));
  this.trail.frustumCulled=false;this.world.add(this.trail);
 }
 resize(){
  const rect=this.el.getBoundingClientRect(),scale=Math.min(2,window.devicePixelRatio);
  const w=Math.max(2,Math.round(rect.width*scale)),h=Math.max(2,Math.round(rect.height*scale));
  if(this.el.width!==w||this.el.height!==h){
   this.render.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();
  }
 }
 zoom(factor){
  const offset=this.cam.position.clone().sub(this.orbit.target);
  offset.setLength(clamp(offset.length()/factor,.18,17));
  this.cam.position.copy(this.orbit.target).add(offset);this.orbit.update();
 }
 target(group,limit){
  const active=biggest(group,limit,this.pin);
  if(!active)return;
  this.pin??={id:active.id,side:active.side};
  return v(active.fingers?.[9]??active.tip);
 }
 setView(mode,tape,group,limit,choice=null){
  this.resize();this.follow=mode==='wrist';this.pin=choice;
  const focus=v(tape.focus),portrait=tape.upper;
  const wrist=this.follow?this.target(group,limit):null;
  if(wrist)focus.copy(wrist);else this.follow=false;
  const angle=mode==='side'?Math.PI*.5:mode==='front'?0:portrait?.56:.34;
  const pitch=mode==='side'||mode==='front'?0:portrait?.046:.105;
  const tall=portrait?1.10:2.4;
  const wide=portrait?1.26:Math.max(1.58,(tape.spread+.53)*2.12);
  const size=wrist?Math.max(.50,.62/this.cam.aspect):Math.max(tall,wide/this.cam.aspect);
  const dist=size/(2*Math.tan(this.cam.fov*Math.PI/360));
  this.cam.position.set(Math.sin(angle)*dist,pitch*dist,Math.cos(angle)*dist).add(focus);
  this.orbit.target.copy(focus);this.orbit.update();
 }
 nudge(azimuth,polar){
  const o=this.orbit,c=this.cam;
  const p=new T.Spherical().setFromVector3(c.position.clone().sub(o.target));
  p.theta+=azimuth;p.phi=clamp(p.phi+polar,.07*Math.PI,.93*Math.PI);
  c.position.setFromSpherical(p).add(o.target);this.follow=false;o.update();
 }
 annotate(group,limit,multi,choice){
  const surface=this.markers,ratio=Math.min(2,devicePixelRatio);
  const w=surface.clientWidth,h=surface.clientHeight;
  if(!w||!h)return;
  const ww=Math.round(w*ratio),hh=Math.round(h*ratio);
  if(surface.width!==ww||surface.height!==hh){surface.width=ww;surface.height=hh}
  const ink=surface.getContext('2d');ink.setTransform(ratio,0,0,ratio,0,0);
  ink.clearRect(0,0,w,h);
  const placed=[];
  const positions=group.map(actor=>({actor,centre:v(actor.chest).lerp(v(actor.waist),.35).project(this.cam)}));
  positions.sort((a,b)=>a.centre.x-b.centre.x);
  if(multi||group.length>1)for(const [index,{actor,centre}] of positions.entries()){
    if(Math.abs(centre.z)>1)continue;
    const px=(centre.x+1)*w/2,y=(1-centre.y)*h/2;
    if(px<4||px>w-4||y<12||y>h-12)continue;
    const lean=positions.length>1?index===0:px>w/2;
    const x=clamp(px+(lean?-43:43),21,w-21);
    const overlap=placed.some(([i,j])=>Math.abs(x-i)<35&&Math.abs(y-j)<25);
    const yy=clamp(overlap?(y+65<h?y+25:y-25):y,32,h-48);
    ink.strokeStyle=actor.id%2?'#96482d':'#267970';
    ink.setLineDash([]);ink.lineWidth=1.25;
    ink.beginPath();ink.moveTo(px,y);ink.lineTo(x,yy);ink.stroke();
    placed.push([x,yy]);
    ink.fillStyle='#172234eb';ink.beginPath();ink.roundRect(x-15,yy-10,30,20,8);ink.fill();
    ink.font='bold 11px system-ui';ink.textAlign='center';ink.textBaseline='middle';
    ink.fillStyle=actor.id%2?'#ff9b6d':'#91f8ec';ink.fillText('#'+actor.id,x,yy);
  }
  const hit=biggest(group,limit,choice);
  if(choice&&hit){
    const q=v(hit.tip).project(this.cam);
    if(Math.abs(q.z)<1){
      ink.setLineDash([]);ink.beginPath();
      ink.arc((q.x+1)*w*.5,(1-q.y)*h*.5,w>460?10:8,0,Math.PI*2);
      ink.strokeStyle='#192938';ink.lineWidth=4;ink.stroke();
      ink.strokeStyle='#fff';ink.lineWidth=2;ink.stroke();
    }
  }
  if(limit===180)return;
  if(!hit||hit.delta<=.05)return;
  const actor=group.find(x=>x.id===hit.id);
  const desired=v(actor.points[15+hit.side]).project(this.cam),actual=v(hit.tip).project(this.cam);
  if(Math.abs(desired.z)>=1||Math.abs(actual.z)>=1)return;
  const x=(desired.x+1)*w/2,y=(1-desired.y)*h/2,xx=(actual.x+1)*w/2,yy=(1-actual.y)*h/2;
  for(const weight of [4,2]){
    ink.strokeStyle=weight===4?'#fff9ef':'#da401a';ink.lineWidth=weight;
    ink.setLineDash([4,3]);ink.beginPath();ink.moveTo(x,y);ink.lineTo(xx,yy);ink.stroke();ink.setLineDash([]);
    ink.beginPath();ink.arc(x,y,w>470?7.5:6,0,2*Math.PI);ink.stroke();
  }
  ink.fillStyle='#f95722';ink.beginPath();ink.arc(x,y,3.6,0,Math.PI*2);ink.fill();
  ink.fillStyle='#302a40';ink.beginPath();ink.arc(xx,yy,3.5,0,Math.PI*2);ink.fill();
  ink.lineWidth=1.4;ink.strokeStyle='#fff';ink.stroke();
 }
 paint(tape,index,config){
  this.resize();
  const frame=tape.frames[index],ctx=this.stamp.getContext('2d');
  const group=config.arm?frame.group.filter(a=>a.id===config.arm.id):frame.group;
  const drawn=config.layer==='twin',r=this.render,w=this.el.width,h=this.el.height;
  const [u,vv]=tape.ratio>w/h?[w,Math.round(w/tape.ratio)]:[Math.round(h*tape.ratio),h];
  if(this.stamp.width!==u||this.stamp.height!==vv){this.stamp.width=u;this.stamp.height=vv}
  ctx.clearRect(0,0,u,vv);
  if(drawn){
   this.floor.base.visible=false;this.trail.visible=false;
   this.cast.draw(group,config.bot,180);
   this.photo.aspect=tape.ratio;this.photo.updateProjectionMatrix();
   r.setViewport(0,0,u,vv);r.clear();r.render(this.world,this.photo);
   ctx.drawImage(this.el,0,h-vv,u,vv,0,0,u,vv);
  }else if(config.layer==='points')skeleton(this.stamp,frame,tape.ratio,config.arm);
  this.floor.base.visible=!tape.upper;
  this.floor.base.position.set(tape.focus[0],tape.ground,tape.focus[2]);
  this.floor.shadows.forEach((m,i)=>{
   m.visible=Boolean(group[i])&&!group[i]?.upper;
   if(m.visible){
    const person=group[i],feet=v(person.points[27]).lerp(v(person.points[28]),.5);
    m.position.set(feet.x-tape.focus[0],.002,feet.z-tape.focus[2]);
    m.scale.setScalar(clamp(1.15-(feet.y-tape.ground)*1.04,.44,1));
   }
  });
  const limit=config.bot?config.limit:180;
  this.cast.draw(group,config.bot,limit);
  this.trail.visible=false;
  if(config.path&&group.length){
   const a=biggest(group,limit,config.arm);
   if(a){
    const route=[];
    for(let k=index;k>=0&&frame.time-tape.frames[k].time<.48;k--){
     const x=tape.frames[k].group.find(p=>p.id===a.id);
     if(!x)break;
     const arm=arms(x,limit)[a.side];if(!arm.ok)break;
     route.push(v(arm.tip));
    }
    if(route.length>1){
     this.trail.visible=true;
     if((this.trail.geometry.getAttribute('position')?.count??0)!==route.length){
      this.trail.geometry.dispose();this.trail.geometry=new T.BufferGeometry();
     }
     this.trail.geometry.setFromPoints(route);
    }
   }
  }
  if(this.follow){
   const g=this.target(group,limit);
   if(g){
    this.cam.position.add(g.clone().sub(this.orbit.target));this.orbit.target.copy(g);this.orbit.update();
   }
  }
  r.setViewport(0,0,w,h);r.clear();r.render(this.world,this.cam);this.annotate(group,limit,frame.multi,config.arm);
 }
}
