import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const palette = { hvac: "#65acff", return: "#d9adff", exhaust: "#ffb769", pressure: "#55e4c3" };
const sections = [
  { name: "Fire room", x: -5.65, color: "#513a44" },
  { name: "Corridor", x: 0, color: "#324558" },
  { name: "Vestibule", x: 5.65, color: "#235758" },
];

export function createFloorView(container, onOrbit, onSelect, showDoor = false) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.domElement.setAttribute("aria-label", container.dataset.label);
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#111e2b");
  scene.add(new THREE.HemisphereLight("#e8f4ff", "#172530", 2.2));
  const key = new THREE.DirectionalLight("#ebf2fe", 2.4);
  key.position.set(-6, 12, 9);
  scene.add(key);
  const camera = new THREE.OrthographicCamera(-13, 13, 7, -7, 0.1, 100);
  // Aimed so that the exhaust duct at the top and the room names at the bottom both fit.
  const home = { position: new THREE.Vector3(9, 13.3, 17.5), target: new THREE.Vector3(0, 2.1, 0) };
  camera.position.copy(home.position);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.copy(home.target);
  orbit.minZoom = 0.72;
  orbit.maxZoom = 2.2;
  orbit.maxPolarAngle = 1.29;
  orbit.update();

  function box(size, position, color, material) {
    const geometry = new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geometry, material ?? new THREE.MeshStandardMaterial({ color, roughness: 0.78 }));
    mesh.position.fromArray(position);
    scene.add(mesh);
    return mesh;
  }

  box([18.3, 0.28, 7], [0, -0.16, 0], "#263847");
  box([17.4, 2.6, 0.27], [0, 1.3, -3.14], "#314356");
  for (const section of sections) box([5.61, 0.035, 6.35], [section.x, -0.005, 0], section.color);
  for (const x of [-8.55, -2.83, 2.83, 8.55]) {
    box([0.2, 1.5, 5], [x, 0.75, -0.65], "#5a7081");
    box([0.22, 0.18, 1.13], [x, 0.09, 2.4], "#91aeb7");
  }
  const grid = new THREE.GridHelper(40, 40, "#334656", "#213342");
  grid.position.y = -0.315;
  scene.add(grid);

  const detector = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12),
    new THREE.MeshBasicMaterial({ color: "#ff6257" }));
  detector.position.set(-5.8, 2.65, 0.1);
  scene.add(detector);

  const targets = [];
  let focused = false;
  function duct(points, circuit) {
    const material = new THREE.MeshStandardMaterial({ color: palette[circuit], roughness: 0.66 });
    const positions = points.map(point => new THREE.Vector3(...point));
    const path = new THREE.CurvePath();
    for (let i = 1; i < positions.length; i++) {
      const start = positions[i - 1], end = positions[i];
      path.add(new THREE.LineCurve3(start, end));
      const segment = box([0.32, start.distanceTo(end) + 0.16, 0.32], [0, 0, 0], null, material);
      segment.userData.circuit = circuit;
      targets.push(segment);
      segment.position.copy(start).lerp(end, 0.5);
      segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
    }
    const dots = Array.from({ length: Math.ceil(path.getLength() / 1.55) }, () => {
      const mesh = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), undefined, 0.58, palette[circuit], 0.23, 0.17);
      scene.add(mesh);
      return mesh;
    });
    return { path, dots, circuit, material, color: new THREE.Color(palette[circuit]) };
  }

  const hvac = duct([[-8.8, 3.48, -0.85], [0.8, 3.48, -0.85], [0.8, 2.45, -0.85]], "hvac");
  const hvacBranch = duct([[-5.1, 3.48, -0.85], [-5.1, 2.45, -0.85]], "hvac");
  const returnDuct = duct([[0.45, 2.35, 1.8], [0.45, 3.58, 1.8], [-5.1, 3.58, 1.8], [-5.1, 2.35, 1.8]], "return");
  const exhaust = duct([[-6.6, 2.5, -1.55], [-6.6, 4.4, -1.55], [-6.6, 4.4, -4.25]], "exhaust");
  const pressure = duct([[5.8, 3.66, -4.25], [5.8, 3.66, 0.25], [5.8, 2.36, 0.25]], "pressure");

  function damper(position, circuit, yaw = 0) {
    const housing = new THREE.MeshStandardMaterial({ color: palette[circuit], roughness: 0.55 });
    for (const y of [-0.43, 0.43]) box([0.22, 0.09, 0.95], [position[0], position[1] + y, position[2]], null, housing).rotation.y = yaw;
    const blade = box([0.7, 0.63, 0.065], position, "#d4fff5");
    blade.userData.circuit = circuit;
    targets.push(blade);
    return open => { blade.rotation.y = yaw + (1 - open) * Math.PI / 2; };
  }

  const returnBlade = damper([-2.83, 3.58, 1.8], "return");
  const exhaustBlade = damper([-6.6, 4.4, -2.6], "exhaust", Math.PI / 2);
  const pressureBlade = damper([5.8, 3.66, -1.7], "pressure", Math.PI / 2);

  const hinge = new THREE.Group();
  const doorArrows = [];
  if (showDoor) {
    hinge.position.set(2.83, 0, 1.85);
    scene.add(hinge);
    const leaf = box([0.11, 1.95, 1.1], [0, 0.975, 0.55], "#dba766");
    leaf.userData.circuit = "door";
    hinge.add(leaf);
    targets.push(leaf);
    for (const z of [1.85, 2.95]) box([0.16, 2.12, 0.12], [2.83, 1.06, z], "#86a3b6");
    box([0.16, 0.14, 1.23], [2.83, 2.05, 2.4], "#86a3b6");
    for (const y of [0.3, 0.65, 1]) {
      const arrow = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(4.15, y, 2.45), 1, "#7bfedf", 0.25, 0.2);
      scene.add(arrow);
      doorArrows.push(arrow);
    }
  }

  const zoneTags = sections.map(section => {
    const tag = document.createElement("span");
    tag.className = "zone-tag";
    tag.textContent = section.name;
    tag.setAttribute("aria-hidden", "true");
    container.append(tag);
    return { tag, point: new THREE.Vector3(section.x, 0.12, 3.6) };
  });

  function render() {
    renderer.render(scene, camera);
    for (const { tag, point } of zoneTags) {
      const { x, y } = point.clone().project(camera);
      tag.style.left = `${(x + 1) * 50}%`;
      tag.style.top = `${(1 - y) * 50}%`;
    }
  }

  let syncing = false;
  orbit.addEventListener("change", () => {
    if (!syncing) onOrbit({ position: camera.position.clone(), target: orbit.target.clone(), zoom: camera.zoom });
    render();
  });
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    const halfWidth = Math.max(10.9, 6 * width / height);
    const halfHeight = halfWidth * height / width;
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  }).observe(container);

  const ray = new THREE.Raycaster();
  let down;
  renderer.domElement.addEventListener("pointerdown", event => {
    down = [event.clientX, event.clientY];
  });
  renderer.domElement.addEventListener("click", event => {
    if (!down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height,
    ), camera);
    const hit = ray.intersectObjects(targets, false).find(({ point, object }) =>
      !object.material.clippingPlanes || point.z <= 1.8);
    if (hit) onSelect(hit.object.userData.circuit);
  });

  function showFlow(duct, amount, time, selected) {
    duct.material.emissive.copy(duct.color);
    duct.material.emissiveIntensity = duct.circuit === selected ? 0.27 : 0;
    duct.material.color.copy(duct.color).multiplyScalar(Math.abs(amount) > 0.005 ? 0.73 : 0.23);
    const pace = 0.27 * Math.sign(amount);
    duct.dots.forEach((dot, i) => {
      dot.visible = Math.abs(amount) > 0.005;
      if (!dot.visible) return;
      const progress = i / duct.dots.length + time * pace;
      const point = duct.path.getPoint(progress - Math.floor(progress));
      dot.position.set(point.x, point.y + 0.23, point.z);
      dot.setDirection(duct.path.getTangent(progress - Math.floor(progress)).multiplyScalar(Math.sign(amount)));
    });
  }

  return {
    syncCamera({ position, target, zoom }) {
      syncing = true;
      camera.position.copy(position);
      orbit.target.copy(target);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      orbit.update();
      syncing = false;
      render();
    },
    section(enabled) {
      if (focused === enabled) return;
      focused = enabled;
      returnDuct.material.clippingPlanes = enabled ? [new THREE.Plane(new THREE.Vector3(0, 0, -1), 1.8)] : null;
      for (const { tag } of zoneTags) tag.hidden = enabled;
      orbit.maxZoom = enabled ? 7 : 2.2;
      const target = enabled ? new THREE.Vector3(-2.83, 3.58, 1.8) : home.target;
      const position = enabled ? target.clone().add(new THREE.Vector3(8, 6, 12)) : home.position;
      this.syncCamera({ position, target, zoom: enabled ? 6 : 1 });
    },
    update(state, time, selected) {
      showFlow(hvac, state.actual.ahu, time, selected);
      showFlow(hvacBranch, state.actual.ahu, time, selected);
      showFlow(returnDuct, state.returnFlow, time, selected);
      showFlow(exhaust, state.exhaustFlow, time, selected);
      showFlow(pressure, state.supplyFlow, time, selected);
      detector.visible = state.alarm;
      returnBlade(state.actual.return);
      exhaustBlade(state.actual.exhaustDamper);
      pressureBlade(state.actual.vestibuleDamper);
      if (showDoor) {
        hinge.rotation.y = state.doorOpen ? Math.PI / 2 : 0;
        for (const [index, arrow] of doorArrows.entries()) {
          const flow = state.doorFlow;
          arrow.visible = Math.abs(flow) > 0.001 && (state.doorOpen || index === 0);
          arrow.setDirection(new THREE.Vector3(-Math.sign(flow), 0, 0));
          arrow.position.x = 2.83 + Math.sign(flow) * (1.12 + 0.2 * ((time + index * 0.3) % 1));
          arrow.setLength(state.doorOpen ? 2.25 : 1.55, 0.25, 0.18);
        }
      }
      render();
    },
  };
}
