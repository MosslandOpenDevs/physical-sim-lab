import {settings,compareReplay} from "../balance/protocol.js";
import {fallMs,tick} from "../balance/selection.js";
import {hash} from "../g1/assets.js";

export const times=[0,100,864,892];
export const names=["protocol","terms","A","B"];
export const scenarios={
  job:["clean","load","missing","phase","unit","version","outcome"],
  archive:["clean","missing","changed","lost","backup"]
};
const protocol={
  schema:"g1-review-v1",engine:"MuJoCo WASM 4.1.0",protocol:"g1-pulse-v1",step:0.002,
  duration:8,command:1,controlSteps:10,baseMs:2400,fallHeight:0.5,supportN:20,
  modelSha256:"83c571f165a5699427072871106827a753b31fbb8e1637e4d54696c18bf89bc3",
  policySha256:"77056bd2f7f819cba00d5b6b76eb2ec66d42d8b4a4f5b258aeac8ea655c2875a",
  timesMs:times,units:"ms,deg,N·s,N,m",limits:{N:0.01,m:0.00001,ms:0}
};
const terms={code:"Apache-2.0",modelPolicy:"BSD-3-Clause",notice:"robots/g1/UNITREE-LICENSE.txt",scope:"simulation"};
const trial=(phaseMs,fall,samples)=>({durationMs:100,directionDeg:247.5,impulseNs:24,phaseMs,fallMs:fall,samples});
// Independent reference run at the four push-relative times, in N, N, m.
export const reference={protocol,terms,
  A:trial(0,null,[[0,205.808169,.764097],[266.769122,0,.75103],[346.770513,0,.753992],[261.025927,0,.757553]]),
  B:trial(50,892,[[751.171894,0,.757579],[282.526264,0,.750842],[0,0,.547515],[0,0,.498359]])};
export function capture(runs,rows){
  const data=structuredClone(reference);
  for(const k of Object.keys(protocol))if(Object.hasOwn(settings,k))data.protocol[k]=settings[k];
  data.protocol.engine=runs[0].engine;
  const matches=runs.map((r,i)=>{
    const row=r.summary;
    const samples=times.map(ms=>["leftN","rightN","pelvisZ"].map(k=>r.series[k][tick(r,ms)]));
    data[i?"B":"A"]={durationMs:row.durationMs,directionDeg:row.directionDeg,impulseNs:row.impulseNs,
      phaseMs:row.phaseMs,fallMs:fallMs(row),samples};
    return r.engine===protocol.engine&&!row.unstable&&compareReplay(row,rows[i]);
  });
  return {data,matches};
}
export function compare(data,matches){
  const issues=[];
  if(JSON.stringify(data?.protocol)!==JSON.stringify(protocol))issues.push("environment");
  if(!matches?.[0]||!matches?.[1])issues.push("sweep");
  for(const side of ["A","B"]){
    const row=data?.[side],ref=reference[side];
    if(!row||row.samples?.length!==times.length){issues.push("missing");continue;}
    if(["durationMs","directionDeg","impulseNs","phaseMs"].some(k=>row[k]!==ref[k]))issues.push("phase");
    if(row.fallMs!==ref.fallMs)issues.push("outcome");
    times.forEach((_,i)=>{
      for(const k of [0,1,2]){
        const x=row.samples[i]?.[k],y=ref.samples[i][k];
        if(!Number.isFinite(x))issues.push("missing");
        else if(Math.abs(x-y)>(k===2?protocol.limits.m:protocol.limits.N)||
          (k!==2&&(x>protocol.supportN)!==(y>protocol.supportN)))issues.push(k===2?"height":"load");
      }
    });
  }
  return [...new Set(issues)];
}
const digest=async value=>{
  const sum=await hash(new TextEncoder().encode(JSON.stringify(value)));
  if(!sum)throw Error("SHA-256 unavailable");
  return sum;
};
export async function inventory(files){
  return Object.fromEntries(await Promise.all(names.map(async name=>[name,
    files[name]==null?null:await digest(files[name])])));
}
const expected={
  "protocol": "f278847f5514ca6316934417039bff8b4a3f823c9f6c2152c0e3604560270021",
  "terms": "cbb9b0f8dc0e3ee9cf46c308c7d83a7d8725ecf75190b960e56009be654b0bfb",
  "A": "0402dd0b9098790ecf64dad8f0b90b82ee22820794ba1ab5faf7acb01bf3699a",
  "B": "a9b23d563a23f91d749b44a13d437d7a03dd02a71f2e537f4da29829ab1f6def"
};
export async function archiveState(files,backup){
  const [original,copy]=await Promise.all([files,backup].map(inventory));
  const state=(sum,k)=>sum[k]===null?"missing":sum[k]===expected[k]?"intact":"changed";
  return names.map(name=>({name,expected:expected[name],original:original[name],copy:copy[name],
    primary:state(original,name),secondary:state(copy,name)}));
}
export async function evaluate(evidence,mode,scenario="clean",target="B",restore=false){
  if(!Object.hasOwn(scenarios,mode)||!scenarios[mode].includes(scenario)||!names.includes(target)||
    typeof restore!=="boolean"||(mode==="job"&&(restore||target!=="B")))throw Error("Invalid options");
  const {data,matches}=structuredClone(evidence);
  const record={schema:protocol.schema,mode,scenario,target,restore,times,matches,data};
  if(mode==="job"){
    if(scenario==="load")data.B.samples[2][0]+=80;
    if(scenario==="missing")data.B.samples[2]=null;
    if(scenario==="phase")data.B.phaseMs=100;
    if(scenario==="version")data.protocol.engine="unknown";
    if(scenario==="unit")data.protocol.units="ms,deg,N·s,kN,m";
    if(scenario==="outcome")data.B.fallMs=null;
    record.issues=compare(data,matches);
    record.points=record.issues.length?0:100;
  }else{
    const {original:files,backup}=makeBundle(scenario,target);
    record.before=await archiveState(files,backup);
    const item=record.before.find(x=>x.name===target);
    record.recovered=false;
    if(restore&&item.primary!=="intact"&&item.secondary==="intact"){
      files[target]=structuredClone(backup[target]);
      record.recovered=true;
    }
    record.after=await archiveState(files,backup);
    record.files=files;
    record.issues=compare(data,matches);
    if(record.after.some(x=>x.primary!=="intact"||x.secondary!=="intact"))record.issues.push("integrity");
  }
  record.approved=!record.issues.length;
  return {record,sha256:await digest(record)};
}
export async function verifyReceipt(receipt,evidence,mode){
  const r=receipt?.record;
  if(!r||r.mode!==mode||!scenarios[mode]?.includes(r.scenario)||!names.includes(r.target)||
    typeof r.restore!=="boolean"||(mode==="job"&&(r.restore||r.target!=="B")))return false;
  const replay=await evaluate(evidence,mode,r.scenario,r.target,r.restore);
  return receipt.sha256===replay.sha256&&await digest(r)===replay.sha256;
}


