import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { deck, parcelHeight } from "./model.js";

const up = new THREE.Vector3(0, 1, 0);

export function createDock(container, label, onOrbit) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.domElement.setAttribute("aria-label", label + " 3D loading dock");
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#142332");
  scene.add(new THREE.HemisphereLight("#e3f2ff", "#49525d", 2.25));
  const key = new THREE.DirectionalLight("#fff3dd", 2.3);
  key.position.set(-4, 8, 5);
  scene.add(key);
  const camera = new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 100);
  camera.position.set(7.3, 7.5, 11);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, 0.9, 0);
  orbit.minZoom = 0.75;
  orbit.maxZoom = 3;
  orbit.update();

  function piece(geometry, color, position, parent = scene) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.76 }));
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }
  const block = (size, color, position, parent) => piece(new THREE.BoxGeometry(...size), color, position, parent);
  block([11.3, 0.2, 5.8], "#334656", [0, -0.12, 0]);
  const grid = new THREE.GridHelper(30, 30, "#30475e", "#233747");
  grid.position.y = -0.225;
  scene.add(grid);
  block([3.75, 0.19, 2.45], "#698291", [-3.48, deck - 0.095, 0]);
  block([3.75, 2.1, 0.14], "#496779", [-3.48, 1.88, -1.225]);
  block([0.14, 2.1, 2.45], "#587183", [-5.38, 1.88, 0]);
  for (const x of [-4.65, -2.36]) {
    const wheel = piece(new THREE.CylinderGeometry(0.39, 0.39, 0.29, 20), "#19232d", [x, 0.38, 1.04]);
    wheel.rotation.x = Math.PI / 2;
  }
  for (const x of [-4.68, -4.13, -3.58]) {
    block([0.47, 0.46, 0.51], "#98734f", [x, deck + parcelHeight / 2, -0.72]);
  }
  block([3.45, 0.2, 1.55], "#3f8193", [3.15, deck - 0.105, 0]);
  for (const x of [1.73, 2.03, 2.33, 2.63, 2.93, 3.23, 3.53, 3.83, 4.13, 4.43, 4.73]) {
    const roller = piece(new THREE.CylinderGeometry(0.105, 0.105, 1.34, 12), "#739ca6", [x, deck - 0.105, 0]);
    roller.rotation.x = Math.PI / 2;
  }
  for (const x of [1.62, 4.55]) {
    block([0.13, deck, 0.14], "#55798d", [x, deck / 2, 0.57]);
    block([0.13, deck, 0.14], "#55798d", [x, deck / 2, -0.57]);
  }
  for (let i = 0; i < 10; i++) {
    const stripe = block([0.22, 0.012, 0.08], "#c3a358", [-4.5 + i, 0, 1.95]);
    stripe.rotation.y = 0.45;
  }

  const robot = new THREE.Group();
  scene.add(robot);
  block([0.55, 0.65, 0.35], "#c8d8df", [0, 1.28, 0], robot);
  block([0.24, 0.29, 0.25], "#6dcfbb", [0, 1.82, 0], robot);
  block([0.42, 0.24, 0.3], "#91a5b2", [0, 0.91, 0], robot);
  for (const x of [-0.145, 0.145]) {
    block([0.14, 0.76, 0.16], "#8298a7", [x, 0.48, 0], robot);
    block([0.19, 0.12, 0.33], "#42586a", [x, 0.065, -0.05], robot);
  }

  const arms = [-1, 1].map(side => ({
    side,
    upper: piece(new THREE.CylinderGeometry(0.065, 0.065, 1, 12), "#b1c9d2", [0, 0, 0]),
    lower: piece(new THREE.CylinderGeometry(0.055, 0.055, 1, 12), "#8da8b4", [0, 0, 0]),
    clamp: block([0.095, 0.13, 0.23], "#70d9c2", [0, 0, 0]),
  }));
  function limb(mesh, from, to) {
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.scale.y = from.distanceTo(to);
    mesh.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize());
  }

  const box = new THREE.Group();
  scene.add(box);
  block([0.59, parcelHeight, 0.53], "#efad64", [0, 0, 0], box);
  block([0.1, 0.009, 0.53], "#ffe3aa", [0, parcelHeight / 2 + 0.004, 0], box);
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.21, 0.248, 48),
    new THREE.MeshBasicMaterial({ color: "#92ffdf", side: THREE.DoubleSide, depthTest: false }));
  marker.rotation.x = -Math.PI / 2;
  marker.renderOrder = 2;
  scene.add(marker);
  const sourceTag = document.createElement("span");
  const destinationTag = document.createElement("span");
  for (const tag of [sourceTag, destinationTag]) { tag.className = "dock-tag"; container.append(tag); }

  let syncing = false;
  function render() {
    renderer.render(scene, camera);
    for (const [tag, x] of [[sourceTag, -3.66], [destinationTag, 3.42]]) {
      const point = new THREE.Vector3(x, 0, 2.37).project(camera);
      tag.style.left = `${(point.x + 1) * 50}%`;
      tag.style.top = `${(1 - point.y) * 50}%`;
    }
  }
  orbit.addEventListener("change", () => {
    if (!syncing) onOrbit({ position: camera.position.clone(), target: orbit.target.clone(), zoom: camera.zoom });
    render();
  });
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    const halfWidth = Math.max(5.85, 3.34 * width / height);
    const halfHeight = halfWidth * height / width;
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  }).observe(container);
  function setTag(tag, value) {
    if (tag.textContent !== value) tag.textContent = value;
  }
  return {
    sync({ position, target, zoom }) {
      syncing = true;
      camera.position.copy(position);
      orbit.target.copy(target);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      orbit.update();
      syncing = false;
      render();
    },
    update(state) {
      box.position.set(...state.box);
      const [x, y, z] = state.grip;
      robot.position.set(x + 0.12, 0, 1.53 + z * 0.2);
      for (const { side, upper, lower, clamp } of arms) {
        const shoulder = new THREE.Vector3(robot.position.x + side * 0.31, 1.51, robot.position.z);
        const elbow = new THREE.Vector3(x + side * 0.43, (1.51 + y) / 2 - 0.13, (robot.position.z + z) / 2);
        const palm = new THREE.Vector3(x + side * 0.32, y - 0.11, z);
        limb(upper, shoulder, elbow);
        limb(lower, elbow, palm);
        clamp.position.copy(palm);
      }
      marker.position.set(-2.65 * state.direction, deck + 0.02, state.target);
      marker.material.color.set(state.observed ? "#85f5ca" : "#f1b56e");
      marker.visible = /Recheck|Reuse|Retry missed/.test(state.phase);
      setTag(sourceTag, state.direction === 1 ? "Truck · pick" : "Truck · place");
      setTag(destinationTag, state.direction === 1 ? "Conveyor · place" : "Conveyor · pick");
      render();
    },
  };
}
