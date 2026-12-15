import {key,poses,presets,statistics,summarizePair,preview,outcome,paramsOf,maxScoreMs,lastMs,stepMs,
  readTable,csv,modelSha256,version as protocol,withGains} from "../robots/landing-grid/protocol.js";
import {initial,permalink} from "../robots/landing-grid/selection.js";
import {hash} from "../robots/landing-grid/integrity.js";

export const version="go2-class-v1";
export const frozenSha="9522115930acf3378c122b8798bfbaac58f65deb8013783a7e38f5dde97196b6";
export const start={baseCm:40,rollDeg:8},initialGain=34,workedGain=39;
export const steps=["Predict","Tune","Find a counterexample","Choose a rule","Explain"];
export const prediction=["A","B","tie"];
export const measures=["coverage","byTime","shared"];
export const limits=["grid","contact","simulation","sample"];
export const origin="https://mosslandopendevs.github.io/physical-sim-lab/";
export const strategies=["reference","damped","example"];
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function requireValue(t){if(!t)throw Error("Unexpected worksheet setting");}
export function controller(gain){
  requireValue(integer(gain,0,100));
  const fixed=paramsOf(presets.reference);
  fixed[0]=gain;
  return withGains(fixed,"Hip "+gain);
}
export const preset=g=>g===initialGain?"reference":g===workedGain?"example":null;
export function defaults(){
  return {stage:0,gain:workedGain,...start,ms:90,deadline:500,criterion:"coverage"};
}
export function validate(view){
  const {stage,gain,ms,deadline,criterion}=view;
  key(view);
  requireValue(integer(stage,0,4)&&integer(gain,0,100)&&integer(deadline,0,maxScoreMs)&&deadline%stepMs===0&&
    integer(ms,0,lastMs)&&ms%stepMs===0&&measures.includes(criterion));
  return view;
}
export function parseView(q){
  const v=defaults();
  const field=k=>{requireValue(q.getAll(k).length===1);return q.get(k);};
  if(q.has("v"))requireValue(field("v")===version);
  if(q.has("model"))requireValue(field("model")===modelSha256);
  for(const k of Object.keys(v)){
    if(!q.has(k))continue;
    const value=field(k);
    if(k==="criterion")v[k]=value;
    else{requireValue(/^-?(?:0|[1-9]\d*)$/.test(value));v[k]=Number(value);}
  }
  if(v.stage===0){Object.assign(v,start);v.ms=90;}
  return validate(v);
}
const keep=v=>Object.fromEntries(Object.keys(defaults()).map(k=>[k,v[k]]));
export function lessonURL(base,v,lang="en",theme="dark"){
  const url=new URL("./",base);
  const view=keep(validate(v));
  if(view.stage===0)Object.assign(view,start,{ms:90});
  url.search=new URLSearchParams({v:version,model:modelSha256,...view,lang,theme});
  return url;
}
export function replayURL(base,v,lang="en",theme="dark"){
  const {baseCm,rollDeg,ms,deadline}=validate(v);
  return permalink(new URL("../robots/landing-grid/",base),{...initial(),baseCm,rollDeg,ms,deadline,
    entry:v.stage===0?presets.damped:controller(v.gain),locked:true},lang,theme);
}
export function sourceURL(id,r){
  requireValue(strategies.includes(id));
  const params=new URLSearchParams({set:"landing",file:"data/"+id+".csv",row:key(r)+1});
  return origin+"lab/data/?"+params+"#record";
}
export const verdict=(a,b)=>outcome(a.stableMs,b.stableMs);
export function presentTime(r){return r.nonFootMs??r.stableMs??lastMs;}
export function checkpoint(a,b){
  const first=[a,b].map(r=>r.nonFootMs).filter(t=>t!==null);
  return first.length?Math.min(...first):Math.max(presentTime(a),presentTime(b));
}
export function compareTimes(a,b){
  if(a===null||b===null)return null;
  return b-a;
}
export function summary(baseline,candidate,deadline=500){
  if(!candidate.size)return null;
  const ref=Array.from(candidate.keys(),k=>baseline.get(k));
  const stats=[statistics(ref),statistics(candidate.values())];
  const {common,counts,valid}=summarizePair(baseline,candidate,deadline);
  const order=n=>n>0?"A":n<0?"C":"tie";
  const net=stats[0].passes-stats[1].passes;
  const leaders={
    coverage:stats.every(s=>!s.passes)?"none":order(net||stats[1].p90Ms-stats[0].p90Ms),
    byTime:valid.every(n=>!n)?"none":order(valid[0]-valid[1]),
    shared:!common[0].passes?"none":order(common[1].p90Ms-common[0].p90Ms),
  };
  return {runs:candidate.size,stats,common,counts,valid,leaders};
}
export function group(table,scope){
  if(scope==="all")return table;
  if(scope==="preview")return new Map(preview.map(key).filter(k=>table.has(k)).map(k=>[k,table.get(k)]));
  throw Error("Wrong scope");
}
// Prefer meaningful reversals over near ties. Ties break by grid order.
export function findCases(left,right){
  const cases={};
  for(const p of poses){
    const i=key(p),a=left.get(i),b=right.get(i);
    if(!b)continue;
    const label=verdict(a,b);
    const diff=Math.abs(compareTimes(a.stableMs,b.stableMs)??0);
    if(!cases[label]||diff>cases[label].diff)cases[label]={...p,diff,ms:checkpoint(a,b),index:i};
  }
  return cases;
}
export function numericGrid(table){
  requireValue(table.size===poses.length);
  return csv(poses.map((p,i)=>{const r=table.get(i);requireValue(key(r)===i);return r;}));
}
export async function decodeTables(read){
  const meta=await read("study/frozen.json");
  requireValue(await hash(meta)===frozenSha);
  const frozen=JSON.parse(new TextDecoder().decode(meta));
  requireValue(frozen.rules.id===protocol&&frozen.rules.modelSha256===modelSha256);
  const result={};
  await Promise.all(strategies.map(async id=>{
    const entry=frozen.profiles.find(e=>e.id===id);
    const name="data/"+id+".csv";
    const bytes=await read(name);
    requireValue(entry.file===name&&entry.sha256===await hash(bytes));
    const body=new TextDecoder().decode(bytes);
    const table=readTable(body);
    requireValue(numericGrid(table)===body);
    result[id]={table,sha256:entry.sha256};
  }));
  return result;
}

