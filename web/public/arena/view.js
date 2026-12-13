import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { courseLength, hurdles, hurdleHeight } from "./model.js";

export function createLane(container, label, cautious, onOrbit) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.domElement.setAttribute("aria-label", label + " 3D obstacle lane");
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#152432");
  scene.add(new THREE.HemisphereLight("#eaf4ff", "#506478", 2.35));
  const light = new THREE.DirectionalLight("#fff0db",2.15);
  light.position.set(-4,8,5);
  scene.add(light);
  const camera = new THREE.OrthographicCamera(-7,7,4,-4,0.1,80);
  camera.position.set(5.5,8.2,13.5);
  const orbit = new OrbitControls(camera,renderer.domElement);
  orbit.target.set(0,0.55,0);
  orbit.minZoom=0.72;
  orbit.maxZoom=3;
  orbit.update();
  function box(size,color,pos,parent=scene) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshStandardMaterial({color,roughness:0.76}));
    mesh.position.set(...pos);
    parent.add(mesh);
    return mesh;
  }
  box([13.4,0.18,3.25],"#4a6272",[0,-0.11,0]);
  box([12.7,0.016,2.18],"#36596a",[0,0,0]);
  for (const z of [-1.08,1.08]) box([12.75,0.021,0.032],"#8fb8bf",[0,0.012,z]);
  for (let i=0;i<=courseLength;i++) box([0.025,0.021,0.19],"#9bc2ca",[i-6,0.012,0.91]);
  for (let i=0;i<6;i++) {
    box([0.15,0.026,0.32],i%2?"#202e3a":"#e9edec",[6,0.018,-0.8+0.32*i]);
  }
  const bars=hurdles.map(point=>box([0.22,1,1.78],"#db9d56",[point-6,0,0]));
  const bot=new THREE.Group();
  scene.add(bot);
  const color=cautious?"#63d8ba":"#fcb577";
  box([0.35,0.52,0.53],color,[0,1.24,0],bot);
  box([0.28,0.28,0.32],"#d2e3e9",[0,1.69,0],bot);
  box([0.033,0.055,0.21],"#264b60",[0.15,1.72,0],bot);
  const limbs=[-1,1].map(side=>{
    const leg=new THREE.Group();
    const arm=new THREE.Group();
    leg.position.set(0,0.93,side*0.15);
    arm.position.set(0,1.39,side*0.33);
    bot.add(leg,arm);
    box([0.15,0.80,0.13],"#92aab7",[0,-0.40,0],leg);
    box([0.28,0.115,0.16],"#c7d7de",[0.06,-0.87,0],leg);
    box([0.11,0.51,0.11],color,[0,-0.22,0],arm);
    return {leg,arm,side};
  });
  const marker=new THREE.Mesh(new THREE.CircleGeometry(0.095,24),new THREE.MeshBasicMaterial({color,depthTest:false}));
  marker.rotation.x=-Math.PI/2;
  marker.renderOrder=3;
  scene.add(marker);

  let syncing=false;
  const render=()=>renderer.render(scene,camera);
  orbit.addEventListener("change",()=>{
    if (!syncing) onOrbit(camera.position,orbit.target,camera.zoom);
    render();
  });
  new ResizeObserver(()=>{
    const width=container.clientWidth,height=container.clientHeight;
    if (!width||!height) return;
    const half=Math.max(6.9,2.87*width/height);
    Object.assign(camera,{left:-half,right:half,top:half*height/width,bottom:-half*height/width});
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    render();
  }).observe(container);
  return {
    sync(position,target,zoom) {
      syncing=true;
      camera.position.copy(position);
      orbit.target.copy(target);
      camera.zoom=zoom;
      camera.updateProjectionMatrix();
      orbit.update();
      syncing=false;
      render();
    },
    update(state,height) {
      bars.forEach((bar,index)=>{
        const rise=hurdleHeight(height,index);
        bar.scale.y=rise;
        bar.position.y=rise/2;
      });
      bot.position.set(state.position-6,state.lift,0);
      bot.rotation.z=-state.tilt;
      const stride=state.walking?Math.sin(state.position*7.4)*0.40:0;
      for (const {leg,arm,side} of limbs) {
        leg.rotation.z=stride*side;
        arm.rotation.z=-stride*side;
      }
      marker.position.set(bot.position.x+Math.sin(state.tilt)*1.23,0.038,0);
      render();
    },
  };
}
