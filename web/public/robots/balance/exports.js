import {dt,lastStep,key,onset,settings,traceFields,compareReplay} from "./protocol.js";
import {fixtures,intervalMs,parseSelection,query} from "./selection.js";
import {damping,velocityResolution} from "./observer.js";

export function record(runs,view,recordSha256){
  return {
    format:"g1-pulse-pair-v1",settings,recordSha256,damping,velocityResolution,
    units:{timeS:"s",fromPushMs:"ms",pelvis:"m",velocity:"m/s",tiltDeg:"deg",
      leftN:"N",rightN:"N",estimate:"N",push:"N",rounded:"N",raw:"N",impulse:"N s"},
    interval:"Force, contact and estimate apply to [timeS, timeS+0.002). Final intervals are empty.",
    urlQuery:query(view).toString(),
    trials:runs.map(({series,summary},i)=>({
      label:i?"B":"A",
      summary,
      samples:Object.fromEntries(traceFields.map(field=>[field,Array.from(series[field],v=>Number.isFinite(v)?v:null)])),
    })),
  };
}

export function toCSV(pair){
  const fields=["trial","durationMs","phaseMs","directionDeg","impulseNs","timeS","fromPushMs",...traceFields];
  const lines=[fields.join(",")];
  for(const {label,summary:r,samples:s} of pair.trials){
    const prefix=[label,r.durationMs,r.phaseMs,r.directionDeg,r.impulseNs].join(",")+",";
    const start=onset(r.phaseMs);
    for(let i=0;i<=lastStep;i++)
      lines.push(prefix+[(i*dt).toFixed(3),(i-start)*intervalMs,...traceFields.map(k=>s[k][i])].join(","));
  }
  return lines.join("\n")+"\n";
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function validate(pair,sha256){
  if(pair?.format!=="g1-pulse-pair-v1"||!same(pair.settings,settings)||pair.recordSha256!==sha256||
    pair.damping!==damping||!same(pair.velocityResolution,velocityResolution)||
    !Array.isArray(pair.trials)||pair.trials.length!==2||typeof pair.urlQuery!=="string"||pair.urlQuery.length>512)
    throw new Error("Unexpected G1 comparison");
  const view=parseSelection(new URLSearchParams(pair.urlQuery));
  if(query(view).toString()!==pair.urlQuery)throw new Error("Invalid view");
  const expected=fixtures(view);
  for(const [i,entry] of pair.trials.entries()){
    if(entry.label!==(i?"B":"A")||key(entry.summary)!==key(expected[i]))
      throw new Error("Condition mismatch");
    for(const [fieldIndex,name] of traceFields.entries()){
      const list=entry.samples[name];
      if(!Array.isArray(list)||list.length!==lastStep+1||!list.every((item,j)=>
        j===lastStep&&fieldIndex>=7?item===null:Number.isFinite(item)))throw new Error("Invalid "+name);
    }
  }
  return view;
}
export function checkPair(pair,runs){
  let maximum=0,different=0;
  for(const [i,actual] of runs.entries()){
    const expected=pair.trials[i];
    if(!compareReplay(expected.summary,actual.summary)||
      !Number.isFinite(expected.summary.forwardSpeed)||
      Math.abs(expected.summary.forwardSpeed-actual.summary.forwardSpeed)>1e-6)
      throw new Error("Summary differs");
    for(const name of traceFields){
      const list=expected.samples[name];
      for(let j=0;j<=lastStep;j++){
        const current=actual.series[name][j];
        if(list[j]===null?Number.isNaN(current):list[j]===current)continue;
        different++;
        const delta=Math.abs(current-list[j]);
        if(!Number.isFinite(delta)||list[j]===null||delta>1e-6)throw new Error(name+" differs at step "+j);
        maximum=Math.max(maximum,delta);
      }
    }
  }
  return {samples:2*(lastStep+1),different,maximum};
}
