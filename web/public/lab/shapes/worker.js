import {copyGeometry} from "../pose.js";
import {createRig} from "./physics.js";
import {decode} from "./policy.js";
import {read,json} from "./source.js";
import {crosscheck} from "./records.js";

const models=new Map();
let engine,latest=0;
async function initialize(meta){
  const [arm,fits]=await Promise.all([read("../../robots/assets/fr3-probe.mjb",meta.modelSha256),
    json("fits/fits.json",meta.fitsSha256)]);
  if(fits.protocolSha256!==meta.protocolSha256)throw new Error("Protocol changed");
  const rig=await createRig(arm);
  return {rig,geometry:copyGeometry(rig.mujoco,rig.model),fits};
}

async function controller(r,fits){
  if(r.reference)return ()=>r.reference==="knownOffset"?[-r.xMm,0]:[0,0];
  const item=fits.policies[r.policy];
  if(!item||item.reserved!==r.family||item.trainFamilies.includes(r.family)||item.seed!==r.seed||
    item.signals!==r.signals||item.demo!==r.demo)throw new Error("Wrong evaluation fold");
  if(!models.has(r.policy)){
    const raw=await read("fits/"+r.policy+".bin",item.sha256);
    models.set(r.policy,decode(raw.buffer,r.signals));
  }
  return models.get(r.policy);
}

self.onmessage=async({data:{id,pair,meta}})=>{
  latest=id;
  try{
    engine??=initialize(meta);
    const {rig,fits,geometry}=await engine;
    const loaded=await Promise.all(pair.map(r=>controller(r,fits)));
    if(id!==latest)return;
    const packet=rig.prepare(pair[0],{save:true});
    const runs=pair.map((row,i)=>{
      const shift=loaded[i](packet,row.freezeMs);
      const run=rig.finish(shift);
      return {...run,flagged:crosscheck(run.summary,row),weight:fits.policies[row.policy]?.sha256??null};
    });
    self.postMessage({id,runs,geometry,packet},runs.flatMap(r=>[r.poses.buffer,r.fine.wall.buffer,r.fine.wrist.buffer]));
  }catch(e){
    engine=null;if(id===latest)self.postMessage({id,error:e.message});
  }
};
