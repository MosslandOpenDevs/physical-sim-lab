import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createView(container, experiment) {
  const { mujoco, model, observed } = experiment;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute("aria-label", "3D rack cable fixture");
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#121f2c");
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
  camera.up.set(0, 0, 1);
  camera.position.set(-2.18, -2.9, 2.05);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(-0.09, -0.03, 0.42);
  controls.minDistance = 0.9;
  controls.maxDistance = 8;
  controls.update();

  scene.add(new THREE.HemisphereLight("#eef6ff", "#7d8794", 2.1));
  const key = new THREE.DirectionalLight("#fff0db", 2.85);
  key.position.set(-2, -3, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.015;
  scene.add(key);
  const floor = new THREE.GridHelper(12, 36, "#3b5365", "#263746");
  floor.rotation.x = Math.PI / 2;
  floor.position.z = -0.013;
  scene.add(floor);

  const types = mujoco.mjtGeom;
  const meshes = Array.from({ length: model.ngeom }, (_, index) => {
    const sizes = model.geom_size;
    const sizeIndex = 3 * index;
    const [x, y, z] = sizes.subarray(sizeIndex, sizeIndex + 3);
    const type = model.geom_type[index];
    let geometry;
    if (type === types.mjGEOM_BOX.value) {
      geometry = new THREE.BoxGeometry(2 * x, 2 * y, 2 * z);
    } else if (type === types.mjGEOM_CAPSULE.value) {
      geometry = new THREE.CapsuleGeometry(x, 2 * y, 6, 12);
      geometry.rotateX(Math.PI / 2);
    } else {
      throw new Error(`Unsupported geometry type ${type} in the cable model`);
    }
    const [r, g, b] = model.geom_rgba.subarray(4 * index, 4 * index + 3);
    const color = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.74 }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });

  const render = () => renderer.render(scene, camera);
  controls.addEventListener("change", render);
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  }).observe(container);

  const rotation = new THREE.Matrix4();
  return () => {
    experiment.observe();
    const positions = observed.geom_xpos;
    const matrices = observed.geom_xmat;
    meshes.forEach((mesh, index) => {
      mesh.position.fromArray(positions, 3 * index);
      const m = 9 * index;
      rotation.set(
        matrices[m], matrices[m + 1], matrices[m + 2], 0,
        matrices[m + 3], matrices[m + 4], matrices[m + 5], 0,
        matrices[m + 6], matrices[m + 7], matrices[m + 8], 0,
        0, 0, 0, 1,
      );
      mesh.quaternion.setFromRotationMatrix(rotation);
    });
    render();
  };
}
