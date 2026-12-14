// The exhaustive native/WASM audit found its largest support-area difference
// on the offset slabs. Localize differences above 1 square millimetre.
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
import {sha} from "./fr3-weights.js";
import {foot} from "./public/robots/foothold/physics.js";

const [data,out]=process.argv.slice(2);
const read=(name,digest)=>{
  const buf=readFileSync(join(data,name));
  if(digest)assert.equal(sha(buf),digest);
  return buf;
};
const layout=JSON.parse(read("layout.json"));
const spec=JSON.parse(read("rigs.json",layout.rigsSha256));
const runtime=JSON.parse(read("runtime.json"));
const init=read("initial.bin",layout["initial.bin"].sha256);
const maximum=runtime.totals.maxAbs.triangleM2;
const detail={study:spec.study,minimumDifferenceM2:1e-6,runtimeSha256:sha(read("runtime.json")),trials:0,examples:[]};
let largest=0;
for(const [group,source] of Object.entries(runtime.results)){
  if(source.maxAbs.triangleM2<=detail.minimumDifferenceM2)continue;
  const [name,step,policy]=group.split("/"),us=Number(step),mode=spec.modes.indexOf(policy);
  const terrain=spec.terrains.find(g=>g.name===name);
  const path="records/"+name+"-"+us+".bin",model="models/"+name+(mode<2?"-fixed":"-ankle")+".mjb";
  const rows=read(path,terrain.files[path]);
  const sim=await foot(read(model,terrain.files[model]));
  try{
    for(let n=0;n<terrain.sites;n++){
      const site=layout.offsets[name]+n;
      const initial=Array.from({length:10},(_,j)=>init.readDoubleLE((site*10+j)*8));
      for(const [draw,values] of spec.draws.entries()){
        const offset=((mode*terrain.sites+n)*spec.draws.length+draw)*spec.fields.length;
        const saved=Object.fromEntries(spec.fields.map((field,k)=>[field,rows.readFloatLE(4*(offset+k))]));
        const {summary}=sim.run(initial,values,us,Boolean(mode%2),false);
        const difference=Math.abs(saved.triangleM2-summary.triangleM2);
        detail.trials++;
        largest=Math.max(largest,difference);
        if(difference<=detail.minimumDifferenceM2)continue;
        const full=sim.run(initial,values,us,Boolean(mode%2));
        assert.equal(summary.triangleM2,full.summary.triangleM2);
        detail.examples.push({name,site,draw,policy,us,saved,difference,wasm:full.summary,frame:full.trace.at(-1)});
        console.log(site,draw,difference);
      }
    }
  }finally{sim.dispose();}
}
assert.equal(largest,maximum);
const text=JSON.stringify(detail,null,2)+"\n";
if(process.argv.includes("--verify"))assert.ok(readFileSync(out,"utf8")===text);
else writeFileSync(out,text);
console.log(JSON.stringify({trials:detail.trials,differences:detail.examples.length,largest}));
