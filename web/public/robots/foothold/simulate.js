import {foot} from "./physics.js";
import {modelFile,flag,code} from "./protocol.js";
import {settings} from "./state.js";

export function request(data,v){
  return settings(v).map(c=>{
    const p=data.positions[c.site],g=data.terrains[p.terrain];
    return {...c,file:modelFile(g,c.k),initial:p.launch,draw:data.spec.draws[v.d],
      expected:flag(data,c.us,c.k,c.site,v.d)};
  });
}
export async function run(spec,rigs){
  const results=[];
  for(const {initial,draw,us,k,file,expected,feedbackUs,observe=false} of spec){
    const engine=await foot(rigs[file]);
    try{
      const r=engine.run(initial,draw,us,Boolean(k&1),true,feedbackUs,true,observe);
      if(r.trace.length!==1+600000/us||r.summary.code!==code(r.summary.flags)||
          Math.abs(r.trace.at(-1).area-r.summary.triangleM2)>1e-10||
          !r.trace.every(frame=>Number.isFinite(frame.normalN)&&frame.normalN>=-1e-6))
        throw new Error("Incomplete drop");
      if(observe)r.windows=Array.from(r.windows);
      results.push({...r,verified:expected===r.summary.flags});
    }finally{engine.dispose();}
  }
  return results;
}
