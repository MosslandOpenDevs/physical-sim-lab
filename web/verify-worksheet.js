// Offline reviewer for the 45 minute Go2 lesson. Never import submitted code,
// resolve links in the file or infer an identity from a filename.
import {readFile,stat,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {trial} from "./public/robots/landing-grid/trial.js";
import {modelSha256,poses,csv} from "./public/robots/landing-grid/protocol.js";
import {hash} from "./public/robots/landing-grid/integrity.js";
import {defaults,decodeTables,inspectSubmission,worksheet,maxFile} from "./public/classroom/lesson.js";

const robots=new URL("./public/robots/",import.meta.url);
export const tables=()=>decodeTables(name=>readFile(new URL("landing-grid/"+name,robots)));
export async function example(reference){
  const setup={...defaults(),stage:4,rollDeg:31,ms:1742,criterion:"byTime"};
  const answers={prediction:"A",limit:"contact"};
  return worksheet(setup,answers,reference,reference.example.table);
}
export async function verifyPhysics(result){
  const bytes=await readFile(new URL("assets/go2.mjb",robots));
  if(await hash(bytes)!==modelSha256)throw Error("Model hash mismatch");
  const {table,data}=result;
  for(const [index,pose] of poses.entries()){
    const {row}=await trial(bytes,data.controller,pose);
    if(csv([row])!==csv([table.get(index)]))throw Error("Simulation mismatch at data row "+(index+1));
  }
}
async function main(args){
  const source=await tables();
  if(args[0]==="--example"&&args.length===2){
    const sample=await example(source);
    await writeFile(args[1],JSON.stringify(sample,null,2)+"\n",{flag:"wx"});
    return;
  }
  const physics=args[0]==="--physics";
  if(physics)args.shift();
  if(!args.length||args.some(p=>p.startsWith("--")))throw Error(
    "Usage: node web/verify-worksheet.js [--physics] FILE.json [...]");
  for(const [i,file] of args.entries()){
    try{
      const info=await stat(file);
      if(!info.isFile()||info.size>maxFile)throw Error("Expected a worksheet of at most 200 KiB");
      const result=await inspectSubmission(await readFile(file),source);
      if(physics)await verifyPhysics(result);
      const {setting,scores,evidence,answers}=result.data;
      const state=physics?"780 rows re-simulated":result.frozen?"matches published CSV":"structure only, rerun with --physics";
      // Exit 2 prevents treating a self-consistent, unpublished table as a confirmed result.
      if(!physics&&!result.frozen&&!process.exitCode)process.exitCode=2;
      console.log(JSON.stringify({sheet:i+1,state,gain:setting.gain,rule:setting.criterion,
        leader:scores.leaders[setting.criterion],passes:scores.stats[1].passes,p90Ms:scores.stats[1].p90Ms,
        deadline:setting.deadline,onTime:scores.valid,row:evidence.A.row,answers}));
    }catch(err){
      console.error("Sheet #"+(i+1)+" rejected. "+(err.code??err.message));
      process.exitCode=1;
    }
  }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
