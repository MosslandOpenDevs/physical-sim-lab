import {angles,durations,impulses,key,lastStep,onset,phases,settings} from "./protocol.js";

export const cameras=["oblique","front","side","plan","feet"];
const choices={
  mode:["timing","duration"],a:phases,b:phases,width:durations,angle:angles,j:impulses,
  window:["step","push","all"],rate:[.1,.25,.5,1],camera:cameras,
  metric:["pelvisZ","tiltDeg","vx","pelvisY","leftN","rightN"],
  estimate:["estimate","rounded","raw"],
};
export const initial=Object.freeze({
  mode:"timing",a:0,b:50,width:100,angle:90,j:24,ms:862,window:"step",rate:.25,
  camera:"oblique",metric:"pelvisZ",estimate:"estimate",ghost:false,geoms:false,orbit:null,
});
export const examples={
  timing:{},duration:{mode:"duration"},reversal:{mode:"duration",a:600,ms:772},
};
export const intervalMs=settings.step*1000;
export const signed=(v,d=0)=>(v>0?"+":"")+v.toFixed(d);
export const msText=v=>signed(v)+" ms";

export function fixtures(view){
  const same=view.mode==="timing";
  return [0,1].map(i=>({
    durationMs:same?view.width:durations[i],
    phaseMs:same&&i?view.b:view.a,
    directionDeg:view.angle,impulseNs:view.j,
  }));
}
export function pick(view,records){
  return fixtures(view).map(row=>records.get(key(row)));
}
export function limits(view){
  if(view.window==="push")return [-100,300];
  if(view.window==="step")return [-400,1600];
  const start=fixtures(view).map(row=>onset(row.phaseMs));
  return [-Math.min(...start)*intervalMs,(lastStep-Math.max(...start))*intervalMs];
}
export function bound(view,value=view.ms){
  const [lo,hi]=limits(view);
  return Math.min(hi,Math.max(lo,Math.round(value/intervalMs)*intervalMs));
}
export function parseSelection(params){
  const values={...initial};
  for(const [k,list] of Object.entries(choices)){
    if(!params.has(k))continue;
    const field=list.find(n=>String(n)===params.get(k));
    if(field!==undefined)values[k]=field;
  }
  const ms=params.get("ms")??"";
  if(/^-?\d{1,6}$/.test(ms))values.ms=Number(ms);
  values.ms=bound(values);
  for(const k of ["ghost","geoms"])values[k]=params.get(k)==="1";
  const input=params.get("orbit")??"";
  if(/^-?[\d.]+,-?[\d.]+,-?[\d.]+$/.test(input)&&input.length<66){
    const xyz=input.split(",").map(Number),r=Math.hypot(...xyz);
    if(r>=.54&&r<=8.01&&xyz[2]/r>=-.036)values.orbit=xyz;
  }
  return values;
}
export function query(view){
  const params=new URLSearchParams();
  for(const name of [...Object.keys(choices),"ms"])params.set(name,String(view[name]));
  for(const flag of ["ghost","geoms"])if(view[flag])params.set(flag,"1");
  if(view.orbit)params.set("orbit",view.orbit.map(v=>v.toFixed(6)).join(","));
  return params;
}
export const tick=(run,ms)=>onset(run.summary.phaseMs)+ms/intervalMs;
export const fallMs=row=>row.fallTime===null?null:Math.round(row.fallTime*1000)-settings.baseMs-row.phaseMs;
export const forceN=row=>Math.round(row.impulseNs*1000/row.durationMs);
