import {grid,signals,methods,seeds,stale,label,extended,augmented,temporal} from "./protocol.js";
import {named,id} from "./analysis.js";
import {parse as common} from "../step/selection.js";

export const controls=[...methods,"Ridge"];
export const names={...label,...named};
export const opening={index:206,a:"Attention",b:"AttentionBurst",seed:1731,s:"tail",at:23,restore:-1,
  frame:2000,view:"cut",speed:.5,metric:"depth",camera:null,zoom:false,scanMs:50,stat:"held",pair:false};
export const comparable=v=>v.s==="tail"&&v.restore>=20&&v.restore<=24&&temporal(v.a)&&v.a===v.b;
export const replaced=(v,i)=>v.pair&&!i?-1:v.restore;
export const players=v=>[v.a,v.b].map(method=>({
  method,seed:methods.includes(method)?v.seed:null,scenario:v.s,
}));
export const canRestore=v=>methods.includes(v.a)&&methods.includes(v.b)&&stale(v.s,v.at);
export function parse(q){
  const {frame,view,speed,metric,zoom,camera}=common(q);
  const v={...opening,frame,view,speed,metric,zoom,camera};
  for(const [k,keys] of Object.entries({a:controls,b:controls,s:Object.keys(signals),seed:seeds,stat:["held","error","peak"]})){
    const value=keys.find(x=>String(x)===q.get(k));
    if(value!==undefined)v[k]=value;
  }
  if(extended(v.s)){
    if(!augmented.includes(v.a))v.a=augmented[0];
    if(!augmented.includes(v.b))v.b=augmented[1];
  }
  for(const [k,field,max] of [["i","index",1023],["at","at",24],["restore","restore",24]]){
    const value=q.get(k)??"";
    if(/^\d{1,4}$/.test(value)&&Number(value)<=max)v[field]=Number(value);
  }
  if(!methods.includes(v.a)||!methods.includes(v.b)||!stale(v.s,v.restore))v.restore=-1;
  v.pair=q.get("pair")==="1"&&comparable(v);
  if(!q.has("at"))v.at=v.restore>=0?v.restore:Math.min(24,signals[v.s].start+3);
  v.scanMs=v.s==="middle"?50:signals[v.s].length*10;
  if(q.get("scanMs")&&/^\d{1,3}$/.test(q.get("scanMs"))&&Number(q.get("scanMs"))<=120&&Number(q.get("scanMs"))%10===0)
    v.scanMs=Number(q.get("scanMs"));
  return v;
}
export function query(v){
  const q=new URLSearchParams({i:v.index});
  for(const k of ["s","seed","a","b","frame","at","speed","view","metric","scanMs","stat"]){
    // A share URL never includes personal commands or depends on local memory.
    q.set(k,v[k]==="Local"?"Ridge":v[k]);
  }
  if(v.restore>=0)q.set("restore",v.restore);
  if(v.pair)q.set("pair",1);
  if(v.zoom)q.set("zoom",1);
  if(v.camera&&v.view!=="section")q.set("camera",v.camera.map(z=>z.toFixed(6)).join(","));
  return q;
}
export function target(v){
  const url=new URL(location.href),q=query(v);
  q.set("lang",document.documentElement.lang);
  q.set("theme",document.documentElement.dataset.theme);
  url.search=q.toString();
  return url;
}
export function layersFor(v,layers,local,repair){
  return players(v).map((p,i)=>p.method==="Local"?local?.[v.s]?.stats:
    v.pair&&i?repair.layers[v.restore][id(p)]:layers[v.s][id(p)]);
}
export const sampleSeconds=j=>1.88+.01*j;
export const fixture=v=>grid[v.index];
