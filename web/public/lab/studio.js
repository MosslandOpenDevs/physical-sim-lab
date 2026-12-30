import {poseAt} from "./pose.js";
import * as THREE from "three";
import {meshGeometry} from "../robots/view.js";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";

// Show the collision geometry in socket coordinates, in millimetres.
export function studio(container,onOrbit){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.domElement.setAttribute("aria-label","FR3 plug and socket close-up");
  container.append(renderer.domElement);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(30,1,.1,600);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enablePan=false;
  controls.minDistance=48;
  controls.maxDistance=330;
  const home=new THREE.Vector3(56,38,128);
  camera.position.copy(home);
  controls.update();
  scene.add(new THREE.HemisphereLight(0xf3faff,0x7b9fc3,1.7));
  for(const [x,y,z,power,tint] of [[70,120,90,2,0xfff4d8],[-50,30,-70,3,0xbbe8ff],[0,-90,10,1,0x93bad0]]){
    const light=new THREE.DirectionalLight(tint,power);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const arm=new THREE.Scene(),robot=[];
  const overview=new THREE.PerspectiveCamera(35,1,.01,10);
  overview.up.set(0,0,1);
  overview.position.set(1.28,-1.62,1.07);
  overview.lookAt(.29,0,.32);
  arm.add(new THREE.HemisphereLight(0xf9fdff,0x6590bf,2));
  const key=new THREE.DirectionalLight(0xffffff,2.2);
  key.position.set(-1,-1,2);
  arm.add(key);
  const floor=new THREE.GridHelper(1.8,12,0x799bac,0x354b60);
  floor.rotation.x=Math.PI/2;
  arm.add(floor);
  const locator=new THREE.Mesh(new THREE.SphereGeometry(.028,16,12),new THREE.MeshBasicMaterial({color:0xffbb64,wireframe:true}));
  arm.add(locator);
  const dot=new THREE.Mesh(new THREE.SphereGeometry(.82,18,12),
    new THREE.MeshBasicMaterial({color:0xff694d,depthTest:false,transparent:true}));
  dot.renderOrder=5;
  dot.visible=false;
  scene.add(dot);
  const render=(w=container.clientWidth,h=container.clientHeight)=>{
    if(!w||!h)return;
    renderer.setViewport(0,0,w,h);
    renderer.render(scene,camera);
    if(w<265)return;
    const size=Math.round(Math.min(h*.4,w*.24));
    renderer.setViewport(w-size-6,h-size-6,size,size);
    renderer.setScissor(w-size-6,h-size-6,size,size);
    renderer.setScissorTest(true);
    renderer.render(arm,overview);
    renderer.setScissorTest(false);
  };
  let syncing=false;
  controls.addEventListener("change",()=>{
    if(!syncing) onOrbit(camera.position.toArray());
    render();
  });
  new ResizeObserver(()=>{
    const w=container.clientWidth,h=container.clientHeight;
    if(!w||!h) return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    render();
  }).observe(container);
  const parts=[];
  const socket=new THREE.Group();
  scene.add(socket);
  const matrix=new THREE.Matrix4();
  function transform(data,i,scale=1000){
    const m=data.geom_xmat,p=data.geom_xpos,k=i*9;
    return matrix.set(m[k],m[k+1],m[k+2],scale*p[i*3],
      m[k+3],m[k+4],m[k+5],scale*p[i*3+1],
      m[k+6],m[k+7],m[k+8],scale*p[i*3+2],0,0,0,1);
  }
  function load({geometry:model,focus},data){
    if(parts.length) return;
    locator.position.fromArray(focus);
    for(let i=0;i<model.ngeom;i++){
      if(model.geom_type[i]!==model.meshType) continue;
      const geo=meshGeometry(model,model.geom_dataid[i]);
      const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xd6e5ef,roughness:.48}));
      mesh.matrixAutoUpdate=false;
      arm.add(mesh);
      robot.push({mesh,i});
    }
    const frame=model.names.indexOf("socket-wall-0-1");
    const inverse=transform(data,frame).clone().setPosition(...focus.map(x=>x*1000)).invert();
    socket.matrixAutoUpdate=false;
    socket.matrix.makeRotationX(Math.PI/2).multiply(inverse);
    for(let i=0;i<model.ngeom;i++){
      const name=model.names[i];
      const plug=name==="plug";
      if(!plug&&!name.startsWith("socket-wall-")) continue;
      const size=model.geom_size.slice(3*i,3*i+3);
      const geometry=new THREE.BoxGeometry(...size.map(x=>x*2000));
      const material=new THREE.MeshStandardMaterial({
        color:plug?0xe7a14c:0x447f90,metalness:.38,roughness:.31,
      });
      const mesh=new THREE.Mesh(geometry,material);
      mesh.matrixAutoUpdate=false;
      const outline=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({color:plug?0xffdb9a:0x9bcfd5,transparent:true,opacity:.68}));
      mesh.add(outline);
      socket.add(mesh);
      let prior;
      if(plug){
        prior=new THREE.LineSegments(outline.geometry,new THREE.LineDashedMaterial({
          color:0x77efff,dashSize:1.2,gapSize:.8,transparent:true,opacity:.84,depthTest:false
        }));
        prior.computeLineDistances();
        prior.matrixAutoUpdate=false;
        prior.renderOrder=3;
        socket.add(prior);
      }
      parts.push({i,mesh,prior,front:name==="socket-wall-1-1"});
    }
    const grid=new THREE.GridHelper(86,43,0x7098a5,0x5c7486);
    grid.position.y=-30.1;
    grid.material.opacity=.23;
    grid.material.transparent=true;
    scene.add(grid);
    const axis=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,41,0),new THREE.Vector3(0,-37,0)]);
    const guide=new THREE.Line(axis,new THREE.LineDashedMaterial({color:0xb6c4d8,dashSize:1.5,gapSize:1}));
    guide.computeLineDistances();
    scene.add(guide);
    // Ruler ticks at 1 mm intervals, with a major mark every 5 mm.
    const ticks=[];
    for(let i=0;i<=30;i++) ticks.push(15,-i,0,15+(i%5===0?2.4:.9),-i,0);
    const ruler=new THREE.BufferGeometry();
    ruler.setAttribute("position",new THREE.Float32BufferAttribute(ticks,3));
    scene.add(new THREE.LineSegments(ruler,new THREE.LineBasicMaterial({color:0x95abba})));
  }
  function setCamera(position=home.toArray()){
    syncing=true;
    camera.position.fromArray(position);
    controls.update();
    syncing=false;
    render();
  }
  function draw(run,frame,cutaway,clearance,before){
    const data=poseAt(run,frame);
    load(run,data);
    // Both close-ups widen in sync until the approaching plug comes into view.
    camera.fov=30+Math.min(30,clearance*.63);
    camera.updateProjectionMatrix();
    const sample=run.trace[frame];
    dot.visible=sample.load>.05&&sample.point!==null;
    if(dot.visible)dot.position.fromArray(sample.point).multiplyScalar(1000).applyMatrix4(socket.matrix);
    for(const {mesh,i} of robot){
      mesh.matrix.copy(transform(data,i,1));
      mesh.matrixWorldNeedsUpdate=true;
    }
    for(const {mesh,i,front,prior} of parts){
      if(prior){
        prior.visible=before!=null&&before!==frame;
        if(prior.visible){
          prior.matrix.copy(transform(poseAt(run,before),i));
          prior.matrixWorldNeedsUpdate=true;
        }
      }
      mesh.visible=!front||!cutaway;
      mesh.matrix.copy(transform(data,i));
      mesh.matrixWorldNeedsUpdate=true;
    }
    render();
  }
  // Redraw at the publication size, even when exporting from a narrow phone.
  // Copy immediately so the live viewer need not preserve its drawing buffer.
  function capture(ctx,x,y,width,height){
    const ratio=renderer.getPixelRatio(),aspect=camera.aspect;
    if(renderer.getContext().isContextLost())return false;
    try{
      renderer.setDrawingBufferSize(width,height,1);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
      render(width,height);
      ctx.drawImage(renderer.domElement,x,y,width,height);
      return true;
    }finally{
      renderer.setDrawingBufferSize(container.clientWidth,container.clientHeight,ratio);
      camera.aspect=aspect;
      camera.updateProjectionMatrix();
      render();
    }
  }
  return {draw,setCamera,capture};
}
