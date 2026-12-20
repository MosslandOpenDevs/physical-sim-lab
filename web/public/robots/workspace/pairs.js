import {key} from "../balance/protocol.js";

export function pairs(rows){
  const result=[];
  for(const a of rows.values()){
    const b=rows.get(key({...a,phaseMs:a.phaseMs+50}));
    if(!b||a.unstable||b.unstable)continue;
    const change=Number(b.fallTime!==null)-Number(a.fallTime!==null);
    result.push({a,b,change});
  }
  return result;
}

// Convex hull of loaded ground contacts, in world XY.
export function hull(points){
  const sorted=[...points].sort(([x,y],[u,v])=>x-u||y-v);
  if(sorted.length<3)return sorted;
  function half(list){
    const path=[];
    for(const p of list){
      while(path.length>=2){
        const [x,y]=path.at(-2),[u,v]=path.at(-1);
        if((u-x)*(p[1]-y)>(v-y)*(p[0]-x))break;
        path.pop();
      }
      path.push(p);
    }
    return path.slice(0,-1);
  }
  return [...half(sorted),...half(sorted.reverse())];
}
