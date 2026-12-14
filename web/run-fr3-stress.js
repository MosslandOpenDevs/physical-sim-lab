import {readFile,writeFile} from "node:fs/promises";
import {createSocket,duration} from "./public/robots/socket/model.js";
import {policies,predict} from "./public/lab/feedback/policy.js";
import {tilts,frictionLevels,times,offsets,summarizeTrace,aggregate} from "./public/lab/stress/metrics.js";

const lab=new URL("./public/lab/",import.meta.url);
const bytes=await readFile(new URL("../robots/assets/fr3-socket.mjb",lab));
const replica=process.argv[2]==="--seed";
const seed=replica?Number(process.argv[3]):1731;
if(replica&&(!Number.isInteger(seed)||seed<0||seed===1731))throw new Error("Choose a new training seed");
const file=replica?"seeds/flow-"+seed+".json":"feedback/weights.json";
const weights=JSON.parse(await readFile(new URL(file,lab)));
if(weights.seed!==seed)throw new Error("Weight seed mismatch");
const controllers=replica?["Flow"]:policies;
const replication=[];
const levels=!replica&&process.argv.length>2?[Number(process.argv[2])]:frictionLevels;
for(const friction of levels){
  if(!frictionLevels.includes(friction))throw new Error("Choose 0.15, 0.5 or 1");
  const rows=[];
  for(const tiltDeg of tilts){
    for(const timeMs of times){
      for(const offset of offsets){
        for(const controller of controllers){
          const correct=data=>predict(controller,weights,data);
          const run=await createSocket(bytes,offset,{timeMs,search:true,continuous:true,record:true,correct,tiltDeg,friction});
          try{
            run.advanceTo(duration);
            const {depth,lateral,peak,seated,attempt}=run.metrics();
            const {observation,correction}=run.feedback();
            const result={friction,tiltDeg,timeMs,offset,controller,centroidMm:observation?.centroidMm??null,
              triggerN:observation?.loadN??null,correctionMm:correction,seated,depthMm:depth*1000,
              lateralMm:lateral*1000,peakN:peak,attempt,...summarizeTrace(run.trace)};
            if(![result.depthMm,result.lateralMm,peak,result.impulseNs].every(Number.isFinite)){
              throw new Error("Non-finite result at "+JSON.stringify({friction,tiltDeg,timeMs,offset,controller}));
            }
            rows.push(result);
          }finally{run.dispose();}
        }
      }
      console.log({friction,tiltDeg,timeMs,rows:rows.length});
    }
  }
  if(replica)replication.push(...rows);
  else await save("stress/sweep-"+Math.round(friction*100)+".csv",rows);
}
if(replica)await save("seeds/flow-"+seed+".csv",replication);

async function save(path,rows){
  const csv=[Object.keys(rows[0]).join(","),...rows.map(row=>Object.values(row).join(","))];
  await writeFile(new URL(path,lab),csv.join("\n")+"\n");
  for(const policy of controllers)console.log(policy,aggregate(rows.filter(r=>r.controller===policy)));
}
