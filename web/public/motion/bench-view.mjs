import * as THREE from 'three';
import {OrbitControls} from './data/library/OrbitControls.js';
import {RoundedBoxGeometry} from './data/library/RoundedBoxGeometry.js';

const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const up=V(0,1,0);
const space = ([x,y,z]) => V(-y,z,-x);
const between = (a,b,t=.5) => a.clone().lerp(b,t);
const surface = (color,roughness=.62,metalness=.03) =>
  new THREE.MeshStandardMaterial({color,roughness,metalness});
const ink = color => new THREE.MeshBasicMaterial({color});
const round = (w,h,d,r=2.3) => new RoundedBoxGeometry(w,h,d,3,r);
function add(parent,mesh,x=0,y=0,z=0) {
  mesh.position.set(x,y,z);
  parent.add(mesh); return mesh;
}
function part(parent,geometry,material,...at) {
  const obj=add(parent,new THREE.Mesh(geometry,material),...at);
  obj.castShadow=obj.receiveShadow=!material.transparent;
  return obj;
}
const box=(parent,mat,w,h,d,x=0,y=0,z=0,r=2.3)=>part(parent,round(w,h,d,r),mat,x,y,z);
const ring=(parent,mat,r,w,x=0,y=0,z=0)=>{
  const m=part(parent,new THREE.TorusGeometry(r,w,8,64),mat,x,y,z);
  m.rotation.x=Math.PI/2;m.castShadow=false;
  return m;
};
const cylinder=(parent,mat,width,height,...at)=>part(parent,
  new THREE.CylinderGeometry(width,width,height,32),mat,...at);
