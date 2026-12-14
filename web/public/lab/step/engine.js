import {createProbe} from "../probe/physics.js";
import {copyGeometry} from "../pose.js";
import {decode,run} from "./policy.js";
import {benchmark} from "./benchmark.js";
import {passes,modelKey,weightsFor,scenarios,study} from "./protocol.js";
import {weight,read} from "./resources.js";

export function engine(){
  let loaded,compiled,geometry;
  const raw=new Map(),apps=new Map(),params=new Map();
  const archive=hash=>loaded??=read("data/models.json",hash).then(bytes=>{
    const info=JSON.parse(new TextDecoder().decode(bytes));
    if(info.study!==study)throw new Error("Invalid weights");
    return info;
  });
  function file(item){
    if(!raw.has(item.file))raw.set(item.file,read("data/"+item.file,item.sha256));
    return raw.get(item.file);
  }
  async function app(info,us){
    if(apps.has(us))return apps.get(us);
    compiled??=read("../../robots/assets/fr3-probe.mjb",info.modelSha256);
    const instance=await createProbe(new Uint8Array(await compiled),{substeps:2000/us});
    geometry??=copyGeometry(instance.mujoco,instance.model);
    apps.set(us,instance);
    return instance;
  }
  return async ({fixture,player,hash,benchmarkSeed,packets},progress)=>{
    const info=await archive(hash);
    if(benchmarkSeed){
      const bins={};
      await Promise.all(Object.keys(info.models).map(async controller=>{
        bins[controller]=await file(weight(info,{controller,seed:benchmarkSeed}));
      }));
      return benchmark(bins,info,packets,progress);
    }
    const {controller,seed,scenario}=player;
    const spec=scenarios[scenario];
    const key=modelKey(controller,seed);
    const item=passes(controller)?weight(info,player):null;
    const [lab,buffer]=await Promise.all([app(info,spec.us),item&&!params.has(key)?file(item):null]);
    if(buffer)params.set(key,decode(weightsFor(controller),buffer,info));
    const output=run(lab,fixture,controller,params.get(key),{record:true,frozen:spec.frozen});
    const s=output.summary;
    s.errorMm=Math.hypot(s.shiftX+fixture.dxMm,s.shiftY+fixture.dyMm);
    return {...output,geometry,modelSha256:info.modelSha256,networkSha256:item?.sha256??null};
  };
}
