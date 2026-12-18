import {key,version,modelSha256,presets,withGains,paramsOf,signature,stepMs,lastMs,maxScoreMs} from "./protocol.js";

import {cutoffs} from "./sensitivity.js";
export const angles=["isometric","side","front","detail"];
export const layers=["difference","time","contact"];
export const initial=()=>({
  baseCm:40,rollDeg:31,ms:1742,base:"reference",entry:structuredClone(presets.example),
  view:"isometric",shapes:false,locked:false,layer:"difference",deadline:500,cutoff:.95,zoom:false,
});
export function parseView(params){
  const next=initial();
  function owned(k){
    if(params.getAll(k).length!==1||!params.get(k).trim())throw new Error("Invalid view");
    return params.get(k);
  }
  const number=s=>{
    if(!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(s)||!Number.isFinite(+s))throw new Error("Invalid number");
    return +s;
  };
  if(params.has("v")&&owned("v")!==version||params.has("model")&&owned("model")!==modelSha256)
    throw new Error("Unsupported model or rules");
  if(params.has("g")){
    const values=owned("g");
    if(values.length>512||params.has("preset"))throw new Error("Invalid parameters");
    next.entry=withGains(values.split(",").map(number));
    if(signature(next.entry)===signature(presets.example))next.entry=structuredClone(presets.example);
  }
  if(params.has("preset")){
    const id=owned("preset");
    if(!Object.hasOwn(presets,id))throw new Error("Unknown preset");
    next.entry=structuredClone(presets[id]);
  }
  for(const [param,field] of [["height","baseCm"],["roll","rollDeg"],["ms","ms"],["deadline","deadline"]]){
    if(params.has(param))next[field]=number(owned(param));
  }
  if(params.has("cutoff"))next.cutoff=number(owned("cutoff"));
  if(!cutoffs.includes(next.cutoff))throw new Error("Unsupported cutoff");
  key(next);
  if(next.ms<0||next.ms>lastMs||next.ms%stepMs||next.deadline<0||next.deadline>maxScoreMs||next.deadline%stepMs)
    throw new Error("Invalid sample");
  for(const [field,choices] of [["base",["reference","damped"]],["view",angles],["layer",layers]]){
    if(params.has(field)){
      const item=owned(field);
      if(!choices.includes(item)&&!(field==="base"&&/^[a-f0-9]{64}$/.test(item)))throw new Error("Unknown view");
      next[field]=item;
    }
  }
  for(const field of ["zoom","shapes","locked"]){
    if(params.has(field)){
      if(!["0","1"].includes(owned(field)))throw new Error("Unknown flag");
      next[field]=owned(field)==="1";
    }
  }
  return next;
}

// Whitelist numeric settings. Display names, GitHub accounts, and unrelated URL fields stay local.
export function permalink(base,state,lang,theme){
  const next=new URL("./",base);
  const {baseCm,rollDeg,ms,view,shapes,layer,deadline,zoom,entry}=state;
  next.search=new URLSearchParams({v:version,model:modelSha256,height:baseCm,roll:rollDeg,ms,
    base:state.base,g:paramsOf(entry).join(","),view,shapes:+shapes,locked:+state.locked,cutoff:state.cutoff,layer,deadline,zoom:+zoom,lang,theme});
  parseView(next.searchParams);
  return next;
}
