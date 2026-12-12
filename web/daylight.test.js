import assert from "node:assert/strict";
import { test } from "node:test";
import { rooms } from "./public/solar/model.js";
import { compareDesign, floorFootprint } from "./public/daylight/model.js";

test("direct rays pass through the window and stop contributing when blocked", () => {
  const room = rooms.find(({ id }) => id === "1E");
  const direct = floorFootprint(room, [0, 1, 1], []);
  assert.ok(Math.abs(direct.area - 4.9 * 1.86) < 0.55);
  assert.equal(floorFootprint(room, [0, -1, 1], []).area, 0);
  const screen = { min: [0, 0, 4.1], max: [6, 5, 4.2] };
  assert.equal(floorFootprint(room, [0, 1, 1], [screen]).area, 0);
});

test("a deeper overhang reduces the example floor footprint and cooling peak", () => {
  const results = [0.25, 0.70].map(depth => {
    const design = compareDesign(depth);
    const room = design.rooms.find(({ id }) => id === "1E");
    const area = floorFootprint(room, room.actual[168].direction, design.obstructions).area;
    return [area.toFixed(2), room.daily[1].peak.toFixed(2), room.daily[1].peakMinute];
  });
  assert.deepEqual(results, [["1.62", "2.21", 840], ["0.00", "1.50", 910]]);
});
