import {createLandingProbe, protocol, references} from "./challenge.js";

export const heights=Array.from({length:12},(_,i)=>36+4*i);
export const rolls=Array.from({length:65},(_,i)=>i-32);
export const samples=Math.round(protocol.duration/protocol.step)+1;
export const columns=["baseCm","rollDeg","controller","firstFootMs","fourFeetMs","nonFootMs","stableMs","minBaseMm","peakTiltDeg","failure"];
export const controllers=references.slice(0,2);

export function resultCode(a,b) {
  if (a.stableMs===null) return b.stableMs===null ? "neither" : "onlyB";
  if (b.stableMs===null) return "onlyA";
  return a.stableMs===b.stableMs ? "tie" : a.stableMs<b.stableMs ? "fasterA" : "fasterB";
}
export const toCsv = rows => [columns.join(","),...rows.map(row=>columns.map(k=>row[k]).join(","))].join("\n")+"\n";

export function readGrid(text){
  const [header,...lines]=text.trim().split(/\r?\n/);
  if(header!==columns.join(",") || lines.length!==heights.length*rolls.length*2) throw new Error("Invalid grid");
  const pairs=new Map();
  for(const line of lines){
    const cells=line.split(",");
    const row=Object.fromEntries(columns.map((k,i)=>[k,cells[i]===""?null:k==="failure"?cells[i]:Number(cells[i])]));
    const {baseCm,rollDeg,controller}=row;
    if(!heights.includes(baseCm)||!rolls.includes(rollDeg)||![0,1].includes(controller))throw new Error("Invalid condition");
    const key=baseCm+"/"+rollDeg;
    if(!pairs.has(key))pairs.set(key,[]);
    const pair=pairs.get(key);
    if(pair[controller])throw new Error("Duplicate condition");
    pair[controller]=row;
  }
  return pairs;
}

// The chart and 3D stage consume the same measured 2 ms samples as the summary.
// Keep the physics state only when replaying a selected condition in the browser.
export async function measure(bytes,baseCm,rollDeg,controller,record=false){
  if(!heights.includes(baseCm)||!rolls.includes(rollDeg)||![0,1].includes(controller))throw new RangeError("Invalid grid point");
  const run=await createLandingProbe(bytes,controllers[controller],{height:baseCm/100,rollDeg});
  let firstFootMs=null,fourFeetMs=null,nonFootMs=null,minimum=Infinity,maximum=0;
  const trace=record?[]:null;
  try {
    for(let i=0;i<samples;i++){
      run.advanceTo(i*protocol.step);
      const {feet,fallen,tilt}=run.metrics();
      if(i===0&&(feet||fallen))throw new Error("Initial overlap");
      if(feet)firstFootMs??=i*2;
      if(feet===15)fourFeetMs??=i*2;
      if(fallen)nonFootMs??=i*2;
      const height=run.data.qpos[2];
      minimum=Math.min(minimum,height);
      maximum=Math.max(maximum,tilt);
      if(record)trace.push({feet,tilt,fallen,height,qpos:run.data.qpos.slice()});
    }
    const {score,failure}=run.metrics();
    if(!Number.isFinite(minimum+maximum))throw new Error("Unstable run");
    const summary={baseCm,rollDeg,controller,firstFootMs,fourFeetMs,nonFootMs,
      stableMs:score===null?null:Math.round(score*1000),minBaseMm:+(minimum*1000).toFixed(2),peakTiltDeg:+maximum.toFixed(3),failure};
    if(!record){run.dispose();return {summary};}
    return {summary,trace,run,pose(index){
      run.data.qpos.set(trace[index].qpos);
      run.mujoco.mj_fwdPosition(run.model,run.data);
    }};
  } catch(error) {
    run.dispose();
    throw error;
  }
}
