import * as THREE from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {meshGeometry} from "../../robots/view.js";
import {poseAt} from "../pose.js";

const colors={steel:0x436579,edge:0xb5ddeb,brass:0xe7aa58,glint:0xffe3ae};
function light(scene,scale){
  scene.add(new THREE.HemisphereLight(0xeefaff,0x577296,1.45));
  for(const [x,y,z,power,tint] of [[1,2,1.3,2.5,0xfff1d8],[-2,1,-1,3.2,0xafe7ff],[-1,-.2,1,1.2,0xffffff]]){
    const source=new THREE.DirectionalLight(tint,power);
    source.position.set(x*scale,y*scale,z*scale);
    if(scale===1&&x===1){
      source.position.set(1.5,-1.1,2.4);
      source.castShadow=true;
      source.shadow.mapSize.set(1024,1024);
      Object.assign(source.shadow.camera,{left:-1,right:1,bottom:-1,top:1,near:.1,far:6});
      source.shadow.normalBias=.002;
    }
    scene.add(source);
  }
}
function grid(scene,width,steps,opacity){
  const grid=new THREE.GridHelper(width,steps,0x83a1af,0x627b93);
  grid.material.opacity=opacity;
  grid.material.transparent=true;
  scene.add(grid);
  return grid;
}
function makeBox(size,color,edge){
  const geometry=new THREE.BoxGeometry(...size);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,metalness:.28,roughness:.4}));
  if(edge)mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({color:edge,transparent:true,opacity:.85})));
  return mesh;
}
function line(list,color,opacity=1){
  const buffer=new THREE.BufferGeometry();
  buffer.setAttribute("position",new THREE.Float32BufferAttribute(list,3));
  return new THREE.LineSegments(buffer,new THREE.LineBasicMaterial({color,opacity,transparent:true}));
}
function pose(state,i){
  const p=state.geom_xpos,r=state.geom_xmat,k=i*9;
  return new THREE.Matrix4().set(r[k],r[k+1],r[k+2],p[3*i],r[k+3],r[k+4],r[k+5],p[3*i+1],
    r[k+6],r[k+7],r[k+8],p[3*i+2],0,0,0,1);
}

