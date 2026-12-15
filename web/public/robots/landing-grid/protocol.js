// Public task definition. The single-pose challenge remains go2-landing-v1.
import {protocol, references, validateEntry} from "../landing/challenge.js";
import {heights, rolls, samples} from "../landing/probes.js";

export {heights, rolls, samples, validateEntry};
export const version="go2-grid-v1";
export const modelSha256="e043ddc38513dfb1478a79ef77161f75eaa543976dc06439478b7169516766fd";
export const stepMs=protocol.step*1000, lastMs=protocol.duration*1000;
export const maxScoreMs=lastMs-protocol.hold*1000;
export const feet=["FL","FR","RL","RR"];
export const columns=["baseCm","rollDeg","stableMs","failure","firstFootMs","fourFeetMs",
  ...feet.map(f=>"first"+f+"Ms"),"nonFootMs","firstBody","firstGeom","firstGapMm","marginMm",
  "minContactGapMm","nonFootSamples","finalStableMs","minBaseMm","peakTiltDeg"];
export const contactFailure="Non-foot floor contact", unstableFailure="No stable finish";
export const poses=heights.flatMap(baseCm=>rolls.map(rollDeg=>({baseCm,rollDeg})));
export const preview=poses.filter(p=>[40,48,64,80].includes(p.baseCm)&&[8,28,31].includes(Math.abs(p.rollDeg)));
export const ordered=[...preview,...poses.filter(p=>!preview.includes(p))];
export function key({baseCm,rollDeg}){
  if(!heights.includes(baseCm)||!rolls.includes(rollDeg))throw new RangeError("Invalid grid pose");
  return (baseCm-heights[0])/4*rolls.length+rollDeg-rolls[0];
}
export const presets={
  reference:references[0],damped:references[1],
  // A worked example, deliberately excluded from the competition.
  example:{...references[0],name:"Hip 39",kp:[39,34,34]},
};
export const rules={
  id:version, trial:protocol.id, heightsCm:heights, rollsDeg:rolls,
  durationMs:lastMs, stepMs, holdMs:protocol.hold*1000, minBaseM:protocol.minimumHeight,
  maxTiltDeg:protocol.maximumTiltDeg, maxLinearMps:protocol.maximumSpeed,
  maxAngularRadps:protocol.maximumRotation, feet, invalidAnyNonFootFloorContact:true,
  modelSha256, previewIndices:preview.map(key), order:"baseCm ASC, rollDeg ASC",
  ranking:"passes DESC, p90Ms ASC (nearest rank among passes), competition ties, zero passes unranked",
};
export const vectors=["kp","kd","offset"];
export const paramsOf=entry=>vectors.flatMap(k=>entry[k]);
export const signature=entry=>JSON.stringify(paramsOf(validateEntry(entry)));
export function withGains(numbers,name="My Go2"){
  if(!Array.isArray(numbers)||numbers.length!==9)throw new Error("Expected nine parameters");
  return validateEntry({name,kp:numbers.slice(0,3),kd:numbers.slice(3,6),offset:numbers.slice(6,9)});
}
export const presetOf=entry=>Object.keys(presets).find(id=>signature(presets[id])===signature(entry));
export const validFilename=file=>/^[a-z0-9][a-z0-9_-]{0,39}\.json$/.test(file);
export function readEntry(bytes){
  if(!bytes.byteLength||bytes.byteLength>4096)throw new Error("Expected a JSON file of at most 4 KiB");
  const entry=validateEntry(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));
  return withGains(paramsOf(entry),entry.name);
}

