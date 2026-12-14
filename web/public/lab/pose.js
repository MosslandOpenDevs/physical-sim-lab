export function copyGeometry(mujoco,model){
  const geometry={ngeom:model.ngeom,meshType:mujoco.mjtGeom.mjGEOM_MESH.value,
    names:Array.from({length:model.ngeom},(_,i)=>mujoco.mj_id2name(model,mujoco.mjtObj.mjOBJ_GEOM.value,i)??"")};
  for(const field of ["geom_type","geom_dataid","geom_size","mesh_vertadr","mesh_vertnum",
    "mesh_faceadr","mesh_facenum","mesh_vert","mesh_face"])geometry[field]=model[field].slice();
  return geometry;
}

export function poseAt({poses,geometry},frame){
  const n=geometry.ngeom,offset=frame*n*12;
  return {geom_xpos:poses.subarray(offset,offset+n*3),geom_xmat:poses.subarray(offset+n*3,offset+n*12)};
}
