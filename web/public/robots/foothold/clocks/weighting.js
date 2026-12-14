import {terrainName,nDraws} from "../protocol.js";
import {indexOf,samples,times,periods} from "./study.js";

function gcd(a,b){
  while(b)[a,b]=[b,a%b];
  return a;
}

// Each load draw is shared by *all* placements. Omit its column everywhere.
// For equal weighting use a common multiple of site counts. This preserves
// exact ties until division, even when several small terms cancel.
export function weightStudy(data,{a,b,rule,value}){
  const q=times.indexOf(value),votes=rule==="votes";
  if(!(votes?Number.isInteger(value)&&value>0&&value<=samples:rule==="time"&&q>=0)
    ||!periods[a]||!periods[b]||a===b)throw Error("Invalid comparison");
  let lcm=1;
  const groups=Object.keys(terrainName).map(terrain=>{
    const {start,sites}=data.terrains[terrain];
    lcm=lcm/gcd(lcm,sites)*sites;
    const left=Array(nDraws).fill(0),right=Array(nDraws).fill(0),example=Array(nDraws).fill(-1);
    let onlyA=0,onlyB=0;
    const begin=start*nDraws,end=begin+sites*nDraws;
    for(let r=begin;r<end;r++){
      const i=indexOf(a,r),j=indexOf(b,r);
      const A=votes?data.votes[i]>=value:data.history[i*samples+q]===0;
      const B=votes?data.votes[j]>=value:data.history[j*samples+q]===0;
      if(A===B)continue;
      const d=r%nDraws;
      if(A){onlyA++;left[d]++;}else{onlyB++;right[d]++;}
      if(example[d]<0)example[d]=Math.floor(r/nDraws);
    }
    return {terrain,sites,onlyA,onlyB,left,right,example};
  });
  if(!Number.isSafeInteger(lcm*groups.length*nDraws))throw Error("Terrain grid too large");
  function omit(draw){
    const n=nDraws-(draw>=0?1:0);
    let net=0,equal=0,total=0,first=-1,largest=-1;
    const rows=groups.map(g=>{
      const onlyA=g.onlyA-(g.left[draw]??0),onlyB=g.onlyB-(g.right[draw]??0);
      const trials=g.sites*n,delta=onlyB-onlyA;
      total+=trials;
      net+=delta;
      equal+=delta*(lcm/g.sites);
      // Example from the omitted column. Prefer the largest absolute change in
      // a terrain's rate. Break ties by protocol order, then lowest site ID.
      if(draw>=0&&g.example[draw]>=0){
        const impact=Math.abs(delta*nDraws-(g.onlyB-g.onlyA)*n)*(lcm/g.sites);
        if(impact>largest){largest=impact;first=g.example[draw];}
      }
      return {terrain:g.terrain,sites:g.sites,trials,onlyA,onlyB,pp:100*delta/trials};
    });
    return {draw,total,net,rows,placement:100*net/total,terrain:100*equal/(groups.length*lcm*n),first};
  }
  const full=omit(-1);
  const cuts=Array.from({length:nDraws},(_,d)=>omit(d));
  const flips=k=>cuts.filter(c=>c[k]*full[k]<0).map(c=>c.draw);
  return {a,b,rule,value,full,cuts,placementFlips:flips("placement"),terrainFlips:flips("terrain")};
}

export function weightCSV({a,b,rule,value,full,cuts}){
  const lines=["a,b,rule,value,omittedDraw,terrain,sites,trials,onlyA,onlyB,terrainDeltaPp,placementMeanPp,terrainMeanPp,exampleSite"];
  for(const item of [full,...cuts]){
    for(const r of item.rows)lines.push([a,b,rule,value,item.draw<0?"":item.draw,r.terrain,
      r.sites,r.trials,r.onlyA,r.onlyB,r.pp,item.placement,item.terrain,item.first<0?"":item.first].join(","));
  }
  return lines.join("\n")+"\n";
}
