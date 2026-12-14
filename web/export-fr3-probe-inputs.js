// Stream one independently replayable control record at a time to the native check.
import {loadFiles} from "./fr3-weights.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {evaluate} from "./public/lab/probe/policy.js";
import {policies as original} from "./public/lab/probe/protocol.js";
import {policies as timed} from "./public/lab/transfer/protocol.js";
import {once} from "node:events";

const clocked=process.argv.includes("--transfer");
const {bytes,models}=loadFiles(clocked?"transfer":"probe");
const settings=clocked?[[.25,-.25,.375,13],[3.25,-2.75,.375,23],[-1.75,2.25,.75,13],[-3.75,3.75,.75,23]]:
  [[0,0,.25,15],[-3,1.5,.25,25],[2,0,.5,15],[-2.5,-3,1,25]];
for(const substeps of clocked?[1,2,4,8]:[1]){
  const probe=await createProbe(bytes,{substeps});
  try{
    for(const [dxMm,dyMm,clearanceMm,timeMs] of settings){
      const fixture={dxMm,dyMm,clearanceMm,timeMs};
      for(const controller of clocked?timed:original){
        const trial=evaluate(probe,fixture,controller,models,true,true,clocked);
        const {trace,inputs,summary,focus,tare}=trial;
        const line={fixture,controller,inputs,summary,focus,tare,substeps,clocked,
          q:trace.map(s=>s.q),wrench:trace.map(s=>s.wrench),tip:trace.map(s=>s.tip)};
        if(clocked)line.joints=trace.map(s=>s.joints);
        if(!process.stdout.write(JSON.stringify(line)+"\n"))await once(process.stdout,"drain");
      }
    }
  }finally{probe.dispose();}
}
