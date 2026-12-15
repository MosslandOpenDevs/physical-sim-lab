// Time ten incremental builds with one new, uncached controller each.
// No test file is read from or written to the public competition directory.
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,appendFile,cp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {compile} from "./run-landing-grid.js";
import {presets} from "./public/robots/landing-grid/protocol.js";

const root=await mkdtemp(join(tmpdir(),"grid-calibration-"));
const inputs=join(root,"inputs"),seeds=join(root,"seeds");
const times=[];
let check;
try{
  await mkdir(inputs);
  const {board:base}=await compile({dir:inputs,cache:seeds,output:join(root,"baselines")});
  console.log("Baseline records verified",base.fingerprint);
  for(let i=0;i<10;i++){
    // Start with just the three checked baselines every time.
    const cache=join(root,"cache-"+i);
    await cp(seeds,cache,{recursive:true});
    const entry={...presets.reference,name:"Temporary measurement",kp:[30.375+Math.max(0,i-2)/2,34,34]};
    await writeFile(join(inputs,"sample.json"),JSON.stringify(entry));
    const start=performance.now();
    const {board,events}=await compile({dir:inputs,cache,output:join(root,"output-"+i),log:()=>{}});
    const seconds=(performance.now()-start)/1000;
    const row=board.results.find(r=>r.source==="submission");
    assert.equal(row.runs,780);assert.equal(board.fingerprint,base.fingerprint);
    assert.deepEqual(events.map(e=>e.action),["reuse","reuse","reuse","compute"]);
    if(i<3){check??=row.sha256;assert.equal(row.sha256,check);}
    times.push(seconds);
    console.log("Sample",i+1,seconds.toFixed(3),"seconds",row.sha256);
  }
  const sorted=times.slice().sort((a,b)=>a-b);
  const p95=sorted[Math.ceil(.95*times.length)-1];
  console.log("P95 for one new controller (s)",p95.toFixed(3));
  if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,[
    "### Go2 grid calibration",
    "","Each build verified the same three baseline records and computed one new 780-pose table. The first three independent tables had identical SHA-256 hashes.",
    "","- Fingerprint `"+base.fingerprint+"`","- First three tables `"+check+"`",
    "- Build time in seconds · "+times.map(x=>x.toFixed(3)).join(" · "),
    "- P95 · "+p95.toFixed(3)+" seconds (nearest rank over ten builds). Excludes checkout, dependencies and cache transfer.",
    "","Synthetic submissions are discarded.","",
  ].join("\n"));
  assert.ok(p95<=300,"Keep the leaderboard offline until the five-minute budget is met");
}finally{
  await rm(root,{recursive:true,force:true});
}
