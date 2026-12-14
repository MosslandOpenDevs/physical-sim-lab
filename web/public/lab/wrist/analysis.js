import {cases,signals,grid,trained,seeds,signature,extended,augmented} from "./protocol.js";
import {tableStats,paired,rowState} from "../step/analysis.js";
import {preview} from "./entry.js";

export const variants=[...trained,{method:"Ridge",seed:null}];
export const id=({method,seed})=>method==="Ridge"||method==="Local"?method:signature(method,seed);
export const named={Ridge:"Ridge regression",Local:"My commands"};
export function resultsFor(rows){
  const count=tableStats(rows);
  if(count.n!==grid.length)throw new Error("Different grid");
  return {...count,codes:rows.map(rowState).join(""),preview:tableStats(preview.map(i=>rows[i]))};
}
export function readLayers(report,complete=false){
  for(const s of Object.keys(complete?signals:cases)){
    const group=report.layers[s];
    const required=extended(s)?trained.filter(p=>augmented.includes(p.method)):variants;
    if(Object.keys(group).length!==required.length)throw new Error("Unmatched policies");
    for(const policy of required){
      const layer=group[id(policy)];
      if(!layer||layer.n!==1024||!/^[HLIS]{1024}$/.test(layer.codes)||
        [...layer.codes].filter(code=>code==="H").length!==layer.held||
        [...layer.codes].filter(code=>code==="H"||code==="L").length!==layer.seated||
        layer.preview.n!==preview.length||preview.filter(i=>layer.codes[i]==="H").length!==layer.preview.held)
        throw new Error("Unexpected hold counts");
      for(const row of [layer,layer.preview])for(const field of ["errorMm","peakN","impulseNs"])
        if(!["median","mean","p95"].every(k=>Number.isFinite(row[field][k])&&row[field][k]>=0))
          throw new Error("Missing summary");
    }
  }
  return report.layers;
}
export function changes(layers,s,left,right,seed){
  const a=layers[s][id({method:left,seed})];
  const b=layers[s][id({method:right,seed})];
  const [neither,lost,gained,both]=paired(a.codes,b.codes);
  return {neither,lost,gained,both,delta:b.held-a.held};
}
export function matched(layers){
  return Object.fromEntries(Object.keys(cases).map(s=>[s,seeds.map(seed=>({
    seed,dense:changes(layers,s,"Dense","DenseBurst",seed),
    transformer:changes(layers,s,"Attention","AttentionBurst",seed),
    augmented:changes(layers,s,"DenseBurst","AttentionBurst",seed),
    standard:changes(layers,s,"Dense","Attention",seed),
  }))]));
}
export function rank(list,metric){
  const value=({stats:s})=>metric==="held"?-s.held:metric==="error"?s.errorMm.mean:s.peakN.p95;
  return list.slice().sort((a,b)=>value(a)-value(b)).map((item,i,a)=>({
    ...item,rank:a.findIndex(r=>value(r)===value(item))+1,
  }));
}
export function different(a,b,index,direction=0){
  if(!a||!b)return null;
  for(let i=1;i<1024;i++){
    const j=(index+i)%1024;
    const change=Number(b.codes[j]==="H")-Number(a.codes[j]==="H");
    if(change&&(direction===0||change===direction))return j;
  }
  return null;
}
