import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {folder,models,bytes,asset,manifest} from "./fr3-probe-files.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {evaluate,motion} from "./public/lab/probe/policy.js";
import {evaluationFixtures,policies,learned,seeds} from "./public/lab/probe/protocol.js";

for(const [name,hash] of Object.entries(manifest.inputs))asset(name,hash);
const substeps=Number(process.argv.find(arg=>arg.startsWith("--substeps="))?.split("=")[1]??1);
const probe=await createProbe(bytes,{substeps});
const fixtures=evaluationFixtures();
const single=process.argv.includes("--seeds");
if(single&&substeps!==1)throw new Error("Run seed comparisons at the reference step");
const rows=[];
try{
  for(const [i,fixture] of fixtures.entries()){
    let first=null;
    const observations={};
    for(const controller of single?learned:policies){
      for(const seed of single?seeds:[null]){
        const weights=single?{[controller]:[models[controller][seeds.indexOf(seed)]]}:models;
        const {summary,window}=evaluate(probe,fixture,controller,weights);
        const mode=motion(controller);
        if(first)assert.deepEqual(window[0]??null,first);
        first=window[0]??null;
        if(observations[mode])assert.deepEqual(window,observations[mode]);
        observations[mode]=window;
        assert.ok(!summary.triggerTime||window.length===25);
        for(const value of Object.values(summary))if(typeof value==="number")assert.ok(Number.isFinite(value));
        rows.push({...fixture,controller,...(single?{seed}:{}),...summary});
      }
    }
    if((i+1)%17===0)console.log(i+1,"/",fixtures.length,"fixtures",rows.length,"runs");
  }
}finally{probe.dispose();}
const name=single?"seeds.csv":substeps===1?"scores.csv":"dt-"+(2000/substeps)+"us.csv";
const content=[Object.keys(rows[0]).join(","),...rows.map(r=>Object.values(r).join(",")),""].join("\n");
writeFileSync(new URL(name,folder),content);
for(const controller of single?learned:policies){
  const group=rows.filter(r=>r.controller===controller);
  console.log(controller,"held",group.filter(r=>r.held).length,"of",group.length);
}
