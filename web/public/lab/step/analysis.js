import {clearances,evaluationFixtures,fixtureKey,learned,modelKey,offsets,passes,policies,scenarios,seeds,times} from "./protocol.js";

export const variants=policies.flatMap(controller=>
  (passes(controller)?seeds:[null]).map(seed=>({controller,seed})));
export const idOf=({controller,seed})=>controller+(passes(controller)?"-"+seed:"");
export const variant=(controller,seed=seeds[0])=>variants.find(r=>r.controller===controller&&
  (!passes(controller)||r.seed===seed));
export const keyOf=(scenario,player)=>scenario+"/"+idOf(player);
export const fixtureAt=evaluationFixtures();
export const indexOf=f=>((clearances.indexOf(f.clearanceMm)*times.length+times.indexOf(f.timeMs))
  *offsets.length+offsets.indexOf(f.dyMm))*offsets.length+offsets.indexOf(f.dxMm);
export const outcomes={H:"Held",S:"Too shallow",I:"Wall overlap",L:"Late fit"};
export const rowState=row=>row.held?"H":row.seated?"L":row.depthMm<24?"S":"I";
export const pairCode=(a,b)=>Number(a==="H")+2*Number(b==="H");
export const titles=["Neither held","Only A held","Only B held","Both held"];
export function paired(a,b,start=0,n=a.length){
  const counts=[0,0,0,0];
  if(a.length!==b.length||start<0||n<1||start+n>a.length)throw new Error("Unmatched fixtures");
  for(let i=start;i<start+n;i++)counts[pairCode(a[i],b[i])]++;
  return counts;
}
export function tableStats(rows){
  const numbers=key=>{
    const values=rows.map(r=>r[key]).sort((a,b)=>a-b),n=values.length;
    if(!n||values.some(x=>!Number.isFinite(x)))throw new Error("Missing metric "+key);
    return {
      mean:values.reduce((a,b)=>a+b,0)/n,
      median:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2,
      p95:values[Math.ceil(n*.95)-1],
    };
  };
  return {n:rows.length,held:rows.filter(r=>r.held).length,seated:rows.filter(r=>r.seated).length,
    errorMm:numbers("errorMm"),peakN:numbers("peakN"),impulseNs:numbers("impulseNs")};
}
export const titleOf={
  Regressor:"Direct regression",Flow1:"Flow · 1 step",Flow16:"Flow · 16 steps",Mean:"MeanFlow",
  Aligned:"MeanFlow + direction",Repeat:"No correction",Oracle:"Known offset",
};
export const scenarioName={clean:"Full signal · 0.25 ms",frozen:"50 ms freeze · 0.25 ms",coarse:"Full signal · 2 ms"};

export function buildStudy(groups){
  const results={};
  for(const [scenario,map] of Object.entries(groups)){
    const tables={};
    for(const player of variants){
      const id=idOf(player);
      const rows=fixtureAt.map(f=>map.get(fixtureKey(f)+"/"+player.controller+"/"+(player.seed??"")));
      if(rows.some(r=>!r||r.controller!==player.controller||r.seed!==player.seed))
        throw new Error("Incomplete grid for "+id);
      const codes=rows.map(rowState).join("");
      tables[id]={...player,steps:passes(player.controller),codes,...tableStats(rows)};
    }
    results[scenario]=tables;
  }
  return results;
}
export function checkAnalysis(groups){
  for(const scenario of Object.keys(scenarios)){
    const tables=groups[scenario];
    if(!tables||Object.keys(tables).length!==variants.length)throw new Error("Missing scenario");
    for(const player of variants){
      const layer=tables[idOf(player)];
      if(!layer||!(/^[HLIS]{1024}$/).test(layer.codes)||layer.n!==1024||
        layer.held!==[...layer.codes].filter(c=>c==="H").length||
        layer.seated!==[...layer.codes].filter(c=>c==="H"||c==="L").length||
        layer.controller!==player.controller||layer.seed!==player.seed||layer.steps!==passes(player.controller))
        throw new Error("Unexpected layer");
    }
  }
  return groups;
}
export const networks=Array.from(new Set(learned.map(c=>modelKey(c,1).split("-")[0])));
