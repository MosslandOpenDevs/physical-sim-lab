import {presets,signature,key} from "./protocol.js";

// A shared link pins the controller, not a mutable place or a display name.
export const baseline=state=>state.opponent?.entry??presets[state.base];
export const baseId=item=>item.source==="reference"?item.id:item.record;
export function findOpponent(results,id){
  const row=results.find(r=>baseId(r)===id);
  if(!row)throw new Error("Unknown comparison record");
  signature(row.entry);
  return row;
}

export function highlights(a,b){
  const groups={left:[],right:[],fasterLeft:[],fasterRight:[]};
  for(const row of b.values()){
    const index=key(row),other=a.get(index);
    if(!other)continue;
    const left=other.stableMs,right=row.stableMs;
    if(left===right)continue;
    const category=left===null?"right":right===null?"left":left<right?"fasterLeft":"fasterRight";
    const split=left===null||right===null;
    groups[category].push({index,delta:split?null:Math.abs(left-right),
      when:split?"event":Math.min(left,right)});
  }
  for(const items of Object.values(groups))items.sort((x,y)=>y.delta-x.delta||x.index-y.index);
  return groups;
}