async function pointer(id,r,sha256){
  const line=csv([r]).split("\n")[1];
  return {row:key(r)+1,tableSha256:sha256,lineSha256:await hash(line),csvLine:line,source:id?sourceURL(id,r):null};
}
// Exports contain numeric settings, fixed answer codes and measurements only.
// No name, browser fingerprint, free text, wall time or display preferences.
export async function worksheet(v,answers,reference,candidate){
  validate(v);
  requireValue(v.gain!==initialGain&&prediction.includes(answers.prediction)&&limits.includes(answers.limit));
  const view={...keep(v),stage:4};
  const index=key(view),id=preset(v.gain),data=numericGrid(candidate);
  const digest=await hash(data);
  if(id)requireValue(digest===reference[id].sha256);
  const a=reference.reference.table.get(index),b=candidate.get(index);
  const base=origin+"classroom/";
  return {
    schema:version,protocol,modelSha256,setting:view,controller:controller(v.gain),
    answers:{prediction:answers.prediction,limit:answers.limit},
    scores:summary(reference.reference.table,candidate,v.deadline),
    evidence:{A:await pointer("reference",a,reference.reference.sha256),C:await pointer(id,b,digest),
      case:verdict(a,b),ms:view.ms,replay:replayURL(base,view).href,lesson:lessonURL(base,view).href},
    results:data,
  };
}
function sameShape(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameShape(a[k],b[k]));
}
export const maxFile=200*1024;
export async function inspectSubmission(bytes,reference){
  requireValue(bytes.byteLength>0&&bytes.byteLength<=maxFile);
  const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  requireValue(data?.schema===version&&typeof data.results==="string"&&data.setting?.stage===4);
  const table=readTable(data.results);
  const expected=await worksheet(data.setting,data.answers,reference,table);
  requireValue(sameShape(expected,data));
  return {data:expected,table,frozen:!!preset(data.setting.gain)};
}

// Keep all 1,301 possible deadlines. The short reversals would disappear if
// time were binned in, for example, 50 ms windows.
export function leadSeries(a,b){
  const length=maxScoreMs/stepMs+1;
  const counts=[a,b].map(rows=>{
    const bins=new Uint16Array(length);
    for(const k of b.keys()){
      const {stableMs}=rows.get(k);
      if(stableMs!==null)bins[stableMs/stepMs]++;
    }
    for(let i=1;i<length;i++)bins[i]+=bins[i-1];
    return bins;
  });
  const gap=Int16Array.from(counts[1],(n,i)=>n-counts[0][i]);
  const low=Math.min(...gap),high=Math.max(...gap);
  // The earliest tied extremum is deterministic.
  const extremes=[low,high].filter(n=>n!==0).map(n=>({difference:n,ms:gap.indexOf(n)*stepMs}));
  return {counts,gap,extremes};
}
