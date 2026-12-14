// Keep each shared load together. A given leave-one-out calculation removes
// the same load at every placement, for every offset and every predictor.
import {dtUs,pitches,seeds,nDraws,nSites,rigIndex} from "./protocol.js";

const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
export const rings=[0,10,20];
export const mixes={uniform:[4,32,64],exact:[100,0,0],near:[0,100,0],far:[0,0,100]};
export const rowKey=(us,which,seed,pitch,r)=>[us,which,seed,pitch,r].join("/");

export function byDraw(data,table,raw){
  const values=new DataView(raw),rows={};
  if(values.byteLength!==table.scores.length*nSites*4)throw Error("Bad sensor data length");
  const groups=Object.values(data.terrains);
  const id=data.positions.map(p=>groups.findIndex(g=>g.name===p.terrain));
  for(const us of dtUs){
    const start=rigIndex(us,3,0,0),signed=new Int8Array(nSites*nDraws);
    for(let i=0;i<signed.length;i++)signed[i]=data.flags[i+start]?1:-1;
    for(const pitch of pitches)for(const seed of seeds)for(const r of rings){
      const name="Pitch"+pitch;
      const out=groups.map(()=>new Float64Array(nDraws));
      const miss=new Float64Array(nSites),hit=new Float64Array(nSites);
      let count=0;
      for(const [j,setting] of table.scores.entries()){
        if(setting.controller!==name||setting.seed!==seed||
            Math.max(Math.abs(setting.xErrorMm),Math.abs(setting.yErrorMm))!==r)continue;
        count++;
        for(let i=0;i<nSites;i++){
          const p=values.getFloat32(4*(j*nSites+i),true);
          if(!(p>=0&&p<=1))throw Error("Invalid prediction");
          miss[i]+=p*p;hit[i]+=(1-p)*(1-p);
        }
      }
      if(count!==({0:1,10:8,20:16})[r])throw Error("Unexpected offset group");
      for(let i=0;i<nSites;i++){
        const row=out[id[i]];
        for(let d=0;d<nDraws;d++)row[d]+=signed[nDraws*i+d]>0?miss[i]:hit[i];
      }
      const sites=new Float64Array(nDraws),terrains=new Float64Array(nDraws);
      groups.forEach((g,i)=>{
        const scores=out[i];
        for(let d=0;d<nDraws;d++){
          scores[d]/=g.sites*count;
          sites[d]+=scores[d]*g.sites/nSites;
          terrains[d]+=scores[d]/groups.length;
        }
        rows[rowKey(us,g.name,seed,pitch,r)]=scores;
      });
      rows[rowKey(us,"sites",seed,pitch,r)]=sites;
      rows[rowKey(us,"terrains",seed,pitch,r)]=terrains;
      if(us===2000&&Math.abs(mean(sites)-table.aggregates[name+"-"+seed][r].brier)>1e-12)
        throw Error("Sensor scores differ");
    }
  }
  return rows;
}
export function combineMix(series,weights){
  return series.reduce((s,y,i)=>s+y*weights[i]/100,0);
}
export function ranking(loss){
  const order=[0,1,2].sort((i,j)=>loss[i]-loss[j]);
  const first=order[0],second=order[1];
  return {first,second,delta:loss[second]-loss[first],tie:loss[second]-loss[first]<1e-12};
}
export function evaluateMix(rows,{basis,region,seed,center,outer}){
  const weights=[center,100-center-outer,outer];
  if(!weights.every(v=>Number.isInteger(v)&&v>=0))throw Error("Invalid weights");
  const draws=pitches.map(p=>rings.map(r=>rows[rowKey(basis,region,seed,p,r)]));
  const corners=draws.map(xs=>xs.map(mean));
  const scores=corners.map(series=>combineMix(series,weights));
  const order=ranking(scores);
  const omit=Array.from({length:nDraws},(_,d)=>draws.map((sets,i)=>{
    const removed=combineMix(sets.map(s=>s[d]),weights);
    return (scores[i]*nDraws-removed)/(nDraws-1);
  }));
  const gap=omit.map(y=>y[order.second]-y[order.first]);
  const consistent=omit.filter(y=>{
    const result=ranking(y);
    return !result.tie&&result.first===order.first;
  }).length;
  return {basis,region,seed,weights,corners,scores,order,omit,consistent,
    low:Math.min(...gap),high:Math.max(...gap)};
}

export function sensitivityCSV(result){
  const {basis,region,seed,weights,scores,omit}=result;
  const head="stepUs,region,seed,centredPercent,ring10Percent,ring20Percent,loadOmitted,brier40,brier20,brier10,lowestMm";
  const rows=[scores,...omit].map((values,i)=>{
    const order=ranking(values);
    return [basis,region,seed,...weights,i===0?"none":i-1,...values,order.tie?"tie":pitches[order.first]].join(",");
  });
  return [head,...rows].join("\n")+"\n";
}

// Clip a ternary diagram against two half-planes. A weighted Brier score
// is linear in ring probability, so each predictor's best region is convex.
export function winningRegions(corners){
  return corners.map((x,index)=>{
    let polygon=[[100,0,0],[0,100,0],[0,0,100]];
    for(const [i,y] of corners.entries()){
      if(index===i)continue;
      const difference=x.map((v,j)=>v-y[j]);
      if(difference.every(v=>Math.abs(v)<1e-12)){if(i<index)return [];continue;}
      const next=[];
      for(const [k,a] of polygon.entries()){
        const b=polygon[(k+1)%polygon.length];
        const first=combineMix(difference,a),second=combineMix(difference,b);
        if(first<=0)next.push(a);
        if((first>0)!==(second>0)){
          const t=first/(first-second);
          next.push(a.map((val,j)=>val+(b[j]-val)*t));
        }
      }
      polygon=next;
    }
    return polygon;
  });
}
