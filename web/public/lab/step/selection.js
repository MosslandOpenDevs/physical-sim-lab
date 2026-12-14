import {passes,policies,scenarios,seeds,clearances,offsets,times} from "./protocol.js";
import {fixtureAt,indexOf,idOf,pairCode} from "./analysis.js";
import {thresholds} from "./sensitivity.js";

export const cases={
  passes:{index:141,a:"Flow1",b:"Flow16"},
  simple:{index:582,a:"Mean",b:"Regressor"},
  frozen:{index:592,a:"Regressor",b:"Regressor",rb:"frozen"},
  direction:{index:104,a:"Aligned",b:"Mean"},
  integrator:{index:992,a:"Mean",b:"Mean",ra:"coarse"},
};
export const start={
  ...cases.passes,ra:"clean",rb:"clean",sa:1731,sb:1731,frame:2000,speed:.5,
  view:"cut",camera:null,metric:"depth",channel:2,iteration:16,align:"goal",zoom:false,
  cross:0,at:null,um:0,
};
export const choice={
  a:policies,b:policies,ra:Object.keys(scenarios),rb:Object.keys(scenarios),
  sa:seeds,sb:seeds,view:["cut","arm","section"],metric:["depth","forceN","margin"],
  speed:[.1,.25,.5,1,2],align:["goal","tip"],
};
export const fields={x:["dxMm",offsets],y:["dyMm",offsets],t:["timeMs",times],c:["clearanceMm",clearances]};
export const channels=["Fx","Fy","Fz","Tx","Ty","Tz"];
export const clock=i=>(i*.002).toFixed(3)+" s";
export const signed=(n,k=2)=>(n>0?"+":"")+n.toFixed(k);
export const preset=key=>({...start,...cases[key]});
export const fix=v=>fixtureAt[v.index];
export const updateFixture=(v,k,n)=>indexOf({...fix(v),[fields[k][0]]:n});
export const compare=(v,side)=>({
  controller:v[side],seed:passes(v[side])?v["s"+side]:null,scenario:v["r"+side],
});
export const players=v=>["a","b"].map(side=>compare(v,side));
export const sweep=(v,layers)=>players(v).map(p=>layers[p.scenario][idOf(p)]);
export const bounds=v=>v.zoom?[924,1076]:[0,2000];
export const clamp=(v,i)=>Math.round(Math.max(bounds(v)[0],Math.min(bounds(v)[1],i)));
export function nearestSplit(v,layers){
  const [a,b]=sweep(v,layers);
  for(let j=1;j<1024;j++){
    const i=(v.index+j)%1024;
    const code=pairCode(a.codes[i],b.codes[i]);
    if(code===1||code===2)return i;
  }
  return null;
}
export function parse(params){
  const v={...start},f={...fix(start)};
  for(const [k,[field,values]] of Object.entries(fields)){
    const raw=params.get(k);
    if(raw&&values.includes(Number(raw)))f[field]=Number(raw);
  }
  v.index=indexOf(f);
  for(const [field,values] of Object.entries(choice)){
    const value=values.find(x=>String(x)===params.get(field));
    if(value!==undefined)v[field]=value;
  }
  for(const [field,max] of [["frame",2000],["iteration",16],["channel",5],["cross",6],["at",100]]){
    const s=params.get(field)??"";
    if(/^\d{1,4}$/.test(s)&&Number(s)<=max)v[field]=Number(s);
  }
  v.zoom=params.get("zoom")==="1";
  if(thresholds.includes(Number(params.get("um"))))v.um=Number(params.get("um"));
  if(v.zoom&&!params.has("frame"))v.frame=1040;
  v.frame=clamp(v,v.frame);
  const orbit=params.get("camera")??"";
  if(v.view!=="section"&&/^-?[\d.]+,-?[\d.]+,-?[\d.]+$/.test(orbit)&&orbit.length<65){
    const p=orbit.split(",").map(Number);
    const aim=v.view==="arm"?[.36,.04,.34]:[0,0,0];
    const radius=Math.hypot(...p.map((x,j)=>x-aim[j]));
    if(v.view==="arm"?radius>=.319&&radius<=3.601:radius>=44.99&&radius<=330.01)v.camera=p;
  }
  return v;
}
export function query(v){
  const q=new URLSearchParams();
  for(const [key,[name]] of Object.entries(fields))q.set(key,fix(v)[name]);
  for(const key of [...Object.keys(choice),"frame","channel","iteration"])q.set(key,v[key]);
  if(v.zoom)q.set("zoom","1");
  if(v.cross)q.set("cross",v.cross);
  if(v.um)q.set("um",v.um);
  if(v.at!==null)q.set("at",v.at);
  if(v.camera&&v.view!=="section")q.set("camera",v.camera.map(n=>n.toFixed(6)).join(","));
  return q;
}
export function target(v,hash=""){
  const url=new URL(location.href);
  const q=query(v);
  q.set("lang",document.documentElement.lang);
  q.set("theme",document.documentElement.dataset.theme);
  url.search=q.toString();url.hash=hash;
  return url;
}
