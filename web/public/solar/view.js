import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { facade, floorHeight, frameHeight, overhangs, rooms, samplesAcross, samplesHigh, westWing } from "./model.js";

const colors = [[30, 63, 88], [57, 129, 151], [242, 188, 86], [240, 139, 51]];

function irradianceColor(irradiance, max) {
  const scale = Math.min(1, irradiance / max) * (colors.length - 1);
  const stop = Math.min(colors.length - 2, Math.floor(scale));
  const rgb = colors[stop].map((from, channel) =>
    Math.round(from + (colors[stop + 1][channel] - from) * (scale - stop)));
  return `rgb(${rgb.join(",")})`;
}

export function createBuildingView(container, withShadow, limit, onRoom, onOrbit) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = withShadow;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute("aria-label", container.dataset.label);
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.OrthographicCamera(-14, 14, 8, -8, 0.1, 125);
  camera.position.set(15, 14, 28);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(-1.1, 2.2, 2.8);
  controls.minZoom = 0.7;
  controls.maxZoom = 2.5;
  controls.maxPolarAngle = 1.49;
  controls.update();

  scene.add(new THREE.HemisphereLight("#f4faff", "#90a5a9", 1.95));
  const sun = new THREE.DirectionalLight("#fff1d5", 2);
  sun.target.position.set(-1, 0, 1);
  sun.castShadow = withShadow;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 70 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.025;
  scene.add(sun, sun.target);

  const solids = [];
  function box(bounds, color) {
    const dimensions = bounds.max.map((max, axis) => max - bounds.min[axis]);
    const center = bounds.max.map((max, axis) => (max + bounds.min[axis]) / 2);
    const geometry = new THREE.BoxGeometry(...dimensions);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    mesh.position.fromArray(center);
    mesh.castShadow = withShadow;
    mesh.receiveShadow = withShadow;
    scene.add(mesh);
    solids.push(mesh);
    return mesh;
  }

  const base = box({ min: [-13.8, -0.37, -6.7], max: [11.5, -0.01, 13.0] }, "#c1d1d3");
  base.castShadow = false;
  const grids = { light: ["#b9cacc", "#d6e0e1"], dark: ["#3b5368", "#2b4052"] };
  for (const [theme, lines] of Object.entries(grids)) {
    grids[theme] = new THREE.GridHelper(62, 62, ...lines);
    grids[theme].position.y = -0.41;
    scene.add(grids[theme]);
  }
  box({ min: [-6, 0, -4], max: [6, frameHeight, facade] }, "#d8e2e1");
  box(westWing, "#8ea6af");
  for (const overhang of overhangs) box(overhang, "#a5b8bd");
  for (const y of [floorHeight, frameHeight]) {
    const seam = box({ min: [-9.31, y - 0.045, 9.505], max: [-6, y + 0.015, 9.511] }, "#738d98");
    seam.castShadow = false;
  }

  const panes = rooms.map(room => {
    const { x, y, width, height } = room.window;
    const frame = box({ min: [x - 0.035, y - 0.035, facade + 0.002],
      max: [x + width + 0.035, y + height + 0.035, facade + 0.022] }, "#385560");
    frame.castShadow = false;
    const canvas = document.createElement("canvas");
    canvas.width = samplesAcross * 16;
    canvas.height = samplesHigh * 16;
    const context = canvas.getContext("2d");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const geometry = new THREE.PlaneGeometry(width, height);
    const pane = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    pane.position.set(x + width / 2, y + height / 2, facade + 0.028);
    pane.userData.room = room.id;
    scene.add(pane);
    const outline = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: "#fcffed" }));
    // An expanded back plate behind the pane gives the selected window a thin visible border.
    outline.position.copy(pane.position);
    outline.position.z -= 0.002;
    outline.scale.set(1.034, 1.085, 1);
    scene.add(outline);
    return { pane, outline, context, texture };
  });

  const render = () => renderer.render(scene, camera);
  function paint() {
    const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    scene.background.set(theme === "dark" ? "#142331" : "#e9f0f2");
    base.material.color.set(theme === "dark" ? "#71889a" : "#c1d1d3");
    for (const [name, grid] of Object.entries(grids)) grid.visible = name === theme;
    render();
  }
  paint();
  window.addEventListener("moss:display", paint);
  let syncing = false;
  controls.addEventListener("change", () => {
    if (!syncing) onOrbit({ position: camera.position.clone(), target: controls.target.clone(), zoom: camera.zoom });
    render();
  });
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    const halfWidth = Math.max(14.2, 8.3 * width / height);
    const halfHeight = halfWidth * height / width;
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  }).observe(container);

  const raycaster = new THREE.Raycaster();
  const hitTargets = [...panes.map(item => item.pane), ...solids];
  let pointerDown;
  renderer.domElement.addEventListener("pointerdown", event => {
    pointerDown = [event.clientX, event.clientY];
  });
  renderer.domElement.addEventListener("click", event => {
    if (!pointerDown || Math.hypot(event.clientX - pointerDown[0], event.clientY - pointerDown[1]) > 5) return;
    const bounds = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(
      2 * (event.clientX - bounds.left) / bounds.width - 1,
      1 - 2 * (event.clientY - bounds.top) / bounds.height,
    ), camera);
    const id = raycaster.intersectObjects(hitTargets, false)[0]?.object.userData.room;
    if (id) onRoom(id);
  });

  return {
    syncCamera({ position, target, zoom }) {
      syncing = true;
      camera.position.copy(position);
      controls.target.copy(target);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      controls.update();
      syncing = false;
      render();
    },
    update(data, step, selected) {
      const direction = data[0].baseline[step].direction;
      sun.position.fromArray(direction).multiplyScalar(31).add(sun.target.position);
      sun.intensity = direction[1] > 0 ? 2.1 : 0;
      data.forEach(({ id, sky, baseline, actual }, index) => {
        const { outline, context, texture } = panes[index];
        const frame = withShadow ? actual[step] : baseline[step];
        if (withShadow) {
          for (let i = 0; i < frame.lit.length; i++) {
            context.fillStyle = irradianceColor(frame.beam * frame.lit[i] + frame.diffuse * sky.pixels[i], limit);
            context.fillRect(i % samplesAcross * 16,
              (samplesHigh - 1 - Math.floor(i / samplesAcross)) * 16, 16, 16);
          }
        } else {
          context.fillStyle = irradianceColor(frame.plane, limit);
          context.fillRect(0, 0, context.canvas.width, context.canvas.height);
        }
        context.fillStyle = "#17344899";
        for (const portion of [0.25, 0.5, 0.75]) {
          context.fillRect(context.canvas.width * portion - 1, 0, 2, context.canvas.height);
        }
        texture.needsUpdate = true;
        outline.visible = id === selected;
      });
      render();
    },
  };
}
