const radians = Math.PI / 180;
const circ = 2 * Math.PI;

export const minutesPerStep = 5;
export const samplesAcross = 16;
export const samplesHigh = 8;
export const setpointC = 26;
export const roomDepth = 8;
export const facade = 4;
export const floorHeight = 3.2;
export const frameHeight = 2 * floorHeight;
export const westWing = { min: [-9.3, 0, -4], max: [-6, 6.55, 9.5] };
export const overhangs = [
  { min: [-6, 2.99, facade], max: [6, 3.18, 4.43] },
  { min: [-6, 6.20, facade], max: [6, 6.39, 4.68] },
];
export const blockers = [westWing, ...overhangs];

export const rooms = ["2W", "2E", "1W", "1E"].map(id => {
  const east = id.endsWith("E");
  const upper = id.startsWith("2");
  const x = east ? 0 : -6;
  const y = upper ? floorHeight : 0;
  return {
    id, x, y, name: `Level ${id[0]} · ${east ? "East" : "West"}`,
    area: 6 * roomDepth, envelopeWPerK: upper ? 126 : 92,
    window: { x: x + 0.55, y: y + 0.78, width: 4.9, height: 1.86, shgc: 0.52 },
  };
});

// East, up and south in the 3D scene. July 21 (day 202), Seoul, Korea Standard Time.
export function solarDirection(minute, dayOfYear = 202, latDeg = 37.57, lonDeg = 126.98) {
  const g = circ / 365 * (dayOfYear - 1 + (minute / 60 - 12) / 24);
  const equationOfTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const declination = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
    - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const latitude = latDeg * radians;
  const hourAngle = ((minute + equationOfTime + 4 * (lonDeg - 135)) / 4 - 180) * radians;
  const cosDecl = Math.cos(declination);
  return [
    -cosDecl * Math.sin(hourAngle),
    Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * cosDecl * Math.cos(hourAngle),
    Math.sin(latitude) * cosDecl * Math.cos(hourAngle) - Math.cos(latitude) * Math.sin(declination),
  ];
}

export function rayBlocked(origin, direction, obstructions) {
  return obstructions.some(({ min, max }) => {
    let entry = 0.00001;
    let exit = Infinity;
    for (let axis = 0; axis < 3; axis++) {
      const speed = direction[axis];
      if (Math.abs(speed) < 1e-10) {
        if (origin[axis] < min[axis] || origin[axis] > max[axis]) return false;
        continue;
      }
      const a = (min[axis] - origin[axis]) / speed;
      const b = (max[axis] - origin[axis]) / speed;
      entry = Math.max(entry, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (entry > exit) return false;
    }
    return true;
  });
}

function windowPoints(window) {
  return Array.from({ length: samplesAcross * samplesHigh }, (_, index) => [
    window.x + (index % samplesAcross + 0.5) * window.width / samplesAcross,
    window.y + (Math.floor(index / samplesAcross) + 0.5) * window.height / samplesHigh,
    facade + 0.001,
  ]);
}

function skySamples() {
  const count = 64;
  return Array.from({ length: count }, (_, index) => {
    const y = (index + 0.5) / count;
    const phi = Math.PI * ((index * 0.61803398875) % 1);
    const radius = Math.sqrt(1 - y * y);
    return [radius * Math.cos(phi), y, radius * Math.sin(phi)];
  });
}

function visibleSky(points, obstructions) {
  const rays = skySamples();
  const total = rays.reduce((sum, direction) => sum + direction[2], 0);
  return points.map(point => rays.reduce((sum, direction) =>
    sum + (rayBlocked(point, direction, obstructions) ? 0 : direction[2]), 0) / total);
}

function irradiance(points, sky, direction, beam, diffuse, obstructions) {
  const lit = new Uint8Array(points.length);
  let directSamples = 0;
  if (beam > 0) {
    for (let i = 0; i < points.length; i++) {
      lit[i] = rayBlocked(points[i], direction, obstructions) ? 0 : 1;
      directSamples += lit[i];
    }
  }
  const visible = directSamples / points.length;
  return { lit, visible, plane: beam * visible + diffuse * sky.mean };
}

function withCooling(frames, room) {
  const hours = minutesPerStep / 60;
  const tauHours = 2;
  const keep = Math.exp(-hours / tauHours);
  const absorbed = frame => 0.55 * frame.heatW;
  const after = (energy, frame) => energy * keep + absorbed(frame) * tauHours * (1 - keep);
  // Steady daily cycling gives both cases consistent overnight stored heat.
  let energy = frames.reduce(after, 0) / (1 - Math.exp(-24 / tauHours));
  return frames.map(frame => {
    const next = after(energy, frame);
    const release = absorbed(frame) + (energy - next) / hours;
    energy = next;
    const internalW = room.area * (frame.minute >= 480 && frame.minute < 1080 ? 12 : 1.3);
    const envelopeW = room.envelopeWPerK * (frame.outside - setpointC);
    const load = Math.max(0, internalW + envelopeW + 0.45 * frame.heatW + release) / 1000;
    return { ...frame, load };
  });
}

function summarize(frames) {
  const hours = minutesPerStep / 60;
  const peak = frames.reduce((highest, frame) => frame.load > highest.load ? frame : highest);
  return {
    solar: frames.reduce((sum, frame) => sum + frame.plane, 0) * hours / 1000,
    cooling: frames.reduce((sum, frame) => sum + frame.load, 0) * hours,
    peak: peak.load, peakMinute: peak.minute,
  };
}

export function simulateDay(obstructions = blockers) {
  const weather = Array.from({ length: 1440 / minutesPerStep }, (_, index) => {
    const minute = index * minutesPerStep;
    const direction = solarDirection(minute);
    const elevation = Math.max(0, direction[1]);
    const beam = 840 * elevation ** 0.3 * Math.max(0, direction[2]);
    const diffuse = 0.5 * 125 * elevation ** 0.6;
    const outside = 27.5 + 6.25 * Math.cos(circ * (minute / 60 - 15.5) / 24);
    return { minute, direction, beam, diffuse, outside };
  });

  return rooms.map(room => {
    const points = windowPoints(room.window);
    const skyPixels = visibleSky(points, obstructions);
    const sky = { pixels: skyPixels, mean: skyPixels.reduce((a, b) => a + b) / points.length };
    const glassArea = room.window.width * room.window.height;
    const unshaded = [];
    const shaded = [];
    for (const frame of weather) {
      const { direction, beam, diffuse } = frame;
      const unobstructed = beam + diffuse;
      const ray = irradiance(points, sky, direction, beam, diffuse, obstructions);
      unshaded.push({ ...frame, plane: unobstructed, heatW: unobstructed * glassArea * room.window.shgc });
      shaded.push({ ...frame, ...ray, heatW: ray.plane * glassArea * room.window.shgc });
    }
    const baseline = withCooling(unshaded, room);
    const actual = withCooling(shaded, room);
    return { ...room, sky, baseline, actual, daily: [summarize(baseline), summarize(actual)] };
  });
}
