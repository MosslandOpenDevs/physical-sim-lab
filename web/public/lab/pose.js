export function poseAt({poses,geometry},frame){
  const n=geometry.ngeom,offset=frame*n*12;
  return {geom_xpos:poses.subarray(offset,offset+n*3),geom_xmat:poses.subarray(offset+n*3,offset+n*12)};
}
