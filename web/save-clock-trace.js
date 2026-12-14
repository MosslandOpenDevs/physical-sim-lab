// Save frame data from the observed Node run so readers with other JS
// runtimes can still compare exactly the two results reported in the study.
import {writeFileSync} from "node:fs";
import {reproduce,example,clockFile} from "./verify-clocks.js";
import {reference,diagnose} from "./public/robots/foothold/clocks/exception.js";
import {data} from "./verify-clocks.js";
import {sha} from "./fr3-weights.js";
import {label} from "./public/robots/foothold/physics.js";
import assert from "node:assert/strict";

const native=example();
const [entry]=(await reproduce(reference)).entries;
const difference=diagnose(data,native,entry);
const frames=entry.trace.map(f=>{
  const {flags}=label({...f,firstS:f.time<entry.summary.firstS?-1:entry.summary.firstS,heightM:f.center[2],triangleM2:f.area});
  return [f.center,f.quat.slice(8),f.area,f.slideM,flags,...f.command,...f.torque,f.points,f.normalN];
});
const {site,draw,mode,physicsUs,feedbackUs,sourceSha256,modelSha256,historySha256,columns}=native;
const result={study:native.study,node:process.versions.node,site,draw,mode,physicsUs,feedbackUs,sourceSha256,
  modelSha256,historySha256,columns,summary:entry.summary,windows:entry.windows,frames};
const raw=Buffer.from(JSON.stringify(result)+"\n");
if(process.argv.includes("--verify"))assert.equal(sha(raw),sha(clockFile("trace-node.json")));
else writeFileSync(new URL("./public/robots/foothold/clocks/data/trace-node.json",import.meta.url),raw);
console.log(JSON.stringify({node:result.node,bytes:raw.length,sha256:sha(raw),different:difference.count,
  peakUm:difference.peak,finalMask:entry.summary.flags}));
