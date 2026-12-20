import {readFileSync,writeFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {sha256} from "./g1-balance-files.js";
import {policySha256} from "./public/robots/balance/protocol.js";
import {courses} from "./public/robots/workspace/courses.js";
import {engine,digest} from "./public/robots/workspace/terrain-engine.js";
const dir=new URL("./public/robots/workspace/",import.meta.url);
const model=gunzipSync(readFileSync(new URL("../g1/g1-slip.mjb.gz",dir)));
const weights=readFileSync(new URL("../g1/policy.f32",dir));
if(sha256(model)!==digest||sha256(weights)!==policySha256)throw Error("Unexpected model");
const e=await engine(model,weights.buffer.slice(weights.byteOffset,weights.byteOffset+weights.length));
try{
 if(process.argv.includes("--no-midphase"))e.model.opt.disableflags |= e.mujoco.mjtDisableBit.mjDSBL_MIDPHASE.value;
 const rows=courses.map(c=>{
   const {summary:s}=e.run(c);
   console.log(s.id,s.result,s.x,s.fall,s.hit?.body);
   return s;
 });
 const file=new URL("terrain.json",dir);
 const content=JSON.stringify(rows,null,2)+"\n";
 if(process.argv.includes("--check")){
   if(readFileSync(file,"utf8")!==content)throw Error("Archive mismatch");
 }else writeFileSync(file,content);
}finally{e.dispose();}
