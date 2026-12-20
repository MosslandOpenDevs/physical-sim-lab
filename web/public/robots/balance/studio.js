import * as THREE from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {assemble,loadSurface} from "../g1/surface.js";
import {meshGeometry} from "../view.js";
import {lastStep,pulse} from "./protocol.js";

export const views={
  oblique:[2.68,-1.68,.68],front:[3.14,0,.22],side:[0,-3.14,.35],
  plan:[0,-.02,3.35],feet:[1.03,-1.05,.52],
};
const V=THREE.Vector3;
const basic=color=>new THREE.MeshBasicMaterial({color});
const ring=(inner,outer,color)=>new THREE.Mesh(new THREE.RingGeometry(inner,outer,72),basic(color));

function reflection(){
  const image=document.createElement("canvas");
  image.width=512;image.height=256;
  const c=image.getContext("2d"),g=c.createLinearGradient(0,0,0,256);
  g.addColorStop(0,"#7f95a9");g.addColorStop(.55,"#273347");g.addColorStop(1,"#111c2a");
  c.fillStyle=g;c.fillRect(0,0,512,256);
  c.fillStyle="#f0f9ff";
  for(const [x,y,w,h] of [[42,39,109,21],[40,64,111,3],[18,64,9,83],
    [216,52,15,87],[313,10,89,33],[362,56,5,77],[427,66,44,19],[436,89,36,2]])c.fillRect(x,y,w,h);
  const map=new THREE.CanvasTexture(image);
  map.mapping=THREE.EquirectangularReflectionMapping;
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

function stageTexture(light){
  // A two-metre repeat. Heavy lines mark 1 m, minor divisions 25 cm.
  const map=document.createElement("canvas");
  map.width=map.height=1024;
  const ctx=map.getContext("2d");
  ctx.fillStyle=light?"#c8d4db":"#1b2b39";
  ctx.fillRect(0,0,1024,1024);
  for(let i=0;i<=8;i++){
    ctx.lineWidth=i%4===0?2.3:1.3;
    ctx.strokeStyle=i%4===0?(light?"#8ea8b8":"#375266"):(light?"#b0c4cd":"#2a4152");
    ctx.beginPath();ctx.moveTo(i*128,0);ctx.lineTo(i*128,1024);
    ctx.moveTo(0,i*128);ctx.lineTo(1024,i*128);ctx.stroke();
  }
  for(let x=0;x<=1024;x+=512)for(let y=0;y<=1024;y+=512){
    ctx.strokeStyle=light?"#698497":"#738ea0";
    ctx.lineWidth=2;ctx.beginPath();
    ctx.moveTo(x-11,y);ctx.lineTo(x+11,y);
    ctx.moveTo(x,y-11);ctx.lineTo(x,y+11);ctx.stroke();
    ctx.strokeStyle=light?"#7a94a5":"#45657a";
    for(let i=0;i<2;i++){
      const f=x+238+i*22;
      ctx.beginPath();ctx.moveTo(f,y-21);ctx.lineTo(f+18,y);ctx.lineTo(f,y+21);ctx.stroke();
    }
  }
  const texture=new THREE.CanvasTexture(map);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(32,32);
  texture.anisotropy=4;
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

// Add model geometries in link coordinates. Mesh assets here are the inputs
// to MuJoCo collision detection. The solver can use a convex hull internally.
function addGeoms(machine,model,accent){
  const shells=machine.bodies.map(body=>[...body.children]);
  const parts=[];
  const metal=new THREE.MeshStandardMaterial({color:"#84a8bc",roughness:.5,metalness:.14});
  const gold=new THREE.MeshStandardMaterial({color:accent,roughness:.4,metalness:.3});
  for(let i=1;i<model.ngeom;i++){
    if(model.geom_bodyid[i]===0)continue;
    const type=model.geom_type[i];
    const [r,h]=model.geom_size.subarray(3*i,3*i+2);
    let geometry;
    if(type===model.meshType)geometry=meshGeometry(model,model.geom_dataid[i]);
    else if(type===model.cylinderType)geometry=new THREE.CylinderGeometry(r,r,2*h,32).rotateX(Math.PI/2);
    else if(type===model.sphereType)geometry=new THREE.SphereGeometry(r,20,12);
    else throw new Error("Unknown G1 geometry");
    const mesh=new THREE.Mesh(geometry,type===model.meshType?metal:gold);
    mesh.position.fromArray(model.geom_pos,3*i);
    const q=model.geom_quat,j=4*i;
    mesh.quaternion.set(q[j+1],q[j+2],q[j+3],q[j]);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.visible=false;
    machine.bodies[model.geom_bodyid[i]].add(mesh);
    parts.push(mesh);
  }
  return on=>{
    for(const body of shells)for(const shell of body)shell.visible=!on;
    for(const mesh of parts)mesh.visible=on;
  };
}

function pressure(color){
  const group=new THREE.Group();
  const glow=ring(0,.98,color);
  Object.assign(glow.material,{transparent:true,opacity:.18,depthWrite:false});
  const edge=ring(.92,1,color);
  edge.position.z=.001;
  group.add(glow,edge);
  return group;
}

function makePush(){
  const group=new THREE.Group();
  const paint=new THREE.MeshStandardMaterial({color:"#ff5980",emissive:"#cc2147",roughness:.3});
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.75,24),paint);
  shaft.position.y=.375;
  const head=new THREE.Mesh(new THREE.ConeGeometry(.064,.25,32),paint);
  head.position.y=.875;
  group.add(shaft,head);
  return group;
}