const direction=(a,b)=>b.clone().sub(a).normalize();
function align(object,a,b) {
  object.position.copy(between(a,b));
  object.quaternion.setFromUnitVectors(up,direction(a,b));
}
function line(parent,tone,alpha=1) {
  const geometry = new THREE.BufferGeometry();
  const coords = new THREE.BufferAttribute(new Float32Array(3*512),3);
  coords.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('position',coords);
  const stroke=add(parent,new THREE.LineSegments(geometry,
    new THREE.LineBasicMaterial({color:tone,transparent:alpha<1,opacity:alpha})));
  stroke.frustumCulled=false;
  return values=>{
    let n=0;
    for(const v of values)coords.setXYZ(n++,v.x,v.y,v.z);
    geometry.setDrawRange(0,n);coords.needsUpdate=true;
  };
}
function stripe(group,x,y,z,w,tone) {
  const p=box(group,tone,w,.7,1.6,x,y,z,.2);p.castShadow=false;return p;
}
function joint(group,mat) {
  const hub=add(group,new THREE.Group());
  box(hub,mat.motor,35,38,44);
  for(const side of [-1,1]) {
    const disc=cylinder(hub,mat.white,18.2,5,19*side,0,0);disc.rotation.z=Math.PI/2;
    const insert=cylinder(hub,mat.mid,12.1,2,22*side,0,0);insert.rotation.z=Math.PI/2;
    const ax=cylinder(hub,mat.accent,5,2.4,23*side,0,0);ax.rotation.z=Math.PI/2;
    for(let k=0;k<4;k++) {
      const angle=k*Math.PI/2+Math.PI/4;
      const bolt=cylinder(hub,mat.steel,1.5,1,22.9*side,9*Math.cos(angle),9*Math.sin(angle));
      bolt.rotation.z=Math.PI/2;
    }
  }
  return hub;
}
function lever(parent,length,mat,accent) {
  const arm=add(parent,new THREE.Group());
  box(arm,mat.white,32,length-12,25,0,0,0,6);
  for(const s of [-1,1]) {
    box(arm,mat.mid,2,length*.58,11,s*15.6,0,0,1.1);
    box(arm,mat.white,5.5,length+5,18,s*20.6,0,0,2.5);
    box(arm,mat.steel,1.1,length*.51,2,s*23.8,0,0,.5);
  }
  for(const s of [-1,1]) {
    box(arm,mat.white,31,length*.48,3,0,0,12.6*s,1);
    for(let j=-2;j<3;j++)box(arm,mat.mid,12,2,1,0,6*j,s*14.3,.48);
    box(arm,accent,30,7,3,0,-.30*length,s*12.2,1.4);
  }
  return arm;
}
function claws(parent,mat) {
  const root=add(parent,new THREE.Group());
  box(root,mat.mid,39,32,41,0,62,0,6);
  box(root,mat.white,44,31,30,0,64,7,4);
  box(root,mat.motor,36,23,22,0,67,30,4);
  const lens=cylinder(root,mat.steel,8,9,0,57,30);
  cylinder(root,mat.glass,6,3,lens.position.x,52,30);
  box(root,mat.accent,28,5,29,0,43,0,1.5);
  const tips=[];
  for(const s of [-1,1]) {
    const digit=add(root,new THREE.Group());
    box(digit,mat.white,6.8,37,17,0,13,0,2);
    box(digit,mat.white,7,21,18,-s*3,38,0,2).rotation.z=-s*.32;
    box(digit,mat.rubber,2.9,15,16,-3.9*s,1,0,1.1);
    for(let i=0;i<3;i++)box(digit,mat.mid,2,1,13,-s*4.7,5*i-4,0,.55);
    const pivot=cylinder(digit,mat.steel,3,18,0,29,0);
    pivot.rotation.x=Math.PI/2;
    tips.push(digit);
  }
  return (end,across,normal,gap)=>{
    root.position.copy(end);
    const x=space(across).normalize(),y=space(normal).negate().normalize(),z=x.clone().cross(y).normalize();
    root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
    tips.forEach((digit,i)=>{digit.position.x=(i?1:-1)*(5.1+gap*.445);});
  };
}
function container(parent,mat) {
  const tray=add(parent,new THREE.Group(),75,0,-232);
  box(tray,mat.bin,121,3,167,0,1.6,0,1);
  for(const s of [-1,1]) {
    box(tray,mat.wall,3,47,166,s*60,25,0,1);
    box(tray,mat.wall,118,47,3,0,25,s*82,1);
    box(tray,mat.rim,3.6,3.6,168,s*60,49,0,1.5);
    box(tray,mat.rim,119,3.6,3.6,0,49,s*82,1.5);
    for(const z of [-80,80])box(tray,mat.rim,3,47,3,s*59,25,z,1);
    for(let i=-3;i<=3;i++)box(tray,mat.rim,2,1.2,i===0?11:5,10*i,3.4,s*68,.6);
  }
  ring(tray,mat.go,30,1,0,3.6,0);
  stripe(tray,0,4,0,24,mat.go);
  stripe(tray,0,4,0,24,mat.go).rotation.y=Math.PI/2;
}
export class Bench {
  constructor(canvas,schedule) {
    this.canvas=canvas;
    this.scene=new THREE.Scene();
    this.gl=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    this.gl.shadowMap.enabled=true;
    this.gl.shadowMap.type=THREE.PCFShadowMap;
    this.camera=new THREE.PerspectiveCamera(33,1,6,4500);
    this.controls=new OrbitControls(this.camera,canvas);
    const orbit=this.controls;
    orbit.minDistance=220;orbit.maxDistance=1670;
    orbit.maxPolarAngle=1.50;orbit.minPolarAngle=.018;
    orbit.enableDamping=false;orbit.enablePan=true;
    orbit.addEventListener('change',schedule);
    this.scene.add(new THREE.HemisphereLight(0xfff8ed,0xb4c6dd,1.66));
    const sun=add(this.scene,new THREE.DirectionalLight(0xfff9ec,2.17),-360,720,-340);
    sun.castShadow=true;
    const area=sun.shadow.camera;
    Object.assign(area,{left:-520,right:520,top:520,bottom:-520,near:50,far:1600});
    area.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.63;sun.shadow.bias=-.0002;
    add(this.scene,new THREE.DirectionalLight(0xd5eaff,1.24),480,280,260);
    const mat=this.mat={
      motor:surface(0x25313c,.40,.32),steel:surface(0x697986,.32,.58),
      rubber:surface(0x111d29),mid:surface(0x455665,.4,.21),white:surface(0xf5f3ed,.38,.12),
      deck:surface(0xe4e8ea),bin:surface(0x93c2be),
      accent:surface(0xff670b,.28,.11),rim:surface(0x539796,.41,.05),
      go:ink(0x09766f),red:surface(0xe1281c,.48,.04), trace:ink(0xee4f17),
      wall:new THREE.MeshPhysicalMaterial({color:0x5db3ae,transparent:true,opacity:.18,
        roughness:.26,depthWrite:false,side:THREE.DoubleSide}),
      glass:surface(0x0f3653,.17,.7)
    };
    const s=this.scene;
    box(s,mat.deck,535,24,475,0,-12,-168,9);
    box(s,mat.mid,531,12,471,0,-28,-168,5);
    for(const x of [-244,244])for(const z of [-376,40]) {
      cylinder(s,mat.steel,5,2,x,0,z);
      stripe(s,x,1.1,z,5,mat.rubber);
    }
    const grid=this.grid=add(s,new THREE.GridHelper(425,17,0x77858c,0x738692),0,.4,-171);
    grid.material.transparent=true;grid.material.opacity=.18;
    for(let n=-11;n<=11;n++)stripe(s,222,.7,n*15-173,n%5===0?16:8,mat.steel);
    for(const x of [-195,-183,-171,-159])stripe(s,x,.7,-368,12,mat.steel).rotation.y=Math.PI/3;
    container(s,mat);
    const anchor=add(s,new THREE.Group(),0,0,-39);
    box(anchor,mat.mid,96,17,86,0,9,0,6);
    box(anchor,mat.white,80,26,70,0,27,0,6);
    cylinder(anchor,mat.motor,36,19,0,48,0);
    cylinder(anchor,mat.accent,33,4,0,58,0);
    cylinder(anchor,mat.white,32,9,0,64,0);
    for(const x of [-37,37])for(const z of [-29,29])cylinder(anchor,mat.steel,3,2,x,18,z);
    this.rotors=[0,1,2].map(()=>joint(s,mat));
    this.beams=[0,1].map(i=>lever(s,[116,135][i],mat,i===0?mat.accent:mat.motor));
    this.stem=box(s,mat.white,48,60,47,0,0,0,8);
    this.hub=cylinder(s,mat.mid,18.5,62);
    this.effector=claws(s,mat);
    this.cube=add(s,new THREE.Group());
    box(this.cube,mat.red,21,21,21,0,0,0,1.7);
    for(const x of [-1,1])for(const z of [-1,1]){
      stripe(this.cube,x*7,10.65,z*7,3.8,mat.white);
    }
    this.indicator=ring(s,mat.trace,22,1.15);
    this.start=ring(s,mat.steel,23,.9);
    this.drop=line(s,0xeb5a17,.75);
    this.route=line(s,0xfc6334,.93);
    this.beacons=Array.from({length:20},()=>part(s,new THREE.SphereGeometry(1.9,9,6),mat.trace));
    this.cable=line(s,0x1a2e45);
    this.home();
    this.updateTheme(false);
  }
  updateTheme(dark) {
    this.mat.deck.color.set(dark?0x253347:0xe0e6eb);
    this.mat.bin.color.set(dark?0x28545d:0x8abbb9);
    this.mat.rim.color.set(dark?0x47baac:0x358581);
    this.mat.go.color.set(dark?0x6ce1cf:0x136e6a);
    this.grid.material.opacity=dark?.28:.18;
  }
  resize() {
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h)return;
    const k=Math.min(2,devicePixelRatio||1,1490/Math.max(w,h));
    if(Math.round(w*k)!==this.canvas.width || Math.round(h*k)!==this.canvas.height) {
      this.gl.setSize(Math.round(w*k),Math.round(h*k),false);
      this.camera.aspect=w/h; this.camera.updateProjectionMatrix();
    }
  }
  home(view='orbit'){
    this.resize();
    const goal=V(0,89,-149);
    const width=Math.max(.7,this.camera.aspect);
    const size=Math.max(1,1.56/width);
    const offset=view==='top'?V(0,875,5):view==='front'?V(-25,201,-763):V(480,455,440);
    this.controls.target.copy(goal);
    this.camera.position.copy(goal).addScaledVector(offset,size);
    this.controls.update();
  }
  zoom(multiplier){
    const p=this.controls.target,delta=this.camera.position.sub(p);
    delta.multiplyScalar(multiplier).add(p); this.controls.update();
  }
  pixel(v) {
    const point=v.clone().project(this.camera);
    return [(1+point.x)*.5,(1-point.y)*.5,point.z];
  }
  show(result,n) {
    const r=result.rows[n],nodes=r.nodes.map(space);
    nodes[5].y=Math.max(11,nodes[5].y+7);
    align(this.stem,nodes[0],nodes[1]);align(this.hub,nodes[3],nodes[4]);
    const axle=direction(nodes[1],nodes[2]).cross(direction(nodes[2],nodes[3])).normalize();
    this.rotors.forEach((p,i)=>{
      p.position.copy(nodes[i+1]);
      if (axle.lengthSq()>.01)p.quaternion.setFromUnitVectors(V(1,0,0),axle);
    });
    this.beams.forEach((link,i)=>align(link,nodes[i+1],nodes[i+2]));
    this.effector(nodes[5],r.across,r.up,r.gap);
    const cord=new THREE.CatmullRomCurve3(nodes.slice(1,5).map((p,j)=>p.clone().addScaledVector(axle,27+6*Math.sin(j)))).getPoints(30);
    this.cable(cord.flatMap((p,i)=>i?[cord[i-1],p]:[]));
    const object=r.point && space(r.point);
    this.cube.visible=this.indicator.visible=!!object;
    this.start.visible=!!result.origin;
    if (result.origin) this.start.position.copy(space(result.rows.find(t=>t.point)?.point??[200,90,11])).setY(1);
    const rays=[];
    if (object) {
      this.cube.position.copy(object);
      this.cube.rotation.y=Math.atan2(-r.across[0],r.across[1]||.01);
      if(!r.gripped)this.cube.rotation.y=r.status==='reach'?-.4:.25;
      this.indicator.position.copy(object).setY(Math.max(2,object.y-9));
      this.indicator.scale.setScalar(1+.05*Math.cos(n*.26));
      for(let y=4;y+4<object.y-11;y+=9)rays.push(object.clone().setY(y),object.clone().setY(y+4));
    }
    this.drop(rays);
    const route=[],beacons=[];
    const cutoff=Math.min(result.events.release??n,n);
    for(let j=result.events.lift??Infinity;j<cutoff;j++){
      const a=result.rows[j],b=result.rows[j+1];
      if(!a?.point || !b?.point || a.status==='unknown'||b.status==='unknown')continue;
      const u=space(a.point),v=space(b.point);
      route.push(u,v); if(j%4===0)beacons.push(u);
    }
    this.route(route);
    this.beacons.forEach((b,j)=>{b.visible=!!beacons[j]; if(b.visible)b.position.copy(beacons[j]);});
    this.gl.render(this.scene,this.camera);
    return {block:object?this.pixel(object):null,hand:this.pixel(nodes[4])};
  }
}
