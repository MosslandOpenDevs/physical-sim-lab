import {dtUs,seeds,args,pitches,nDraws,nSites,angles,locate,paired,offset,key} from "./protocol.js";
import {mmChoices} from "./registration.js";

export const group={
  sites:"Two placements",ankle:"Lock or flex",upright:"Upright torque",step:"Time step",
};
export const metrics={
  travel:"Travel from contact · mm",normal:"Normal force · N",tilt:"Load tilt · °",
  support:"Support triangle · mm²",pitch:"Sole pitch · °",roll:"Sole roll · °",z:"Sole height · mm",
};
export const value={
  travel:r=>r.endSlideM*1000,normal:r=>r.normalN,tilt:r=>r.tilt*180/Math.PI,
  support:r=>r.area*1e6,pitch:r=>r.pitch*180/Math.PI,roll:r=>r.roll*180/Math.PI,z:r=>r.center[2]*1000,
};
export const layers=["motion","contact","sensor"];
export const speeds=[.05,.125,.25,.5,1];
export const opening=Object.freeze({
  a:489,b:505,d:29,k:3,us:2000,mode:"sites",ms:510,metric:"travel",view:"motion",
  pitch:40,seed:1731,method:"Pitch40",rate:.125,aim:"b",scale:"terrain",camera:null,dx:0,dy:0,
  weight:"site",region:"sites",basis:2000,center:4,outer:64,
});
export const inspect=Object.freeze({...opening,a:1585,b:1585,d:1,ms:600,aim:"a",mode:"step",metric:"support",view:"contact"});
export const pick=(data,site,yaw)=>{
  const p=data.positions[site],g=data.terrains[p.terrain];
  return locate(g,yaw,p.ix,p.iy);
};
export function parsed(q,data){
  const v={...opening};
  for(const [key,items] of Object.entries({weight:["site","family"],mode:Object.keys(group),metric:Object.keys(metrics),view:layers,
    aim:["a","b"],scale:["terrain","all"],region:["sites","terrains",...Object.keys(data.terrains)],method:args})){
    if(items.includes(q.get(key)))v[key]=q.get(key);
  }
  for(const [key,items] of Object.entries({seed:seeds,us:dtUs,basis:dtUs,k:[0,1,2,3],pitch:pitches,rate:speeds,dx:mmChoices,dy:mmChoices})){
    if(q.has(key)&&q.get(key).trim()!==""&&items.includes(+q.get(key)))v[key]=+q.get(key);
  }
  for(const [key,max] of [["a",nSites-1],["b",nSites-1],["ms",600],["d",nDraws-1]]){
    const val=q.get(key);
    if(/^\d{1,4}$/.test(val)&&+val<=max)v[key]=+val;
  }
  const a=data.positions[v.a],b=data.positions[v.b];
  const center=q.get("center"),outer=q.get("outer");
  if(/^\d{1,3}$/.test(center)&&/^\d{1,3}$/.test(outer)&&+center + +outer<=100){
    v.center=+center;v.outer=+outer;
  }
  if(a.terrain!==b.terrain||a.yaw!==b.yaw)v.b=v.a;
  if(v.method.startsWith("Pitch"))v.method="Pitch"+v.pitch;
  else v.pitch=40;
  if(v.mode!=="sites")v.aim="a";
  if(v.mode==="step"||v.us===2000)v.ms=2*Math.round(v.ms/2);
  if(q.has("camera")){
    const values=q.get("camera").split(",").map(Number);
    if(values.length===3&&values.every(Number.isFinite)&&Math.abs(values[0])<=3.142&&
       values[1]>=.05&&values[1]<=Math.PI/2&&values[2]>=.35&&values[2]<=4)v.camera=values;
  }
  return v;
}
export function query(v){
  const q=new URLSearchParams();
  for(const k of Object.keys(opening))if(v[k]!=null)q.set(k,v[k]);
  return q;
}
export function url(v){
  const u=new URL(location.href),q=query(v);
  q.set("lang",document.documentElement.lang);
  q.set("theme",document.documentElement.dataset.theme);
  u.search=q.toString();
  return u;
}
export function settings(v){
  const a={site:v.a,k:v.k,us:v.us},b={...a};
  if(v.mode==="sites")b.site=v.b;
  if(v.mode==="ankle"){a.k=1;b.k=3;}
  if(v.mode==="upright"){a.k=2;b.k=3;}
  if(v.mode==="step"){a.us=2000;b.us=1000;}
  return [a,b];
}
export function focus(data,v){
  const pair=settings(v),site=data.positions[v.a],g=data.terrains[site.terrain];
  const both=paired(data,...pair);
  const scans=pair.map(c=>offset(data,c.site,v.pitch));
  const changed=scans[0].values.reduce((n,h,i)=>n+Number(Math.abs(h-scans[1].values[i])>1e-9),0);
  const method=key(v.method,v.seed),predictions=pair.map(c=>data.predictions[method][c.site]);
  return {...both,pair,g,site,scans,changed,predictions,method,positions:pair.map(c=>data.positions[c.site])};
}
export function preset(data,v,name,yaw){
  const g=data.terrains[name];
  const defaults=g.block===1?[0,0]:[Math.floor(g.block/2),Math.min(g.block-1,Math.floor(g.block/2)+1)];
  const start=g.start+angles.indexOf(yaw)*g.block;
  const candidates=data.report.sampling[name][String(v.pitch)].examples.filter(([i])=>data.positions[i].yaw===yaw);
  const [a,b]=candidates[0]??defaults.map(i=>i+start);
  return {a,b,d:0,aim:v.mode==="sites"?"b":"a"};
}
export function next(arr,at){
  return arr.find(i=>i>at)??arr[0]??at;
}
