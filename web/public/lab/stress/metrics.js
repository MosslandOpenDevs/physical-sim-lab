export const tilts=[-4,-2,0,2,4];
export const frictionLevels=[.15,.5,1];
export const times=[15,25];
const magnitudes=Array.from({length:35},(_,i)=>(5+i*20)/100);
export const offsets=magnitudes.map(x=>-x).reverse().concat(0,magnitudes);

export function summarizeTrace(trace){
  let impulseNs=0,stableFrom=null;
  for(const sample of trace){
    impulseNs+=sample.load*.002;
    if(sample.depth>=.024&&sample.lateral<=.002){
      stableFrom??=sample.time;
    }else stableFrom=null;
  }
  return {impulseNs,stableFrom,held:stableFrom!==null&&stableFrom<=3.8+1e-9};
}

export function aggregate(rows){
  if(!rows.length)throw new Error("Missing rows");
  const n=rows.length;
  const percentile=(values,q)=>values.sort((a,b)=>a-b)[Math.ceil(q*values.length)-1];
  const held=rows.filter(r=>r.held);
  return {n,seated:rows.filter(r=>r.seated).length,held:held.length,
    p95Peak:percentile(rows.map(r=>r.peakN),.95),
    meanImpulse:rows.reduce((s,r)=>s+r.impulseNs,0)/n,
    medianStart:held.length?percentile(held.map(r=>r.stableFrom),.5):null};
}
