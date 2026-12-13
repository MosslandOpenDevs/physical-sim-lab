import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

function meshGeometry(model,id) {
  const start=model.mesh_vertadr[id]*3;
  const size=model.mesh_vertnum[id]*3;
  const faces=model.mesh_faceadr[id]*3;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(model.mesh_vert.slice(start,start+size),3));
  geometry.setIndex(Array.from(model.mesh_face.slice(faces,faces+3*model.mesh_facenum[id])));
  geometry.computeVertexNormals();
  return geometry;
}

export function createViewer(container) {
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
  const grid=new THREE.GridHelper(8,32,"#3c566b","#2b4355");
  grid.rotation.x=Math.PI/2;
  grid.position.z=-0.007;
  scene.add(grid);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshStandardMaterial({color:"#263c4c"}));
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
  let meshes=[];
  let instance;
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
        if (instance.spec.robot==="go2") {
          camera.position.set(0.94,-1.27,0.68);
          orbit.target.set(0,0,0.20);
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
        const color=name==="parcel"?"#f2a857":name==="tip"?"#6fe3c7":name==="table"?"#456579"
          :spec.robot==="go2"?(name?"#76dfcf":index===0?"#d9e9ef":"#82a7ba"):"#d8e6e9";
        const mesh=new THREE.Mesh(shape,new THREE.MeshStandardMaterial({color,roughness:0.68,side:THREE.DoubleSide}));
        group.add(mesh);
        meshes.push({mesh,index});
      }
    },
    draw() {
      if (!instance) return;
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