export function statistics(rows){
  const times=[];
  let contact=0,unstable=0;
  for(const row of rows){
    if(row.stableMs!==null)times.push(row.stableMs);
    else if(row.failure===contactFailure)contact++;
    else unstable++;
  }
  times.sort((a,b)=>a-b);
  const pct=p=>times[Math.ceil(p*times.length)-1]??null;
  return {runs:times.length+contact+unstable,passes:times.length,contact,unstable,p50Ms:pct(.5),p90Ms:pct(.9),p95Ms:pct(.95)};
}
export function rank(inputs){
  const sorted=inputs.slice().sort((a,b)=>b.passes-a.passes||a.p90Ms-b.p90Ms||
    (a.id<b.id?-1:a.id>b.id?1:0));
  let place=null;
  return sorted.map((row,i)=>{
    if(!row.passes)place=null;
    else if(!i||row.passes!==sorted[i-1].passes||row.p90Ms!==sorted[i-1].p90Ms)place=i+1;
    return {...row,rank:place};
  });
}

export function summarizePair(baseline,experiment,threshold=maxScoreMs){
  const counts={left:0,right:0,fasterLeft:0,fasterRight:0,same:0,neither:0};
  const common=[[],[]], valid=[0,0];
  for(const row of experiment.values()){
    const control=baseline.get(key(row));
    if(!control)throw new Error("Unmatched baseline");
    const a=control.stableMs,b=row.stableMs;
    if(a!==null&&a<=threshold)valid[0]++;
    if(b!==null&&b<=threshold)valid[1]++;
    counts[outcome(a,b)]++;
    if(a!==null&&b!==null){common[0].push(control);common[1].push(row);}
  }
  return {counts,common:common.map(statistics),valid};
}
export function outcome(left,right){
  if(left===null)return right===null?"neither":"right";
  if(right===null)return "left";
  return left===right?"same":left<right?"fasterLeft":"fasterRight";
}
export const csv=rows=>[columns.join(","),...Array.from(rows,row=>columns.map(k=>row[k]).join(","))].join("\n")+"\n";

const times=columns.filter(name=>name.endsWith("Ms"));
const failNames=[null,contactFailure,unstableFailure];
export function checkRow(row){
  key(row);
  for(const field of times){
    const v=row[field];
    if(v!==null&&(!Number.isInteger(v)||v<0||v>lastMs||v%stepMs))throw new Error("Invalid sample");
  }
  const {failure,nonFootMs,nonFootSamples,firstBody,firstGeom,stableMs,finalStableMs}=row;
  const flagged=nonFootMs!==null;
  const gaps=[row.firstGapMm,row.marginMm,row.minContactGapMm];
  if(!failNames.includes(failure)||flagged!==(failure===contactFailure)||
     !Number.isInteger(nonFootSamples)||nonFootSamples<0||nonFootSamples>samples||flagged!==(nonFootSamples>0)||
     (flagged?(!/^(?:base|(?:FL|FR|RL|RR)_(?:hip|thigh|calf))$/.test(firstBody)||
       !Number.isInteger(firstGeom)||firstGeom<1||firstGeom>23||!gaps.every(Number.isFinite)||
       row.minContactGapMm>row.firstGapMm||row.marginMm!==1):
       (firstBody!==null||firstGeom!==null||gaps.some(g=>g!==null)))||
     (stableMs===null)!==(failure!==null)||stableMs!==(flagged?null:finalStableMs)||
     (finalStableMs!==null&&(finalStableMs>maxScoreMs||row.fourFeetMs===null||row.fourFeetMs>finalStableMs))||
     !Number.isFinite(row.minBaseMm)||!Number.isFinite(row.peakTiltDeg))throw new Error("Inconsistent outcome");
  return row;
}
export function readTable(text){
  const [header,...lines]=text.trimEnd().split(/\r?\n/);
  if(header!==columns.join(",")||lines.length!==poses.length)throw new Error("Incomplete sweep");
  const rows=new Map();
  for(const line of lines){
    const values=line.split(",");
    if(values.length!==columns.length)throw new Error("Incorrect field count");
    const row=Object.fromEntries(columns.map((k,i)=>[k,values[i]===""?null:
      k==="failure"||k==="firstBody"?values[i]:Number(values[i])]));
    if(key(checkRow(row))!==rows.size)throw new Error("Duplicate or misplaced pose");
    rows.set(rows.size,row);
  }
  return rows;
}
