import {readFile,writeFile} from "node:fs/promises";
import {policies,predict} from "./public/lab/feedback/policy.js";
import {createSocket,duration} from "./public/robots/socket/model.js";

const bytes=await readFile(new URL("./public/robots/assets/fr3-socket.mjb",import.meta.url));
const output=new URL("./public/lab/feedback/",import.meta.url);
const mode=process.argv[2];
const rows=[];
async function evaluate(offset,timeMs,controller,correct=null){
  const run=await createSocket(bytes,offset,{timeMs,search:true,continuous:true,correct});
  try{
    run.advanceTo(duration);
    const {depth,lateral,peak,seated,attempt}=run.metrics();
    const {observation,correction}=run.feedback();
    rows.push({timeMs,offset,controller,centroidMm:observation?.centroidMm??null,
      triggerN:observation?.loadN??null,correctionMm:correction,
      seated,depthMm:depth*1000,lateralMm:lateral*1000,peakN:peak,attempt});
  }finally{run.dispose();}
}
if(mode==="train"){
  // The teacher sees the true signed target error. At test time only a contact summary is available.
  for(const timeMs of [10,20,30]){
    for(let i=20;i<=50;i++)for(const sign of [-1,1]){
      const offset=sign*i/10;
      await evaluate(offset,timeMs,"Teacher",()=>-offset);
    }
    console.log(timeMs,"ms teacher complete");
  }
}else if(mode==="continuous"){
  for(const timeMs of [10,20,30]){
    for(let i=-50;i<=50;i++)await evaluate(i/10,timeMs,"Continuous");
    console.log(timeMs,"ms continuous complete");
  }
}else if(mode==="test"||mode==="bias"){
  const weights=JSON.parse(await readFile(new URL("weights.json",output)));
  const bias=mode==="bias" ? .75 : 0;
  for(const timeMs of [15,25]){
    for(let i=205;i<=685;i+=20){
      for(const sign of [-1,1])for(const policy of policies){
        await evaluate(sign*i/100,timeMs,policy,data=>predict(policy,weights,data,bias));
      }
    }
    console.log(timeMs,"ms",mode,"complete");
  }
}else throw new Error("Expected train, continuous, test or bias");
const csv=[Object.keys(rows[0]).join(","),...rows.map(row=>Object.values(row).join(","))];
await writeFile(new URL(mode+".csv",output),csv.join("\n")+"\n");
