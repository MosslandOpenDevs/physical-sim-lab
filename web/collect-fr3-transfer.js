import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createProbe,clockStep,stepSeconds} from "./public/lab/probe/physics.js";
import {fittingFixtures,splitSeed,study,streams} from "./public/lab/transfer/protocol.js";

const url=name=>new URL("./public/lab/transfer/data/"+name,import.meta.url);
const bytes=await readFile(new URL("./public/robots/assets/fr3-probe.mjb",import.meta.url));
const sha=data=>createHash("sha256").update(data).digest("hex");
const fixtures=fittingFixtures(),probes=new Map(),rows=[];
const binary=Buffer.alloc(fixtures.length*2*25*20*4);
const population={};
const options={mode:"probe",observeOnly:true,clocked:true};
try{
  for(const us of [2000,1000,500])probes.set(us,await createProbe(bytes,{substeps:2000/us}));
  for(const [windowIndex,f] of fixtures.entries()){
    const base=probes.get(2000).run(f,options);
    const mix=f.mixedUs===2000?base:probes.get(f.mixedUs).run(f,options);
    for(const result of [base,mix]){
      assert.equal(result.triggerTime,clockStep*stepSeconds);
      assert.equal(result.window.length,25);
      assert.ok(result.window.every(sample=>sample.length===20));
    }
    const row={...f,windowIndex,labelX:-f.dxMm,labelY:-f.dyMm};
    [...base.window,...mix.window].flat().forEach((v,i)=>{
      assert.ok(Number.isFinite(v));
      binary.writeFloatLE(v,4*(1000*windowIndex+i));
    });
    rows.push(row);
    const count=population[f.split]??={fixtures:0,mixedSteps:{2000:0,1000:0,500:0}};
    count.fixtures++;
    count.mixedSteps[f.mixedUs]++;
    if(rows.length%256===0)console.log(rows.length,"of",fixtures.length);
  }
}finally{for(const probe of probes.values())probe.dispose();}
const csv=[Object.keys(rows[0]).join(","),...rows.map(r=>Object.values(r).join(",")),""].join("\n");
const manifest={
  study,engine:"MuJoCo WASM 4.1.0",model:"fr3-probe.mjb",modelSha256:sha(bytes),splitSeed,
  controlSeconds:stepSeconds,sensingStartSeconds:clockStep*stepSeconds,windowSeconds:.24,sampleSeconds:.01,
  sampleAlignment:"start of control interval",jointError:"target minus angle",
  layout:["windowIndex","trainingRegime","sample","channel"],shape:[rows.length,2,25,20],
  encoding:"float32 little-endian",trainingRegime:["2000us","mixedUs"],
  channels:streams,rows:rows.length,selection:population,validationRegime:"2000us",
  files:{"fixtures.csv":sha(csv),"windows.bin":sha(binary)},
};
await mkdir(url(""),{recursive:true});
await writeFile(url("fixtures.csv"),csv);
await writeFile(url("windows.bin"),binary);
await writeFile(url("observations.json"),JSON.stringify(manifest,null,2)+"\n");
console.log(manifest.selection);
