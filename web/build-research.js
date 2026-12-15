// Read the same three G1 trials as the verification report. Export only the short
// exit-to-fall intervals. Playback draws the links, never re-scores rounded poses.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {gunzipSync} from "node:zlib";
import {bodyNames} from "./public/robots/g1/surface.js";
import {createSlip} from "./public/robots/slip/model.js";
import {assetName} from "./public/robots/slip/challenge.js";

const output = process.argv[2];
if (!output) throw Error("Pass the destination research folder");
await mkdir(output, {recursive:true});
const asset = name => readFile(new URL("./public/robots/g1/" + name, import.meta.url));
const sha = b => createHash("sha256").update(b).digest("hex");
const records = JSON.parse(await readFile(new URL("../research/aeb8c50/evidence/readings.json", import.meta.url)));
const source = await readFile(new URL("../reports/2026-12-02/evidence/courses.json", import.meta.url));
assert.equal(sha(source), records.sha256["reports/2026-12-02/evidence/courses.json"]);
const {cases, models, policySha256, profiles} = JSON.parse(source);
const policy = await asset("policy.f32");
assert.equal(sha(policy), policySha256);
const weights = new Float32Array(policy.buffer.slice(policy.byteOffset, policy.byteOffset + policy.byteLength));

const layout = {revision:records.revision, courses:{}};
let count = 0;
for (const [key, trace] of Object.entries(records.g1)) {
  const course = cases.find(c => c.id === key);
  const {entry} = profiles.find(p => p.code === trace.profile);
  const filename = assetName(course);
  const bytes = gunzipSync(await asset(filename));
  assert.equal(sha(bytes), models[filename]);
  const run = await createSlip(bytes, weights, true, {...course, ...entry});
  try {
    const {mujoco,model,data} = run;
    const names = bodyNames(mujoco,model);
    layout.names ??= names;
    assert.deepEqual(names, layout.names);
    const size = names.length * 7;
    const poses = new Float32Array(size * trace.pelvisM.length);
    for (const [index, height] of trace.pelvisM.entries()) {
      const ms = trace.exitMs + 2 * index;
      run.advanceTo(ms / 1000);
      const metrics = run.metrics();
      assert.equal(metrics.unstable, false);
      assert.equal(Math.round(metrics.time * 1000), ms);
      assert.equal(data.qpos[2], height, "Height mismatch at " + key + " " + ms);
      assert.equal(Math.round(metrics.exit * 1000), trace.exitMs);
      assert.equal(metrics.fallTime, ms === trace.fallMs ? ms / 1000 : null);
      poses.set(data.xpos, size * index);
      poses.set(data.xquat, size * index + names.length * 3);
      count++;
    }
    const body = Buffer.from(poses.buffer);
    const file = key + ".f32";
    layout.courses[key] = {file, sha256:sha(body), frames:trace.pelvisM.length, end:course.end};
    await writeFile(join(output, file), body);
  } finally { run.dispose(); }
}
await writeFile(join(output, "motion.json"), JSON.stringify(layout) + "\n");
console.log("G1 verified " + count + " post-exit poses against the report");
