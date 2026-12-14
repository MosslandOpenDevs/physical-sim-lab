import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {heights,rolls,measure,resultCode,toCsv} from "./public/robots/landing/probes.js";

const bytes=await readFile(new URL("./public/robots/assets/go2.mjb",import.meta.url));
const rows=[],counts={};
for(const height of heights){
  for(const roll of rolls){
    const pair=[];
    for(const controller of [0,1]){
      const {summary}=await measure(bytes,height,roll,controller);
      rows.push(summary);
      pair.push(summary);
    }
    const code=resultCode(...pair);
    counts[code]=(counts[code]||0)+1;
  }
  console.log(height,rows.length,counts);
}
const csv=toCsv(rows);
await writeFile(new URL("./public/robots/landing/recovery.csv",import.meta.url),csv);
const hash=data=>createHash("sha256").update(data).digest("hex");
console.log({model:hash(bytes),csv:hash(csv)});
