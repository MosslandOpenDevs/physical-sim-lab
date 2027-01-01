import {asset} from "../g1/assets.js";
import {createExperiment} from "./experiment.js";
import {modelSha256,policySha256} from "./protocol.js";
import {copyGeometry} from "../../lab/pose.js";

let experiment;
async function initialize(){
  const [model,weights]=await Promise.all([
    asset("g1.mjb.gz",modelSha256),asset("policy.f32",policySha256),
  ]);
  return createExperiment(new Uint8Array(model),weights);
}
export function geometryFor({mujoco:mj,model}){
  const geometry=copyGeometry(mj,model);
  for(const field of ["geom_bodyid","geom_pos","geom_quat"])geometry[field]=model[field].slice();
  geometry.names=Array.from({length:model.nbody},(_,i)=>mj.mj_id2name(model,mj.mjtObj.mjOBJ_BODY.value,i));
  geometry.center=model.body_ipos.slice(3,6);
  geometry.sphereType=mj.mjtGeom.mjGEOM_SPHERE.value;
  geometry.cylinderType=mj.mjtGeom.mjGEOM_CYLINDER.value;
  return geometry;
}

export async function simulate(fixture,withGeometry,diagnostics=false,onProgress){
  const engine=await (experiment??=initialize().catch(error=>{experiment=null;throw error;}));
  const run=engine.run(fixture,{record:true,diagnostics,onProgress});
  run.engine="MuJoCo WASM "+engine.mujoco.mj_versionString();
  const geometry=withGeometry?geometryFor(engine):undefined;
  return {run,geometry};
}
