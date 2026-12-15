import * as THREE from "three";
import {buildRig} from "../recovery/rig.js";
import {createViewer} from "../view.js";

const colors=["#55e5c5","#bba2ff"];
export const ink=side=>colors[side];
export function studio(container,side,mirror,pose){
  let marker,ring,cam,focus,detail=false;
  const color=ink(side);
  function setup({scene,camera,renderer,orbit,light,floor,grid}){
    cam=camera;
    cam.near=.008;
    cam.far=23;
    cam.updateProjectionMatrix();
    orbit.minDistance=.105;
    orbit.maxDistance=3;
    orbit.maxPolarAngle=Math.PI*.495;
    orbit.enablePan=false;
    grid.visible=false;
    // The support plane coincides with the actual z=0 collision plane.
    floor.position.z=0;
    const pad=document.createElement("canvas");
    pad.width=pad.height=1024;
    const ctx=pad.getContext("2d");
    ctx.fillStyle="#253d50";ctx.fillRect(0,0,1024,1024);
    for(let i=0;i<=20;i++){
      const x=Math.round(i*51.2);
      ctx.fillStyle=i%5===0?"#3d596a":"#2d485d";
      ctx.fillRect(x,0,1,1024);ctx.fillRect(0,x,1024,1);
      for(let j=0;j<=20;j+=5){
        const y=Math.round(j*51.2);
        if(i%5===0){
          ctx.fillStyle="#7893a2";ctx.fillRect(x-6,y,13,1);ctx.fillRect(x,y-6,1,13);
        }
      }
    }
    const texture=new THREE.CanvasTexture(pad);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(5,5);
    texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    floor.material.map=texture;floor.material.color.set("#bcd0d7");floor.material.roughness=.98;
    floor.material.needsUpdate=true;
    scene.fog=new THREE.FogExp2("#0b1823",.30);
    scene.background.set("#0b1823");
    light.position.set(-1,-2,3);
    light.shadow.normalBias=.0018;light.shadow.bias=-.00015;
    Object.assign(light.shadow.camera,{left:-1,right:1,bottom:-1,top:1});
    light.shadow.camera.updateProjectionMatrix();
    const fill=new THREE.DirectionalLight(color,1.25);
    fill.position.set(-1,1,.4);scene.add(fill);
    const disc=new THREE.RingGeometry(.38,.3815,128);
    const discMat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.42});
    const halo=new THREE.Mesh(disc,discMat);
    halo.position.z=.0003;scene.add(halo);
    const tick=new THREE.BufferGeometry(),points=[];
    for(let i=0;i<120;i++){
      const t=i*Math.PI/60;
      for(const radius of [.384,i%10===0?.406:.392])points.push(radius*Math.cos(t),radius*Math.sin(t),.0004);
    }
    tick.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    scene.add(new THREE.LineSegments(tick,new THREE.LineBasicMaterial({color,transparent:true,opacity:.6})));
    marker=new THREE.Mesh(new THREE.SphereGeometry(.008,20,12),
      new THREE.MeshBasicMaterial({color:"#ffc77c",depthTest:false,depthWrite:false,transparent:true}));
    marker.renderOrder=3;
    ring=new THREE.Mesh(new THREE.RingGeometry(.025,.028,36),
      new THREE.MeshBasicMaterial({color:"#ffc77c",side:THREE.DoubleSide,depthTest:false,depthWrite:false,transparent:true}));
    ring.renderOrder=2;
    marker.visible=ring.visible=false;
    scene.add(marker,ring);
  }
  const landing={buildRig,accent:color,setup,onOrbit:(pos,at)=>{
    if(!detail)mirror(pos,at);
  }};
  const viewer=createViewer(container,{landing});
  viewer.load(pose);
  function setCamera(view,baseCm){
    detail=view==="detail";
    // Keep both views at the same scale, including narrow portrait layouts.
    const aspect=container.clientWidth/Math.max(1,container.clientHeight);
    const distance=Math.max(.88,(baseCm/100+.18)/.63)*Math.max(1,1.28/aspect);
    const center={x:0,y:0,z:Math.max(.17,baseCm/200-.025)};
    const dir=view==="front"?[1,0,.1]:view==="side"?[0,-1,.12]:[.59,-.88,.36];
    if(detail)return;
    viewer.setOrbit({x:dir[0]*distance,y:dir[1]*distance,z:center.z+dir[2]*distance},center);
  }
  function frame(mask,cut,active,shapes,body){
    focus=new THREE.Vector3(...cut.point);
    marker.visible=ring.visible=true;
    marker.position.copy(focus);
    ring.position.copy(focus);
    ring.position.z=.001;
    marker.material.color.set(active?"#ff814e":"#fff5cf");
    ring.material.color.copy(marker.material.color);
    marker.scale.setScalar(detail?.38:1.35);
    ring.scale.setScalar(detail?.5:1);
    if(detail){
      const dir=new THREE.Vector3(body.startsWith("R")?-.095:.095,body[1]==="L"?.18:-.18,.045);
      const target=focus.clone();target.z=Math.max(.02,focus.z);
      viewer.setOrbit(dir.add(target),target);
    }
    viewer.draw(mask,shapes);
  }
  return {setCamera,frame,mirror:viewer.setOrbit,copyFrame:viewer.copyFrame};
}
