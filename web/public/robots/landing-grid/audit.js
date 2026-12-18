import {poses,key,columns} from "./protocol.js";

// Iterate in protocol order, independent of the order workers finish.
export function compareRows(saved,local){
  if(saved.size!==poses.length||local.size!==poses.length)throw new Error("Incomplete grid");
  const changes=[];
  let scores=0;
  for(const pose of poses){
    const index=key(pose),a=saved.get(index),b=local.get(index);
    if(key(a)!==index||key(b)!==index)throw new Error("Misplaced pose");
    const fields=columns.filter(k=>a[k]!==b[k]);
    if(!fields.length)continue;
    const scoring=fields.includes("failure")||fields.includes("stableMs");
    if(scoring)scores++;
    changes.push({pose,a,b,fields,scoring});
  }
  return {scores,changes};
}
