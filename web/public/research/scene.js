// Display the computed link transforms. Heights for scoring remain binary64 in readings.json.
import * as T from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {assemble, loadSurface} from "../robots/g1/surface.js";
import {hash} from "../robots/g1/assets.js";

async function motion(key, layout, readings) {
  const part = layout.courses[key];
  const src = await fetch(new URL(part.file, import.meta.url));
  if (!src.ok) throw Error("Pose data unavailable");
  const buffer = await src.arrayBuffer();
  const digest = await hash(buffer);
  if (digest && digest !== part.sha256) throw Error("Pose data changed");
  const frames = new Float32Array(buffer);
  const stride = layout.names.length * 7;
  const record = readings.g1[key];
  if (frames.length !== stride * record.pelvisM.length ||
      !record.pelvisM.every((z, index) => Math.fround(z) === frames[index * stride + 5])) {
    throw Error("Inconsistent pose and height series");
  }
  return [key, frames];
}

export async function mount(container, readings, onLoss) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {antialias:true, alpha:false});
  if (!context) throw Error("WebGL unavailable");
  const [layout, parts] = await Promise.all([fetch(new URL("motion.json", import.meta.url)).then(r=>r.json()), loadSurface()]);
  if (layout.revision !== readings.revision || layout.names[1] !== "pelvis") throw Error("Wrong pose revision");
  const poses = Object.fromEntries(await Promise.all(Object.keys(readings.g1).map(k=>motion(k,layout,readings))));
  const renderer = new T.WebGLRenderer({canvas, context, antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  container.replaceChildren(canvas);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(33, 1, .035, 35);
  camera.up.set(0,0,1);
  const control = new OrbitControls(camera, canvas);
  control.enablePan = false;
  control.enableZoom = false;
  control.minPolarAngle = .18;
  control.maxPolarAngle = Math.PI / 2 - .04;
  const target = new T.Vector3(3.3,-.18,.54);
  control.target.copy(target);
  const shell = assemble(parts, layout.names, {accent:"#61fff0",tint:"#e9f5fa"});
  scene.add(shell.root);
  const sky = new T.HemisphereLight(0xcbeaff, 0x768da0, 1.85);
  sky.position.set(0,0,1);
  const key = new T.DirectionalLight(0xfff2db, 2.7);
  key.position.set(4.5,-2,4);
  key.target.position.copy(target);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{near:.1,far:9,left:-1.8,right:1.8,bottom:-1.8,top:1.8});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .0018;
  const rim = new T.DirectionalLight(0x86dfff, 2.95);
  rim.position.set(-2.5,2,1.9);
  scene.add(sky,key,key.target,rim);

  function plane(w,h,x,y,z,color) {
    const tile = new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshStandardMaterial({color,roughness:.85}));
    tile.position.set(x,y,z);
    tile.receiveShadow = true;
    scene.add(tile);
    return tile.material;
  }
  const floor = plane(44,44,3.2,0,-.001,0x0a2034);
  const strip = plane(1.7,1.8,2.35,0,.0001,0x175974);
  const grid = new T.GridHelper(16,80,0x7498ac,0x89b2ce);
  grid.rotation.x = Math.PI/2;
  grid.position.set(3.2,0,.001);
  grid.material.transparent = true;
  grid.material.opacity = .28;
  scene.add(grid);
  const stripe = plane(.014,1.8,3.2,0,.002,0x8cdded);
  for (const y of [-.91,.91]) plane(7,.01,3.2,y,.002,0x6b899b);

  // The outline is a height reference, not a collision plane.
  const border = new T.BufferGeometry().setFromPoints([
    [2.55,-1.07],[4.09,-1.07],[4.09,.71],[2.55,.71],[2.55,-1.07]
  ].map(([x,y])=>new T.Vector3(x,y,.50)));
  const ruler = new T.Line(border,new T.LineDashedMaterial({color:0xffc186,dashSize:.045,gapSize:.03,transparent:true,opacity:.86}));
  ruler.computeLineDistances();
  scene.add(ruler);
  const slice = new T.Mesh(new T.PlaneGeometry(1.54,1.78),new T.MeshBasicMaterial({
    side:T.DoubleSide,transparent:true,opacity:.052,color:0xffaf58,depthWrite:false
  }));
  slice.position.set(3.32,-.18,.5);
  scene.add(slice);
  const marker = new T.Mesh(new T.SphereGeometry(.017,18,12),
    new T.MeshBasicMaterial({color:0x71ffe2,depthTest:false,transparent:true}));
  marker.renderOrder = 4;
  scene.add(marker);
  const path = new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({
    color:0x68f6db,depthTest:false,transparent:true,opacity:.7
  }));
  path.renderOrder = 3;
  scene.add(path);
  let course = null, failed = false;
  function render() {
    if (!failed && container.clientWidth) renderer.render(scene,camera);
  }
  function resize() {
    const {clientWidth:w,clientHeight:h} = container;
    if(!w || !h) return;
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  canvas.addEventListener("webglcontextlost",()=>{
    failed=true;
    observer.disconnect();
    control.dispose();
    onLoss();
  });
  control.addEventListener("change",render);
  function reset() {
    const eye = course === "reference" ? [2.17,-1.09,.74] : [.97,-2.26,.69];
    camera.position.copy(target).add(new T.Vector3(...eye));
    control.update();
    render();
  }
  function rotate(sense) {
    camera.position.sub(target).applyAxisAngle(camera.up, sense*Math.PI/9).add(target);
    control.update();
  }
  function show(name, index, light) {
    const frames = poses[name];
    const stride = layout.names.length * 7;
    if (course !== name) {
      course = name;
      const points = readings.g1[name].pelvisM.map((_,i)=>new T.Vector3().fromArray(frames,i*stride+3));
      path.geometry.dispose();
      path.geometry = new T.BufferGeometry().setFromPoints(points);
      reset();
    }
    const background = light ? 0xd8e8ee : 0x102739;
    scene.background = new T.Color(background);
    scene.fog = new T.FogExp2(background,.155);
    floor.color.setHex(light ? 0xb3c7cf : 0x102c40);
    strip.color.setHex(light ? 0x56aabd : 0x144c6a);
    stripe.color.setHex(light ? 0x295e78 : 0x75cddd);
    ruler.material.color.setHex(light ? 0x9b461b : 0xffb169);
    path.material.color.setHex(light ? 0x00695d : 0x75ffe0);
    shell.frame(frames,index);
    path.geometry.setDrawRange(0,index+1);
    marker.position.fromArray(frames,index*stride+3);
    marker.material.color.setHex(readings.g1[name].pelvisM[index] < .5 ? 0xff944e : light ? 0x005a55 : 0x79ffdf);
    render();
  }
  resize();
  return {show,rotate,reset};
}
