import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {loadFiles} from "./fr3-weights.js";
import {createProbe} from "./public/lab/probe/physics.js";
import {evaluate,motion} from "./public/lab/probe/policy.js";
import * as original from "./public/lab/probe/protocol.js";
import * as timed from "./public/lab/transfer/protocol.js";

const clocked=process.argv.includes("--transfer");
const {folder,models,bytes,asset,manifest}=loadFiles(clocked?"transfer":"probe");
const {evaluationFixtures,policies,learned,seeds,offsets}=clocked?timed:original;
for(const [name,hash] of Object.entries(manifest.inputs))asset(name,hash);
const primary=clocked?8:1;
const substeps=Number(process.argv.find(arg=>arg.startsWith("--substeps="))?.split("=")[1]??primary);
const probe=await createProbe(bytes,{substeps});
const fixtures=evaluationFixtures();
const single=process.argv.includes("--seeds");
if(single&&substeps!==primary)throw new Error("Run seed comparisons at the primary step");
const rows=[];
try{
  for(const [i,fixture] of fixtures.entries()){
    let first=null;
    const observations={};
    for(const controller of single?learned:policies){
      for(const seed of single?seeds:[null]){
        const weights=single?{[controller]:[models[controller][seeds.indexOf(seed)]]}:models;
        const {summary,window}=evaluate(probe,fixture,controller,weights,false,false,clocked);
        const mode=clocked?"probe":motion(controller);
        if(first)assert.deepEqual(window[0]??null,first);
        first=window[0]??null;
        if(observations[mode])assert.deepEqual(window,observations[mode]);
        observations[mode]=window;
        assert.ok(!summary.triggerTime||window.length===25);
        for(const value of Object.values(summary))if(typeof value==="number")assert.ok(Number.isFinite(value));
        rows.push({...fixture,controller,...(single?{seed}:{}),...summary});
      }
    }
    if((i+1)%offsets.length===0)console.log(i+1,"/",fixtures.length,"fixtures",rows.length,"runs");
  }
}finally{probe.dispose();}
const name=single?"seeds.csv":substeps===1?"scores.csv":"dt-"+(2000/substeps)+"us.csv";
const content=[Object.keys(rows[0]).join(","),...rows.map(r=>Object.values(r).join(",")),""].join("\n");
writeFileSync(new URL(name,folder),content);
for(const controller of single?learned:policies){
  const group=rows.filter(r=>r.controller===controller);
  console.log(controller,"held",group.filter(r=>r.held).length,"of",group.length);
}
