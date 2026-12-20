import {readFile,writeFile} from "node:fs/promises";
import {parse} from "./public/robots/balance/protocol.js";
import {fallMs} from "./public/robots/balance/selection.js";
import {pairs} from "./public/robots/workspace/pairs.js";
const dir=new URL("./public/robots/workspace/",import.meta.url);
const rows=parse(await readFile(new URL("../balance/sweep.csv",dir),"utf8"));
const lines=["duration_ms,direction_deg,impulse_Ns,phase_a_ms,phase_b_ms,fall_a_ms,fall_b_ms,change_in_fall,replay"];
for(const {a,b,change} of pairs(rows)){
  const {durationMs:width,directionDeg:angle,impulseNs:j,phaseMs:phase}=a;
  const url="https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?"+new URLSearchParams({width,angle,j,a:phase});
  lines.push([width,angle,j,phase,b.phaseMs,fallMs(a),fallMs(b),change,url].join(","));
}
await writeFile(new URL("pairs.csv",dir),lines.join("\n")+"\n");
