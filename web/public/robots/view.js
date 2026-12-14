import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function meshGeometry(model,id) {
  const start=model.mesh_vertadr[id]*3;
  const size=model.mesh_vertnum[id]*3;
  const faces=model.mesh_faceadr[id]*3;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(model.mesh_vert.slice(start,start+size),3));
  geometry.setIndex(Array.from(model.mesh_face.slice(faces,faces+3*model.mesh_facenum[id])));
  geometry.computeVertexNormals();
  return geometry;
}

const fixtureColors={
  column:"#e69151",parcel:"#f2a857",tip:"#6fe3c7",table:"#456579",
  "dry-entry":"#2a4454","dry-exit":"#2a4454","low-grip":"#39899e",
  "stair-1":"#4a6378","stair-2":"#52758a","stair-3":"#608599",
  "cart-deck":"#6cbdc2","cart-handle":"#a3d8d0","cart-support":"#81b7b6",
  "door-left":"#5b768c","door-right":"#5b768c",threshold:"#bd995e",
  cargo:"#f2a857",bay:"#34766b",plug:"#ffc36d",
};

export function createViewer(container,{track=false,focus}={}) {
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.domElement.setAttribute("aria-label","Live MuJoCo scene");
  container.append(renderer.domElement);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color("#142430");
  scene.add(new THREE.HemisphereLight("#e2f3ff","#647484",2.15));
  const light=new THREE.DirectionalLight("#fff1dd",2.2);
  light.position.set(-2,-2,3);
  scene.add(light);
  const grid=new THREE.GridHelper(track?24:8,track?96:32,"#3c566b","#2b4355");
  grid.rotation.x=Math.PI/2;
  grid.position.z=-0.007;
  scene.add(grid);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(track?26:10,track?26:10),new THREE.MeshStandardMaterial({color:"#263c4c"}));
  floor.position.z=-0.012;scene.add(floor);
  const camera=new THREE.PerspectiveCamera(38,1,0.02,70);
  camera.up.set(0,0,1);
  camera.position.set(1.65,-2.15,1.28);
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.target.set(0.24,0.04,0.3);
  orbit.minDistance=0.65;
  orbit.maxDistance=8;
  orbit.update();
  const group=new THREE.Group();
  scene.add(group);
  let marker,guide;
  let meshes=[];
  let instance;
  const tracked=new THREE.Vector3();
  const render=()=>renderer.render(scene,camera);
  orbit.addEventListener("change",render);
  new ResizeObserver(()=>{
    const width=container.clientWidth,height=container.clientHeight;
    if (!width||!height) return;
    camera.aspect=width/height;
    camera.fov=width<height ? 48 : 38;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    render();
  }).observe(container);
  const rotation=new THREE.Matrix4();
  function geometry(model,types,index) {
    const type=model.geom_type[index];
    const [a,b,c]=model.geom_size.slice(3*index,3*index+3);
    if (type===types.mjGEOM_BOX.value) return new THREE.BoxGeometry(2*a,2*b,2*c);
    if (type===types.mjGEOM_SPHERE.value) return new THREE.SphereGeometry(a,24,16);
    if (type===types.mjGEOM_MESH.value) return meshGeometry(model,model.geom_dataid[index]);
    if (type===types.mjGEOM_CYLINDER.value) return new THREE.CylinderGeometry(a,a,2*b,20).rotateX(Math.PI/2);
    if (type===types.mjGEOM_CAPSULE.value) return new THREE.CapsuleGeometry(a,2*b,8,16).rotateX(Math.PI/2);
    if (type===types.mjGEOM_ELLIPSOID.value) return new THREE.SphereGeometry(1,24,16).scale(a,b,c);
    return null;
  }
  return {
    load(rehearsal) {
      for (const {mesh} of meshes) { mesh.geometry.dispose();mesh.material.dispose(); }
      group.clear();
      const changedRobot=instance?.spec.robot!==rehearsal.spec.robot;
      instance=rehearsal;
      if (changedRobot) {
        if (focus) {
          orbit.target.fromArray(focus);
          camera.position.copy(orbit.target).add(new THREE.Vector3(0.04,-0.20,-0.10));
          orbit.minDistance=0.07;
          camera.near=0.01;
          camera.updateProjectionMatrix();
        } else if (instance.spec.robot==="go2") {
          camera.position.set(track?-1.55:0.94,track?-1.95:-1.27,track?1.16:0.68);
          orbit.target.set(track?-0.12:0,0,0.20);
        } else if (instance.spec.robot==="cart") {
          camera.position.set(0.22,-2.65,2.25);
          orbit.target.set(0.2,0.18,0.60);
        } else if (track) {
          camera.position.set(1.9,-2.25,1.3);
          orbit.target.set(0.15,0,0.68);
        } else {
          camera.position.set(1.65,-2.15,1.28);
          orbit.target.set(0.24,0.04,0.3);
        }
        orbit.update();
      }
      const {model,mujoco,spec}=instance;
      meshes=[];
      for (let index=0;index<model.ngeom;index++) {
        const shape=geometry(model,mujoco.mjtGeom,index);
        if (!shape) continue;
        const name=mujoco.mj_id2name(model,mujoco.mjtObj.mjOBJ_GEOM.value,index) || "";
        const color=fixtureColors[name]??(name.startsWith("socket-wall-")?"#64b5b8":name.startsWith("wheel-")?"#314453":
          spec.robot==="go2"?(name?"#76dfcf":index===0?"#d9e9ef":"#82a7ba"):"#d8e6e9");
        const mesh=new THREE.Mesh(shape,new THREE.MeshStandardMaterial({color,roughness:0.68,side:THREE.DoubleSide}));
        if (name.startsWith("socket-wall-")) {
          mesh.material.transparent=true;
          mesh.material.opacity=0.47;
          mesh.material.depthWrite=false;
        }
        group.add(mesh);
        meshes.push({mesh,index,name});
      }
    },
    showGoal(position,blocked) {
      if (!marker) {
        marker=new THREE.Mesh(new THREE.SphereGeometry(0.027,20,12),
          new THREE.MeshBasicMaterial({color:"#76efdb",wireframe:true,depthTest:false}));
        scene.add(marker);
      }
      marker.position.fromArray(position);
      const obstacle=meshes.find(({name})=>name==="column");
      if (obstacle) obstacle.mesh.material.color.set(blocked?"#f17d6b":"#e6ac61");
    },
    showSocket(position,axis,approach,blocked) {
      this.showGoal(position,blocked);
      if (marker.geometry.type!=="TorusGeometry") {
        marker.geometry.dispose();
        marker.geometry=new THREE.TorusGeometry(0.027,0.003,12,32);
      }
      const direction=new THREE.Vector3().fromArray(axis);
      marker.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction);
      if (!guide) {
        const start=new THREE.Vector3().fromArray(position).addScaledVector(direction,-approach);
        const geometry=new THREE.BufferGeometry().setFromPoints([start,new THREE.Vector3().fromArray(position)]);
        guide=new THREE.Line(geometry,new THREE.LineDashedMaterial({color:"#76efdb",dashSize:0.012,gapSize:0.007}));
        guide.computeLineDistances();
        scene.add(guide);
      }
    },
    highlight(prefix,enabled) {
      for (const {mesh,name} of meshes) {
        if (name.startsWith(prefix)) mesh.material.color.set(enabled?"#ee8876":fixtureColors[name]??"#64b5b8");
      }
    },
    draw() {
      if (!instance) return;
      if (track) {
        const next=new THREE.Vector3(instance.data.qpos[0],instance.data.qpos[1],0);
        camera.position.sub(tracked).add(next);
        orbit.target.sub(tracked).add(next);
        tracked.copy(next);
      }
      const {geom_xpos:points,geom_xmat:matrices}=instance.data;
      for (const {mesh,index} of meshes) {
        mesh.position.fromArray(points,3*index);
        const m=9*index;
        rotation.set(matrices[m],matrices[m+1],matrices[m+2],0,
          matrices[m+3],matrices[m+4],matrices[m+5],0,
          matrices[m+6],matrices[m+7],matrices[m+8],0,0,0,0,1);
        mesh.quaternion.setFromRotationMatrix(rotation);
      }
      render();
    },
  };
}
