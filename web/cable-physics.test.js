import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createExperiment } from "./public/cable-physics.js";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("the browser runs the selected controls on the measured timeline", async () => {
  const [xml, csv, report] = await Promise.all([
    read("../scenes/rack-cable-cases/interactive.xml"),
    read("../results/rack-cable-sweep.csv"),
    read("../results/rack-cable-comparison.json").then(JSON.parse),
  ]);
  const experiment = await createExperiment(xml, {
    setupSeconds: report.interactive_setup_s,
    insertionSeconds: report.duration_after_insert_command_s,
    timestep: report.timestep_s,
  });
  try {
    const { mujoco, model, observed } = experiment;
    const geom = name => mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM.value, name);
    const plug = 3 * geom("Plug");
    const mouth = 3 * geom("BoreNear");
    const plugDepth = () => 1000 * (
      observed.geom_xpos[plug] + model.geom_size[plug]
      - observed.geom_xpos[mouth] + model.geom_size[mouth]
    );
    const cases = [[0, 0], [30, 0], [0, -130], [20, 0], [-15, 20], [0, 0]];
    const rows = csv.trimEnd().split("\n").slice(1).map(row => row.split(","));
    for (const [offset, slack] of cases) {
      const row = rows.find(row => Number(row[0]) === offset && Number(row[1]) === slack);
      experiment.reset({ offset, slack });
      experiment.observe();
      const parked = plugDepth();
      experiment.advanceTo(report.interactive_setup_s);
      experiment.observe();
      assert.ok(Math.abs(plugDepth() - parked) < 2, "the plug stays parked during setup");
      experiment.advanceTo(report.interactive_setup_s + report.duration_after_insert_command_s);
      experiment.observe();
      const depth = Math.max(0, plugDepth());
      assert.ok(experiment.complete);
      assert.ok(Math.abs(depth - Number(row[3])) < 0.1,
        `Offset ${offset}, slack ${slack}: expected ${row[3]} mm, got ${depth} mm`);
    }
  } finally {
    experiment.dispose();
  }
});

test("the cutaway locates the first wall or backstop contact on its recorded step", async () => {
  const experiment = await createExperiment(await read("../scenes/rack-cable-cases/interactive.xml"), {
    setupSeconds: 0.8,
    insertionSeconds: 4,
    timestep: 0.001,
  });
  try {
    const csv = await read("../results/rack-cable-sweep.csv");
    const rows = csv.trimEnd().split("\n").slice(1).map(row => row.split(","));
    for (const [offset, face, expectedX] of [[15, "backstop", 0.285], [20, "near wall", 0.150]]) {
      const row = rows.find(row => Number(row[0]) === offset && Number(row[1]) === 0);
      const contactTime = 0.8 + Number(row[face === "backstop" ? 10 : 9]);
      experiment.reset({ offset, slack: 0 });
      experiment.advanceTo(contactTime - 0.001);
      assert.deepEqual(experiment.plugContacts(), []);
      experiment.advanceTo(contactTime);
      const hits = experiment.plugContacts();
      assert.ok(hits.length > 0);
      for (const hit of hits) {
        assert.equal(hit.face, face);
        assert.equal(hit.point.length, 3);
        assert.ok(hit.point.every(Number.isFinite));
        assert.ok(Math.abs(hit.point[0] - expectedX) < 0.001);
      }
    }
    experiment.reset({ offset: 0, slack: -130 });
    experiment.advanceTo(4.8);
    assert.deepEqual(experiment.plugContacts(), []);
  } finally {
    experiment.dispose();
  }
});
