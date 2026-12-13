import {readFile,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {courses,createDynamicStairs,duration as stairDuration} from "./public/robots/stairs-dynamics/model.js";
import {createSocket,offsets,duration as socketDuration} from "./public/robots/socket/model.js";

const asset=name=>readFile(new URL(`./public/robots/assets/${name}.mjb`,import.meta.url));
async function measure(run,duration){
  try {run.advanceTo(duration);return run.metrics();} finally {run.dispose();}
}
const stairs=[];
for (const [id,{file,rise}] of Object.entries(courses)){
  const bytes=await asset(file);
  const results=[];
  for(const mode of [false,true]) results.push(await measure(await createDynamicStairs(bytes,mode,rise),stairDuration));
  stairs.push({id,rise,results});
}
const socket=[];
const bytes=await asset("fr3-socket");
for(const offset of offsets) socket.push({offset,...await measure(await createSocket(bytes,offset),socketDuration)});
const out=process.argv[2];
if(out){
  await writeFile(join(out,"robots/stairs-dynamics/sweep.json"),JSON.stringify(stairs,null,2)+"\n");
  await writeFile(join(out,"robots/socket/sweep.json"),JSON.stringify(socket,null,2)+"\n");
} else console.log(JSON.stringify({stairs,socket},null,2));
