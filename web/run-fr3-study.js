import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {createSocket,duration} from "./public/robots/socket/model.js";

const bytes=await readFile(new URL("./public/robots/assets/fr3-socket.mjb",import.meta.url));
const rows=[];
for(const timeMs of [10,20,30]){
  for(let i=-50;i<=50;i++){
    for (const search of [false,true]){
      const offset=i/10;
      const run=await createSocket(bytes,offset,{timeMs,search});
      try {
        run.advanceTo(duration);
        const {depth,lateral,peak,contactTime,peakTime,seated,attempt}=run.metrics();
        const state=seated?"Seated":depth>=.024?"Outside tolerance":
          depth<.003&&contactTime!==null?"Blocked":"Partial";
        rows.push({timeMs,offset,controller:search?"Search":"Direct",state,depthMm:depth*1000,
          lateralMm:lateral*1000,peakN:peak,contactTime,peakTime,attempt});
      } finally {run.dispose();}
    }
  }
  console.log("Completed",timeMs,"ms");
}
const report={version:1,engine:"MuJoCo WASM 4.1.0",stepSeconds:.002,duration,
  modelSha256:createHash("sha256").update(bytes).digest("hex"),rows};
const directory=new URL("./public/lab/",import.meta.url);
await writeFile(new URL("study.json",directory),JSON.stringify(report)+"\n");
const csv=[Object.keys(rows[0]).join(","),...rows.map(row=>Object.values(row).join(","))];
await writeFile(new URL("study.csv",directory),csv.join("\n")+"\n");
