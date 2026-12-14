// Read-only replay with the browser's full traces and pose buffers enabled.
import assert from "node:assert/strict";
import {bytes,models,asset} from "./fr3-probe-files.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {parseResults,verify} from "./public/lab/probe/results.js";
import {evaluate} from "./public/lab/probe/policy.js";
import {seeds} from "./public/lab/probe/protocol.js";

const files={2000:"scores.csv",1000:"dt-1000us.csv",500:"dt-500us.csv",250:"dt-250us.csv",seeds:"seeds.csv"};
const key=process.argv[2]??"2000";
assert.ok(Object.hasOwn(files,key),"Choose 2000, 1000, 500, 250 or seeds");
const substeps=key==="seeds"?1:2000/Number(key);
const app=await createProbe(bytes,{substeps});
const rows=parseResults(asset(files[key]).toString());
const max={depthMm:0,tipX:0,tipY:0,peakN:0,marginMm:0,impulseNs:0};
let n=0;
try{
  for(const row of rows){
    const {clearanceMm,timeMs,dxMm,dyMm,controller,seed}=row;
    const weights=seed?{[controller]:[models[controller][seeds.indexOf(seed)]]}:models;
    const {trace,summary,poses}=evaluate(app,{clearanceMm,timeMs,dxMm,dyMm},controller,weights,true);
    verify(row,summary);
    assert.equal(trace.length,2001);
    assert.equal(poses.length,trace.length*app.model.ngeom*12);
    assert.equal(trace.at(-1).seated,row.seated);
    assert.equal(trace.slice(1900).every(s=>s.seated),row.held);
    assert.equal(trace.find(s=>s.forceN>5)?.time??null,row.triggerTime);
    for(const metric of Object.keys(max)){
      max[metric]=Math.max(max[metric],Math.abs(row[metric]-summary[metric]));
    }
    if(++n%500===0)console.log(key,n,"of",rows.length);
  }
}finally{app.dispose();}
assert.equal(n,key==="seeds"?20808:12138);
console.log(JSON.stringify({file:files[key],n,max}));