function path(color){
  const positions=new Float32Array((lastStep+1)*6);
  const faces=[];
  for(let i=0;i<lastStep;i++){
    const j=i*2;
    faces.push(j,j+1,j+2,j+1,j+2,j+3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
  geometry.setIndex(faces);
  const material=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,
    transparent:true,opacity:.92,depthWrite:false});
  const ribbon=new THREE.Mesh(geometry,material);
  ribbon.frustumCulled=false;
  let source;
  function draw(series,frame){
    if(source!==series){
      source=series;
      const {pelvisX:x,pelvisY:y}=series;
      for(let i=0;i<=lastStep;i++){
        const lo=Math.max(i-2,0),hi=Math.min(i+2,lastStep);
        const angle=Math.atan2(y[hi]-y[lo],x[hi]-x[lo]);
        const a=.009*Math.sin(angle),b=.009*Math.cos(angle);
        positions.set([x[i]+a,y[i]-b,.002,x[i]-a,y[i]+b,.002],i*6);
      }
      geometry.attributes.position.needsUpdate=true;
    }
    geometry.setDrawRange(0,frame*6);
  }
  return {ribbon,draw};
}

function makeStudio(container,model,parts,side,onOrbit,onLoss,courseLayer){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const canvas=renderer.domElement;
  canvas.setAttribute("role","img");
  canvas.setAttribute("aria-label",side+" · Live MuJoCo scene");
  canvas.addEventListener("webglcontextlost",onLoss);
  container.append(canvas);
  const scene=new THREE.Scene();
  scene.environment=reflection();
  scene.environmentIntensity=.56;
  const camera=new THREE.PerspectiveCamera(31,1,.025,45);
  camera.up.set(0,0,1);
  const orbit=new OrbitControls(camera,canvas);
  orbit.enablePan=false;
  orbit.minDistance=.55;orbit.maxDistance=8;
  orbit.minPolarAngle=.002;orbit.maxPolarAngle=Math.PI*.5+.035;
  camera.position.fromArray(views.oblique);
  orbit.update();
  const world=new THREE.Group();
  scene.add(world);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(64,64),
    new THREE.MeshStandardMaterial({roughness:.93,metalness:.06}));
  floor.position.z=-.002;
  floor.receiveShadow=true;
  world.add(floor);
  const hemi=new THREE.HemisphereLight("#e1efff","#93a7ba",1.35);
  const key=new THREE.DirectionalLight("#fff1da",2.28);
  key.position.set(3,-3.7,5.8);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-1.5,right:1.5,bottom:-1.5,top:1.5,near:.01,far:13});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.0025;key.shadow.bias=-.00012;
  key.shadow.radius=3.5;
  const rim=new THREE.DirectionalLight("#a8dcff",3.25);
  rim.position.set(-2,3,1.4);
  const fill=new THREE.DirectionalLight("#bfdcff",1.02);
  fill.position.set(.6,1.6,.12);
  scene.add(hemi,key,rim,fill);
  const accent=side==="A"?"#53efcd":"#ffb160";
  const machine=assemble(parts,model.names,{accent});
  const reference=assemble(parts,model.names,{ghost:true});
  const setGeoms=model.ngeom?addGeoms(machine,model,accent):()=>{};
  const arrow=makePush();
  const circles=[pressure(accent),pressure(accent)];
  const trail=path(accent);
  const projection=ring(.035,.048,accent);
  world.add(machine.root,reference.root,arrow,trail.ribbon,projection,...circles);
  const terrain=courseLayer?.(world,floor,accent);
  const vector=new V(),com=new V().fromArray(model.center);
  function theme(light){
    const bg=light?"#d2e1ea":"#203648";
    scene.background=new THREE.Color(bg);
    scene.fog=new THREE.FogExp2(bg,.105);
    floor.material.map?.dispose();
    floor.material.map=stageTexture(light);
    floor.material.needsUpdate=true;
    const color=light?(side==="A"?"#007a6b":"#b04700"):accent;
    trail.ribbon.material.color.set(color);
    projection.material.color.set(color);
    for(const disc of circles)for(const child of disc.children)child.material.color.set(color);
    for(const link of reference.bodies)for(const part of link.children)
      part.material.color.set(light?"#1a5481":"#b3d6e9");
    render();
  }
  function draw(run,baseline,frame,{ghost,geoms,camera:angle}){
    machine.frame(run.poses,frame);
    setGeoms(geoms||!parts.length);
    reference.root.visible=ghost&&parts.length>0;
    if(reference.root.visible)reference.frame(baseline.poses,frame);
    const pelvis=machine.bodies[1],p=pelvis.position;
    const feet=angle==="feet";
    world.position.set(-p.x,-p.y,feet?-.17:-(.61+.44*(p.z-.78)));
    if(feet){
      const left=machine.bodies[7].position,right=machine.bodies[13].position;
      world.position.x=-(left.x+right.x)*.5;
      world.position.y=-(left.y+right.y)*.5;
    }
    const s=run.series;
    if(terrain){
      terrain(run,frame,circles,projection);
      arrow.visible=trail.ribbon.visible=false;
      if(feet)world.position.z=-.17-(p.z-s.clearance[frame]);
      render();
      return;
    }
    trail.draw(s,frame);
    projection.position.set(p.x,p.y,.006);
    for(let i=0;i<2;i++){
      const foot=machine.bodies[i?13:7],load=(i?s.rightN:s.leftN)[frame];
      const group=circles[i];
      group.visible=load>0;
      if(!group.visible)continue;
      vector.set(.034,0,-.035).applyQuaternion(foot.quaternion).add(foot.position);
      group.position.set(vector.x,vector.y,.004);
      group.scale.setScalar(Math.sqrt(Math.min(800,load)/400)*.171);
    }
    const force=pulse(run.summary);
    arrow.visible=frame>=force.first&&frame<force.stop&&run.summary.impulseNs>0;
    if(arrow.visible){
      vector.set(force.x,force.y,0);
      const length=.3+vector.length()*.00135;
      vector.normalize();
      arrow.position.copy(com).applyQuaternion(pelvis.quaternion).add(p).addScaledVector(vector,-length-.08);
      arrow.quaternion.setFromUnitVectors(arrow.up,vector);
      arrow.scale.y=length;
    }
    render();
  }
  function render(){renderer.render(scene,camera);}
  let syncing=false;
  orbit.addEventListener("change",()=>{
    if(!syncing)onOrbit(camera.position.toArray());
    render();
  });
  function orient(array){
    syncing=true;
    camera.position.fromArray(array);
    orbit.update();
    syncing=false;
    render();
  }
  function resize(w=container.clientWidth,h=container.clientHeight,pixel=renderer.getPixelRatio()){
    if(w<=0||h<=0)return;
    camera.aspect=w/h;
    camera.fov=31+Math.min(12,Math.max(0,1-camera.aspect)*19);
    camera.updateProjectionMatrix();
    renderer.setDrawingBufferSize(w,h,pixel);
    render();
  }
  new ResizeObserver(()=>resize()).observe(container);
  resize();
  function capture(ctx,x,y,w,h){
    const ratio=renderer.getPixelRatio();
    if(renderer.getContext().isContextLost())throw new Error("WebGL unavailable");
    try{resize(w,h,1);ctx.drawImage(canvas,x,y,w,h);}
    finally{resize(container.clientWidth,container.clientHeight,ratio);}
  }
  return {draw,orient,capture,theme};
}

export async function studios(containers,geometry,onOrbit,onLoss,courseLayer){
  const parts=await loadSurface().catch(()=>[]);
  if(!parts.length&&!geometry.ngeom)throw new Error("Missing display surface");
  const result=[];
  for(const [i,container] of containers.entries()){
    result.push(makeStudio(container,geometry,parts,i?"B":"A",position=>{
      result[1-i]?.orient(position);
      onOrbit(position);
    },onLoss,courseLayer));
  }
  return {panels:result,surface:!!parts.length};
}
