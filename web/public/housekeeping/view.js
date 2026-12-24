import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createBed(container, label, onOrbit) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.domElement.setAttribute("aria-label", label + " hotel bed");
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#172735");
  scene.add(new THREE.HemisphereLight("#e9f4ff", "#49566b", 2.4));
  const light = new THREE.DirectionalLight("#fff1e3", 2.2);
  light.position.set(-2, 5, 2);
  scene.add(light);
  const camera = new THREE.OrthographicCamera(-2.8, 2.8, 2.2, -2.2, 0.1, 40);
  camera.position.set(4.1, 4.33, 5.8);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, -0.02, 0);
  orbit.minZoom = 0.75;
  orbit.maxZoom = 3;
  orbit.update();
  function box(w, h, d, color, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({ color }));
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }
  box(5.1,0.08,4.4,"#374a5a",0,-0.05,0);
  box(1.85,0.34,2.28,"#624f48",0,0.28,0);
  box(1.78,0.24,2.16,"#a3b2be",0,0.56,0);
  box(1.9,0.93,0.13,"#77615a",0,0.64,-1.15);
  for (const x of [-0.43,0.43]) box(0.61,0.13,0.35,"#f0e8da",x,0.77,-0.84);
  const geometry = new THREE.PlaneGeometry(1,1,32,32);
  const sheet = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({ color:"#77c8c8",side:THREE.DoubleSide,roughness:0.93 }));
  sheet.frustumCulled = false;
  scene.add(sheet);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.044),new THREE.MeshBasicMaterial({ color:"#ffc26d",depthTest:false }));
  marker.renderOrder = 2;
  scene.add(marker);
  box(0.48,0.61,0.32,"#bbccd4",0.30,1.14,1.53);
  box(0.24,0.25,0.24,"#72cfc1",0.30,1.59,1.53);
  for (const x of [0.15,0.45]) box(0.15,0.77,0.16,"#8ca6b5",x,0.43,1.53);
  const hands = [-1,1].map(side => ({
    shoulder: new THREE.Vector3(0.30+side*0.27,1.30,1.52),
    arm: box(0.105,1,0.105,"#9eb9c7",0,0,0),
    palm: box(0.15,0.09,0.13,"#d0e5e9",0,0,0),
  }));
  let syncing = false;
  const render = () => renderer.render(scene,camera);
  orbit.addEventListener("change", () => {
    if (!syncing) onOrbit(camera.position, orbit.target, camera.zoom);
    render();
  });
  new ResizeObserver(() => {
    const width = container.clientWidth, height = container.clientHeight;
    if (!width || !height) return;
    const halfWidth = Math.max(2.4, 1.9 * width / height);
    Object.assign(camera,{left:-halfWidth,right:halfWidth,top:halfWidth*height/width,bottom:-halfWidth*height/width});
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    render();
  }).observe(container);
  return {
    sync(position,target,zoom) {
      syncing = true;
      camera.position.copy(position);
      orbit.target.copy(target);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      orbit.update();
      syncing = false;
      render();
    },
    update(state,time) {
      const [a,b,c,d] = state.corners;
      const positions = geometry.attributes.position;
      for(let row=0; row<=32; row++) {
        for(let col=0; col<=32; col++) {
          const u=col/32, v=row/32;
          const x=THREE.MathUtils.lerp(THREE.MathUtils.lerp(a[0],b[0],u),THREE.MathUtils.lerp(c[0],d[0],u),v);
          const z=THREE.MathUtils.lerp(THREE.MathUtils.lerp(a[1],b[1],u),THREE.MathUtils.lerp(c[1],d[1],u),v);
          const wave=Math.min(0.10,state.rms*0.45)*Math.sin(7*u + 11*v)**2*(0.25+0.75*v);
          positions.setXYZ(row*33+col,x,0.69+wave+state.lift*u*v,z);
        }
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      marker.position.set(d[0],0.83,d[1]);
      marker.visible = time >= 3 && state.retry === 0 && !state.complete;
      for (const [i,{shoulder,arm,palm}] of hands.entries()) {
        const corner = state.corners[i+2];
        palm.position.set(corner[0],0.75+(i?state.lift:0),corner[1]);
        if (state.phase === "Release tension" && i) palm.position.z += 0.22;
        arm.position.copy(shoulder).lerp(palm.position,0.5);
        arm.scale.y = shoulder.distanceTo(palm.position);
        arm.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),palm.position.clone().sub(shoulder).normalize());
      }
      render();
    },
  };
}
