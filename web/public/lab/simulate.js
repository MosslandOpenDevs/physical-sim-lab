import {createSocket,duration} from "../robots/socket/model.js";
import {predict} from "./feedback/policy.js";

// A worker owns the MuJoCo objects. Return only plain samples and pose buffers.
export async function simulate(bytes,selection,weights){
  const {controller,offset,timeMs,bias,tiltDeg,friction}=selection;
  const name=controller==="Flow "+weights?.seed?"Flow":controller;
  const options=weights?{
    search:true,continuous:true,correct:input=>predict(name,weights,input,bias),
  }:{search:controller!=="Direct",continuous:controller==="Continuous"};
  const run=await createSocket(bytes,offset,{timeMs,tiltDeg,friction,...options,record:true});
  try{
    run.advanceTo(duration);
    const {mujoco,model}=run;
    const geometry={ngeom:model.ngeom,meshType:mujoco.mjtGeom.mjGEOM_MESH.value,
      names:Array.from({length:model.ngeom},(_,i)=>mujoco.mj_id2name(model,mujoco.mjtObj.mjOBJ_GEOM.value,i)??"")};
    for(const field of ["geom_type","geom_dataid","geom_size","mesh_vertadr","mesh_vertnum",
      "mesh_faceadr","mesh_facenum","mesh_vert","mesh_face"])geometry[field]=model[field].slice();

    const stride=model.ngeom*12;
    const poses=new Float64Array(run.trace.length*stride);
    for(let frame=0;frame<run.trace.length;frame++){
      run.showFrame(frame);
      const {data}=run.replay;
      poses.set(data.geom_xpos,frame*stride);
      poses.set(data.geom_xmat,frame*stride+model.ngeom*3);
    }
    return {trace:run.trace,summary:run.metrics(),feedback:run.feedback(),focus:run.focus,geometry,poses};
  }finally{run.dispose();}
}
