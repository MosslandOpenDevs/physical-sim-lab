import {policies} from "./protocol.js";

// Committed tables contain fixed fields, decimal numbers and no quoted strings.
export function parseResults(text){
  const [header,...rows]=text.trim().split(/\r?\n/);
  const keys=header.split(",");
  return rows.map(line=>{
    const values=line.split(",");
    if(values.length!==keys.length)throw new Error("Malformed contact study row");
    const trial={};
    keys.forEach((key,j)=>{
      const raw=values[j];
      if(key==="controller"||key==="outcome")trial[key]=raw;
      else if(key==="held"||key==="seated"){
        if(raw!=="true"&&raw!=="false")throw new Error("Invalid outcome");
        trial[key]=raw==="true";
      }else{
        if(raw!==""&&!Number.isFinite(Number(raw)))throw new Error("Invalid contact measurement");
        trial[key]=raw===""?null:Number(raw);
      }
    });
    return trial;
  });
}

export function keyOf(f){
  return [f.clearanceMm,f.timeMs,f.dxMm,f.dyMm].join("/");
}

export function groupResults(rows,controllers=policies){
  const map=new Map();
  for(const row of rows){
    const key=keyOf(row);
    if(!map.has(key))map.set(key,{});
    const group=map.get(key);
    if(!controllers.includes(row.controller)||group[row.controller])throw new Error("Missing or duplicate policy");
    group[row.controller]=row;
  }
  const groups=Array.from(map.values());
  if(groups.some(group=>controllers.some(name=>!group[name])))throw new Error("Incomplete comparison");
  return groups;
}

export function summarize(rows){
  if(!rows.length)throw new Error("No results");
  const peaks=rows.map(row=>row.peakN).sort((a,b)=>a-b);
  const shifted=rows.filter(row=>row.shiftX!==null);
  const mean=(group,read)=>group.length?group.reduce((sum,r)=>sum+read(r),0)/group.length:null;
  return {n:rows.length,held:rows.filter(r=>r.held).length,seated:rows.filter(r=>r.seated).length,
    triggered:rows.filter(r=>r.triggerTime!==null).length,
    p95PeakN:peaks[Math.ceil(.95*peaks.length)-1],meanImpulseNs:mean(rows,r=>r.impulseNs),
    correctionErrorMm:mean(shifted,r=>Math.hypot(r.dxMm+r.shiftX,r.dyMm+r.shiftY))};
}
export function pairedCounts(groups,a,b){
  const counts=[0,0,0,0];
  for(const group of groups)counts[category(group[a],group[b])]++;
  return counts;
}
export function category(a,b){return Number(a.held)+2*Number(b.held);}

export function verify(record,summary){
  for(const [key,value] of Object.entries(summary)){
    if(record[key]===value)continue;
    if(typeof value==="number"&&typeof record[key]==="number"&&Math.abs(record[key]-value)<1e-5)continue;
    throw new Error("Replay mismatch for "+key);
  }
}