export function makeBundle(scenario="clean",target="B"){
  const files=structuredClone(reference),backup=structuredClone(reference);
  if(["missing","lost"].includes(scenario))delete files[target];
  if(scenario==="changed")files[target].revision=2;
  if(["lost","backup"].includes(scenario))backup[target].revision=2;
  return {format:"g1-bundle-v1",original:files,backup};
}

// Compare a compact JSON round-trip to reject duplicate keys, ambiguous numbers
// and noncanonical escapes. Allow indentation but preserve spaces inside strings.
export const maxBytes=65536;
export function parseBundle(text){
  if(typeof text!=="string"||new TextEncoder().encode(text).length>maxBytes)throw Error("size");
  const bundle=JSON.parse(text);
  const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  if(!object(bundle)||bundle.format!=="g1-bundle-v1"||
    Object.keys(bundle).some(k=>!["format","original","backup"].includes(k)))throw Error("format");
  let depth=0,quoted=false,escaped=false,compact="";
  for(const c of text){
    if(!quoted&&/\s/.test(c))continue;
    if(!quoted&&"{[".includes(c)&&++depth>12)throw Error("depth");
    if(!quoted&&"}]".includes(c))depth--;
    if(c==='"'&&!escaped)quoted=!quoted;
    escaped=c==="\\"&&!escaped;
    compact+=c;
  }
  if(JSON.stringify(bundle)!==compact)throw Error("encoding");
  for(const key of ["original","backup"]){
    if(bundle[key]==null)bundle[key]={};
    if(!object(bundle[key])||Object.keys(bundle[key]).some(k=>!names.includes(k)))throw Error("records");
  }
  return bundle;
}

export async function inspectBundle(text,restore=false){
  const bundle=parseBundle(text);
  const before=await archiveState(bundle.original,bundle.backup);
  const restored=[];
  if(restore)for(const item of before){
    if(item.primary!=="intact"&&item.secondary==="intact"){
      bundle.original[item.name]=structuredClone(bundle.backup[item.name]);
      restored.push(item.name);
    }
  }
  if(new TextEncoder().encode(JSON.stringify(bundle)).length>maxBytes)throw Error("size");
  const after=await archiveState(bundle.original,bundle.backup);
  const approved=after.every(x=>x.primary==="intact"&&x.secondary==="intact");
  return {bundle,before,after,restored,approved};
}

export function errorsAt(data,i){
  const errors=[0,1,2].map(k=>Math.max(...["A","B"].map(side=>{
    const x=data?.[side]?.samples?.[i]?.[k];
    return Number.isFinite(x)?Math.abs(x-reference[side].samples[i][k]):NaN;
  })));
  return {load:Math.max(errors[0],errors[1]),height:errors[2]};
}
