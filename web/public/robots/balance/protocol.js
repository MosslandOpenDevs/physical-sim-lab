import {protocol as walking} from "../g1/challenge.js";

const sequence=(n,value)=>Array.from({length:n},(_,i)=>value(i));
export const phases=sequence(16,i=>i*50);
export const angles=sequence(16,i=>i*22.5);
export const impulses=sequence(8,i=>4*(i+1));
export const durations=[100,200];
export const modelSha256="83c571f165a5699427072871106827a753b31fbb8e1637e4d54696c18bf89bc3";
export const policySha256="77056bd2f7f819cba00d5b6b76eb2ec66d42d8b4a4f5b258aeac8ea655c2875a";
export const reference={durationMs:100,phaseMs:0,directionDeg:0,impulseNs:0};
export const settings=Object.freeze({
  ...walking,protocol:"g1-pulse-v1",periodMs:800,baseMs:2400,supportN:20,
  tolerance:0.25,windowMs:400,engine:"MuJoCo WASM 4.1.0",modelSha256,policySha256,
});
export const dt=walking.step;
export const lastStep=Math.round(settings.duration/dt);
export const onset=phaseMs=>(settings.baseMs+phaseMs)/(1000*dt);
export function pulse({durationMs,phaseMs,directionDeg,impulseNs}){
  if(!phases.includes(phaseMs)||!angles.includes(directionDeg)||!durations.includes(durationMs)||
    !(impulseNs===0||impulses.includes(impulseNs)))throw new Error("Unknown perturbation");
  const first=onset(phaseMs);
  const theta=directionDeg*Math.PI/180;
  const strength=1000*impulseNs/durationMs;
  const clean=x=>Math.abs(x)<1e-10?0:x;
  return {first,stop:first+durationMs/(1000*dt),x:clean(strength*Math.cos(theta)),y:clean(strength*Math.sin(theta))};
}
export function conditions(){
  return durations.flatMap(durationMs=>phases.flatMap(phaseMs=>angles.flatMap(directionDeg=>
    impulses.map(impulseNs=>({durationMs,phaseMs,directionDeg,impulseNs})))));
}
export function key({durationMs,phaseMs,directionDeg,impulseNs}){
  return [durationMs,phaseMs,directionDeg,impulseNs].join("/");
}
export const support=(left,right)=>left>settings.supportN?(right>settings.supportN?"Both feet":"Left foot"):
  right>settings.supportN?"Right foot":"Neither foot";
export const outcome=row=>row.unstable?"Unstable":row.fallTime===null?"Upright":"Fall";
export const endpointGap=(row,baseline)=>Math.hypot(row.distance-baseline.distance,row.drift-baseline.drift);
export function category(a,b){
  if(a.unstable||b.unstable)return "invalid";
  return a.fallTime===null?(b.fallTime===null?"both":"a"):b.fallTime===null?"b":"neither";
}
export const traceFields=["pelvisX","pelvisY","pelvisZ","vx","vy","vz","tiltDeg","leftN","rightN",
  "pushX","pushY","estimateX","estimateY","roundedX","roundedY","rawX","rawY","leftEstimateN","rightEstimateN"];
export const columns=["durationMs","phaseMs","directionDeg","impulseNs","time","distance","drift","rmse",
  "minHeight","maxDrift","fallTime","unstable","speedReturn","leftN","rightN","estX","estY","err",
  "roundedX","roundedY","roundedErr","rawX","rawY","rawErr","quietRms","roundedQuietRms","rawQuietRms"];

export function serialize(rows){
  return [columns.join(","),...rows.map(row=>columns.map(k=>{
    const value=row[k];
    if(value===null)return "";
    if(typeof value==="boolean"||Number.isFinite(value))return String(value);
    throw new Error("Invalid "+k);
  }).join(",")),""].join("\n");
}
export function parse(csv){
  const lines=csv.trimEnd().split(/\r?\n/);
  const expected=conditions();
  if(lines.shift()!==columns.join(",")||lines.length!==expected.length)throw new Error("Unexpected sweep");
  const map=new Map();
  for(const [i,line] of lines.entries()){
    const values=line.split(",");
    if(values.length!==columns.length)throw new Error("Missing columns");
    const row={};
    for(const [j,k] of columns.entries()){
      const v=values[j];
      if(k==="unstable"&&(v==="false"||v==="true"))row[k]=v==="true";
      else if(v===""&&["speedReturn","fallTime"].includes(k))row[k]=null;
      else if(k!=="unstable"&&v!==""&&Number.isFinite(Number(v)))row[k]=Number(v);
      else throw new Error("Invalid value in "+k);
    }
    if(key(row)!==key(expected[i]))throw new Error("Unmatched condition");
    map.set(key(row),row);
  }
  return map;
}

export function compareReplay(actual,expected){
  return columns.every(k=>actual[k]===expected[k]||
    Number.isFinite(actual[k])&&Number.isFinite(expected[k])&&Math.abs(actual[k]-expected[k])<1e-6);
}
