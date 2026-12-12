import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { cupRadius, streamRadius, targetML } from "./model.js";

const scale = 0.01;
const radius = cupRadius * scale;
const counterY = 0.32;
const cupH = 0.51;
const rimY = counterY + cupH;
const nozzleY = 1.31;

export function createCounter(container, label, onOrbit) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.domElement.setAttribute("aria-label", label + " robot coffee counter");
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#152632");
  scene.add(new THREE.HemisphereLight("#edf6ff", "#4c5665", 2.2));
  const light = new THREE.DirectionalLight("#fff0dc", 2.2);
  light.position.set(-2, 5, 4);
  scene.add(light);
  const camera = new THREE.OrthographicCamera(-2.25, 2.25, 1.55, -1.55, 0.1, 30);
  camera.position.set(2.9, 3.8, 5.8);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, 0.73, 0);
  orbit.minZoom = 0.7;
  orbit.maxZoom = 3;
  orbit.update();

  function mesh(geometry, color, position, options = {}, parent = scene) {
    const object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.68, ...options }));
    object.position.set(...position);
    parent.add(object);
    return object;
  }
  const box = (size, color, position) => mesh(new THREE.BoxGeometry(...size), color, position);
  box([3.6,0.2,2.28], "#4b6573", [0,0.18,0]);
  box([1.64,0.045,1.1], "#2c3540", [0,0.295,0]);
  for (let i = 0; i < 8; i++) box([1.53,0.008,0.016], "#526775", [0,0.322,-0.46 + 0.13 * i]);
  box([1.15,1.29,0.40], "#708c9b", [0.12,0.96,-0.69]);
  box([1.17,0.27,0.83], "#a6bac1", [0.12,1.53,-0.32]);
  box([0.45,0.13,0.015], "#1b4355", [0.46,1.54,0.103]);
  mesh(new THREE.CylinderGeometry(0.09,0.055,0.16,24),"#54606b",[0,nozzleY+0.08,0]);

  const guide = mesh(new THREE.RingGeometry(radius + 0.045,radius + 0.06,48),
    "#68e8c1", [0,counterY+0.012,0], { side:THREE.DoubleSide, emissive:"#174e43" });
  guide.rotation.x = -Math.PI / 2;

  const cup = new THREE.Group();
  scene.add(cup);
  mesh(new THREE.CylinderGeometry(radius,radius,cupH,48,1,true),
    "#a7d8df", [0,cupH/2,0], { side:THREE.DoubleSide, transparent:true, opacity:0.36, depthWrite:false }, cup).renderOrder = 3;
  mesh(new THREE.CylinderGeometry(radius,radius,0.03,48), "#94b5bd", [0,0.02,0], {}, cup);
  const lip = mesh(new THREE.TorusGeometry(radius,0.015,8,48), "#d5f1f2", [0,cupH,0], {}, cup);
  lip.rotation.x = Math.PI/2;
  const coffee = mesh(new THREE.CylinderGeometry(radius-0.02,radius-0.02,1,48),
    "#be6f33", [0,0.03,0], {}, cup);

  const stream = mesh(new THREE.CylinderGeometry(0.052,streamRadius * scale,nozzleY-rimY,36),
    "#d99954", [0,(nozzleY+rimY)/2,0], { transparent:true, opacity:0.78 });
  const spillStream = mesh(new THREE.CylinderGeometry(0.035,0.068,rimY-counterY,20),
    "#c8773e", [0,(rimY+counterY)/2,0]);
  const pool = mesh(new THREE.CircleGeometry(0.48,48), "#c77942", [0,counterY+0.014,0]);
  pool.rotation.x = -Math.PI/2;

  const base = mesh(new THREE.CylinderGeometry(0.21,0.25,0.19,24),"#4eb49e",[-1.33,0.40,0.15]);
  const joint = mesh(new THREE.SphereGeometry(0.092,18,12),"#78bdae",[-0.95,0.85,0.45]);
  const links = Array.from({length:2},() => mesh(new THREE.CylinderGeometry(0.063,0.079,1,18),
    "#7cabab", [0,0,0]));
  const finger = box([0.16,0.16,0.16],"#cad8da",[0,0,0]);
  const origin = base.position.clone().add(new THREE.Vector3(0,0.10,0));
  const up = new THREE.Vector3(0,1,0);
  function limb(object, start, end) {
    object.position.copy(start).lerp(end,0.5);
    const displacement = end.clone().sub(start);
    object.scale.y = displacement.length();
    object.quaternion.setFromUnitVectors(up,displacement.normalize());
  }

  const render = () => renderer.render(scene,camera);
  let syncing = false;
  orbit.addEventListener("change", () => {
    if (!syncing) onOrbit(camera.position,orbit.target,camera.zoom);
    render();
  });
  new ResizeObserver(() => {
    const width=container.clientWidth, height=container.clientHeight;
    if (!width || !height) return;
    const halfWidth=Math.max(2.12,1.41*width/height);
    Object.assign(camera,{left:-halfWidth,right:halfWidth,top:halfWidth*height/width,bottom:-halfWidth*height/width});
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
    update(state,offset) {
      cup.position.set(state.cupOffset*scale,counterY,0);
      const fill=state.inCup/targetML*0.42;
      coffee.visible=fill>0;
      coffee.scale.y=Math.max(0.001,fill);
      coffee.position.y=0.032+fill/2;
      stream.visible=state.pouring;
      const misses=Math.abs(state.cupOffset)>cupRadius-streamRadius;
      spillStream.visible=state.pouring && misses;
      spillStream.position.x=misses ? Math.min(0,state.cupOffset*scale-radius-0.03) : 0;
      pool.visible=state.spill>0.02;
      pool.scale.setScalar(Math.sqrt(state.spill/targetML));
      const moving=state.phase==="Move cup under nozzle";
      finger.position.set(moving?cup.position.x-radius-0.05:-0.94, moving?0.58:0.67, moving?0.08:0.58);
      joint.position.set(-1.03,0.86,moving?0.25:0.41);
      limb(links[0],origin,joint.position);
      limb(links[1],joint.position,finger.position);
      guide.visible=offset>0;
      render();
    },
  };
}
