import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createRehearsal, demos } from "./public/robots/physics.js";

const revision = "526cc497b73413ecd990200b926be9357c6e6b26";
const round = value => Number(value.toFixed(4));

export async function evaluate(controllers = {}) {
  const results = [];
  const modelHashes = {};
  for (const [task,spec] of Object.entries(demos)) {
    const bytes = await readFile(new URL("./public/robots/assets/"+spec.robot+".mjb",import.meta.url));
    modelHashes[spec.robot] ??= createHash("sha256").update(bytes).digest("hex");
    const trial = await createRehearsal(bytes,task,{controller:controllers[task]});
    try {
      let minimumHeight = Infinity;
      let firstContact = null;
      let last;
      const sampleCount = Math.round(spec.duration / 0.01);
      for (let index = 0; index <= sampleCount; index++) {
        trial.advanceTo(index * 0.01);
        last = trial.observe();
        minimumHeight = Math.min(minimumHeight,last.height);
        if (firstContact === null && last.support > 0) firstContact = round(last.elapsed);
      }
      const metrics = spec.robot === "go2"
        ? { minimumBodyHeightM:round(minimumHeight), finalBodyHeightM:round(last.height),
          firstFootContactS:firstContact, finalFootContacts:last.support }
        : { parcelDisplacementM:round(last.displacement), robotParcelContact:last.struck };
      results.push({task,robot:spec.robot,durationS:spec.duration,
        controller:controllers[task]?"custom":"reference",metrics});
    } finally { trial.dispose(); }
  }
  return { schemaVersion:1, menagerieRevision:revision, engine:"MuJoCo 4.1.0 WASM",
    timestepS:0.002, sampleIntervalS:0.01, modelHashes, results };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [controllerPath,outputPath] = process.argv.slice(2);
  const controllers = controllerPath ? (await import(pathToFileURL(resolve(controllerPath)).href)).default : {};
  const serialized = JSON.stringify(await evaluate(controllers), null, 2) + "\n";
  if (outputPath) await writeFile(outputPath,serialized);
  else process.stdout.write(serialized);
}
