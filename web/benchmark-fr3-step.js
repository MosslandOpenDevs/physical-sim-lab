import {cpus} from "node:os";
import {asset,manifest} from "./fr3-step-files.js";
import {benchmark} from "./public/lab/step/benchmark.js";
import {evaluationFixtures,seeds} from "./public/lab/step/protocol.js";
const seed=Number(process.argv[2]||seeds[0]);
if(!seeds.includes(seed))throw new Error("Expected 1731, 17 or 37");
const parameters={};
for(const [key,group] of Object.entries(manifest.models)){
  const entry=group.find(t=>t.seed===seed);
  const bytes=asset(entry.file,entry.sha256);
  parameters[key]=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
}
const fixtures=evaluationFixtures();
const info=JSON.parse(asset("evaluation.json"));
const raw=asset("evaluation.bin",info.files["evaluation.bin"]);
const packets=fixtures.map((fixture,i)=>Float32Array.from({length:151},
  (_,j)=>j===150?fixture.clearanceMm:raw.readFloatLE((i*150+j)*4)));
const result=await benchmark(parameters,manifest,packets);
console.log(JSON.stringify({environment:{platform:process.platform,arch:process.arch,node:process.version,cpu:cpus()[0].model},
  seed,scenario:"clean",...result},null,2));