// One canvas switches between two synchronized cameras. The close-up uses
// millimetres in the socket frame. The full arm uses world poses in metres.
export function makeStage(container,onOrbit,decorate=null){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const canvas=renderer.domElement;
  canvas.setAttribute("aria-label","FR3 contact experiment");
  container.append(canvas);
  const close=new THREE.Scene(),world=new THREE.Scene();
  light(close,100);light(world,1);
  const part=new THREE.Group();
  part.rotation.x=Math.PI/2;
  close.add(part);
  const plug=makeBox([10,10,40],colors.brass,colors.glint);
  plug.matrixAutoUpdate=false;
  part.add(plug);
  // A fine stripe 24 mm back from the tip marks the depth requirement.
  plug.add(line([-5,5.018,-4,5,5.018,-4, 5.018,5,-4,5.018,-5,-4,
    5,-5.018,-4,-5,-5.018,-4, -5.018,-5,-4,-5.018,5,-4],0x4b2d14));
  const walls=[];
  for(const [axis,sign] of [[0,-1],[0,1],[1,-1]]){
    const wall=makeBox(axis?[26,6,30]:[6,26,30],colors.steel,colors.edge);
    wall.position.z=15;
    part.add(wall);
    walls.push({axis,sign,wall});
  }
  const base=grid(part,90,45,.28);
  base.position.z=30.07;
  base.rotation.x=Math.PI/2;
  const ticks=[];
  for(let z=0;z<=30;z++)ticks.push(15,0,z,15+(z%5?.8:2.2),0,z);
  part.add(line(ticks,0xb2c7d6,.85));
  const reference=new THREE.BufferGeometry().setFromPoints(
    [new THREE.Vector3(0,0,-100),new THREE.Vector3(0,0,32)]);
  const centerLine=new THREE.Line(reference,new THREE.LineDashedMaterial({
    color:0xb4d8f9,transparent:true,opacity:.65,dashSize:1.4,gapSize:1}));
  centerLine.computeLineDistances();
  part.add(centerLine);
  const marker=new THREE.Mesh(new THREE.SphereGeometry(.8,16,16),
    new THREE.MeshBasicMaterial({color:0xff665a,depthTest:false,transparent:true}));
  marker.renderOrder=5;
  marker.visible=false;
  part.add(marker);
  const floor=grid(world,2,20,.42);
  floor.rotation.x=Math.PI/2;
  // Workbench and support are visual references only. No collision geoms are
  // added to the instrumented model.
  const bench=makeBox([1.3,.94,.046],0x273f51,0x64829c);
  bench.position.set(.30,0,-.024);
  bench.receiveShadow=true;
  world.add(bench);
  const plate=makeBox([.135,.135,.01],0x287e7a,0x7ee9e4);
  plate.matrixAutoUpdate=false;
  const post=makeBox([.063,.063,1],0x37536d,0x8bafbe);
  const foot=makeBox([.17,.17,.017],0x233847,0x668494);
  world.add(plate,post,foot);
  const arm=[];
  const details=decorate?.({renderer,part,world,close,plug,walls,marker,bench,plate,post,foot});
  const cameras={},controllers={};
  for(const mode of ["cut","arm"]){
    const lens=new THREE.PerspectiveCamera(30,1,.01,800);
    if(mode==="arm")lens.up.set(0,0,1);
    const orbit=new OrbitControls(lens,canvas);
    orbit.enablePan=false;
    orbit.addEventListener("change",()=>{
      if(silent||view!==mode)return;
      onOrbit(view,lens.position.toArray());
      render();
    });
    cameras[mode]=lens;
    controllers[mode]=orbit;
  }
  let camera=cameras.cut;
  const home={cut:[51,38,120],arm:[1.29,-1.38,.99],...details?.home};
  const target={cut:[0,0,0],arm:[.36,.04,.34]};
  let view="cut",silent=false;
  const render=()=>{
    const w=container.clientWidth,h=container.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.render(view==="arm"?world:close,camera);
  };
  function setCamera(next,position){
    view=next;
    silent=true;
    const full=next==="arm";
    renderer.shadowMap.enabled=full;
    camera=cameras[next];
    controllers.cut.enabled=!full;
    controllers.arm.enabled=full;
    const controls=controllers[next];
    camera.near=full?.01:.4;camera.far=full?15:800;
    camera.zoom=details?.zoom?.[view]??1;
    camera.fov=full?35:30;
    controls.minDistance=full?.32:45;
    controls.maxDistance=full?3.6:330;
    controls.target.fromArray(target[view]);
    camera.position.fromArray(position??home[view]);
    camera.lookAt(controls.target);
    controls.update();
    silent=false;
    render();
  }
  setCamera(view);
  new ResizeObserver(()=>{
    const w=container.clientWidth,h=container.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    render();
  }).observe(container);
  function buildArm(model){
    for(let i=0;i<model.ngeom;i++){
      const name=model.names[i];
      let mesh;
      if(model.geom_type[i]===model.meshType){
        const geo=meshGeometry(model,model.geom_dataid[i]);
        const color=i%4===0?0x91abbc:0xe5eff4;
        mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,metalness:.24,roughness:.55}));
      }else if(name==="plug"||name.startsWith("socket-wall-")){
        const size=model.geom_size.slice(3*i,3*i+3);
        mesh=makeBox(Array.from(size,v=>2*v),name==="plug"?colors.brass:colors.steel,colors.edge);
      }else continue;
      mesh.matrixAutoUpdate=false;
      mesh.castShadow=true;
      mesh.receiveShadow=true;
      world.add(mesh);
      arm.push({mesh,i});
    }
  }
  function draw(run,frame,clearance,lift){
    if(view==="arm"){
      if(!arm.length)buildArm(run.geometry);
      const data=poseAt(run,frame);
      const socket=pose(data,run.geometry.names.indexOf("socket-wall-0-1")).setPosition(...run.focus);
      plate.matrix.copy(socket).multiply(new THREE.Matrix4().makeTranslation(0,0,.035));
      plate.matrixWorldNeedsUpdate=true;
      const center=new THREE.Vector3().setFromMatrixPosition(plate.matrix);
      post.scale.z=center.z;
      post.position.set(center.x,center.y,center.z/2);
      foot.position.set(center.x,center.y,.0085);
      for(const {mesh,i} of arm){
        mesh.matrix.copy(pose(data,i));
        mesh.matrixWorldNeedsUpdate=true;
      }
      render();
      return;
    }
    const sample=run.trace[frame];
    const r=sample.basis,p=sample.center;
    plug.matrix.set(r[0],r[1],r[2],p[0],r[3],r[4],r[5],p[1],r[6],r[7],r[8],p[2],0,0,0,1);
    plug.matrixWorldNeedsUpdate=true;
    for(const {axis,sign,wall} of walls){
      wall.position.setComponent(axis,sign*(8+clearance));
    }
    part.position.y=-5-Math.min(32,lift*.52);
    camera.fov=36+Math.min(35,lift*.74);
    marker.visible=sample.load>.05&&!!sample.point;
    if(marker.visible){
      const wallIndex=run.geometry.names.indexOf("socket-wall-0-1");
      const rotation=pose(poseAt(run,frame),wallIndex).setPosition(0,0,0).invert();
      marker.position.fromArray(sample.point).sub(new THREE.Vector3(...run.focus))
        .applyMatrix4(rotation).multiplyScalar(1000);
    }
    details?.update?.(run,frame,clearance,view);
    render();
  }
  return {draw,setCamera,theme:details?.theme};
}
