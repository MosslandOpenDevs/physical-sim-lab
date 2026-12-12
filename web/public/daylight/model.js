import { facade, overhangs, roomDepth, rayBlocked, simulateDay, westWing } from "../solar/model.js";

export const resolution = 96;
export const roomWidth = 6;
export const designs = [0.25, 0.70];

export function compareDesign(depth) {
  const shades = overhangs.map(({ min, max }) => ({ min, max: [max[0], max[1], facade + depth] }));
  const obstructions = [westWing, ...shades];
  return { depth, obstructions, rooms: simulateDay(obstructions) };
}

export function floorFootprint(room, direction, obstructions) {
  const mask = new Uint8Array(resolution ** 2);
  const rays = [];
  const [east, up, south] = direction;
  if (up <= 0 || south <= 0) return { mask, area: 0, rays };
  const { window } = room;
  let lit = 0;
  for (let row = 0; row < resolution; row++) {
    const z = facade - roomDepth * (row + 0.5) / resolution;
    const travel = (facade - z) / south;
    const yAtWindow = room.y + travel * up;
    if (yAtWindow < window.y || yAtWindow > window.y + window.height) continue;
    for (let column = 0; column < resolution; column++) {
      const x = room.x + roomWidth * (column + 0.5) / resolution;
      const xAtWindow = x + travel * east;
      if (xAtWindow < window.x || xAtWindow > window.x + window.width
          || rayBlocked([xAtWindow, yAtWindow, facade + 0.001], direction, obstructions)) continue;
      mask[row * resolution + column] = 1;
      lit++;
      if (row % 3 === 0 && column % 13 === 0) rays.push({ x, z, xAtWindow, yAtWindow });
    }
  }
  return { mask, area: lit * roomWidth * roomDepth / mask.length, rays };
}
