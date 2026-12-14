import {readFile,writeFile} from "node:fs/promises";
import {root,setup,sha256} from "./g1-balance-files.js";
import {compareReplay,conditions,key,parse,reference,serialize,settings} from "./public/robots/balance/protocol.js";
import {damping,velocityResolution} from "./public/robots/balance/observer.js";

const verify=process.argv.includes("--verify");
const table=new URL("sweep.csv",root);
const manifest=new URL("protocol.json",root);
const recorded=verify?parse(await readFile(table,"utf8")):null;
const experiment=await setup();
try{
  const rows=[];
  const baseline=experiment.run(reference,{record:verify}).summary;
  for(const fixture of conditions()){
    const {summary}=experiment.run(fixture,{record:verify});
    if(recorded&&!compareReplay(summary,recorded.get(key(fixture))))throw new Error("Mismatch at "+key(fixture));
    rows.push(summary);
    if(rows.length%128===0)console.log(rows.length,"of",4096);
  }
  const csv=serialize(rows);
  const meta={settings,damping,velocityResolution,baseline,rows:rows.length,sha256:sha256(csv)};
  const json=JSON.stringify(meta,null,2)+"\n";
  if(verify){
    if(await readFile(table,"utf8")!==csv||await readFile(manifest,"utf8")!==json)
      throw new Error("Recomputed files differ from the release");
    console.log("Full traces match every recorded summary and the baseline.");
  }else{
    await writeFile(table,csv);
    await writeFile(manifest,json);
  }
  console.log(JSON.stringify({rows:meta.rows,sha256:meta.sha256}));
}finally{experiment.dispose();}
