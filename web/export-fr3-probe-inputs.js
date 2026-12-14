// Stream one independently replayable control record at a time to the native check.
import {bytes,models} from "./fr3-probe-files.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {evaluate} from "./public/lab/probe/policy.js";
import {once} from "node:events";

const probe=await createProbe(bytes);
try{
  for(const [dxMm,dyMm,clearanceMm,timeMs] of [[0,0,.25,15],[-3,1.5,.25,25],[2,0,.5,15],[-2.5,-3,1,25]]){
    const fixture={dxMm,dyMm,clearanceMm,timeMs};
    for(const controller of ["Straight","Snapshot","Dwell","Axial","Sweep","Ridge","Oracle"]){
      const {trace,inputs,summary,focus,tare}=evaluate(probe,fixture,controller,models,true,true);
      const line={fixture,controller,inputs,summary,focus,tare,
        q:trace.map(s=>s.q),wrench:trace.map(s=>s.wrench),tip:trace.map(s=>s.tip)};
      if(!process.stdout.write(JSON.stringify(line)+"\n"))await once(process.stdout,"drain");
    }
  }
}finally{probe.dispose();}
