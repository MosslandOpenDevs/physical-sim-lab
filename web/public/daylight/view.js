import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { resolution, roomWidth } from "./model.js";
import { roomDepth } from "../solar/model.js";

export function createSection(container, depth, onOrbit) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.domElement.setAttribute("aria-label", container.dataset.label);
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#142331");
  const camera = new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 80);
  // Aimed at the middle of the room, so the shade above the window stays in the picture.
  camera.position.set(10, 10.9, -13);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(0, 1.6, 0);
  orbit.minZoom = 0.75;
  orbit.maxZoom = 2.7;
  orbit.update();
  scene.add(new THREE.HemisphereLight("#dceeff", "#656c78", 2.2));
  const light = new THREE.DirectionalLight("#f6e5ca", 2.4);
  light.position.set(-4, 10, -6);
  scene.add(light);
  function box(size, pos, color) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color }));
    mesh.position.set(...pos);
    scene.add(mesh);
    return mesh;
  }
  box([6.2, 0.22, 8.15], [0, -0.12, 0], "#3c5261");
  box([0.17, 0.67, 8], [-3, 0.32, 0], "#4a6475");
  box([6, 0.77, 0.15], [0, 0.37, 4], "#526c79");
  box([6, 0.50, 0.15], [0, 2.9, 4], "#526c79");
  for (const x of [-2.75, 2.75]) box([0.54, 1.85, 0.15], [x, 1.71, 4], "#526c79");
  for (const x of [-2.44, 0, 2.44]) box([0.06, 1.86, 0.1], [x, 1.71, 4], "#cadcdf");
  box([4.9, 0.06, 0.1], [0, 0.78, 4], "#cadcdf");
  box([6, 0.19, depth], [0, 3.085, 4 + depth / 2], "#5dd4c3");
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(4.88, 1.86),
    new THREE.MeshBasicMaterial({ color: "#7cb9e7", side: THREE.DoubleSide, transparent: true, opacity: 0.13, depthWrite: false }));
  glass.position.set(0, 1.71, 4);
  scene.add(glass);

  const pixels = document.createElement("canvas");
  pixels.width = pixels.height = resolution;
  const ctx = pixels.getContext("2d");
  const tex = new THREE.CanvasTexture(pixels);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth, roomDepth), new THREE.MeshBasicMaterial({ map: tex }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.002;
  scene.add(floor);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: "#f9b548", transparent: true, opacity: 0.44 }));
  scene.add(lines);
  const grid = new THREE.GridHelper(25, 25, "#3b5368", "#2b4052");
  grid.position.y = -0.26;
  scene.add(grid);

  let syncing = false;
  const render = () => renderer.render(scene, camera);
  orbit.addEventListener("change", () => {
    if (!syncing) onOrbit({ position: camera.position.clone(), target: orbit.target.clone(), zoom: camera.zoom });
    render();
  });
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    const halfWidth = Math.max(5.4, 4.4 * width / height);
    const halfHeight = halfWidth * height / width;
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  }).observe(container);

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
    update(room, footprint) {
      const image = ctx.createImageData(resolution, resolution);
      for (let i = 0; i < footprint.mask.length; i++) {
        const row = Math.floor(i / resolution);
        const column = i % resolution;
        const offset = ((resolution - row - 1) * resolution + column) * 4;
        const color = footprint.mask[i] ? [255, 196, 91] : row % 12 === 0 || column % 16 === 0 ? [90, 113, 128] : [65, 85, 99];
        image.data.set([...color, 255], offset);
      }
      ctx.putImageData(image, 0, 0);
      tex.needsUpdate = true;
      const positions = footprint.rays.flatMap(ray => [
        ray.x - room.x - 3, 0.008, ray.z,
        ray.xAtWindow - room.x - 3, ray.yAtWindow - room.y, 4,
      ]);
      lines.geometry.dispose();
      lines.geometry = new THREE.BufferGeometry();
      lines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      render();
    },
  };
}
