import {origin} from "./lesson.js";
export const el=id=>document.getElementById(id);
export const t=s=>window.MossI18n?.t(s)??s;
export const dark=()=>document.documentElement.dataset.theme==="dark";
export const part=(tag,value,cls)=>{
  const node=document.createElement(tag);
  if(value!==undefined)node.textContent=value;
  if(cls)node.className=cls;
  return node;
};
export const signed=n=>(n>0?"+":"")+n+"°";
export const ms=n=>n==null?"—":n.toLocaleString("en-US")+" ms";
export const pct=n=>n==null?"—":(100*n).toFixed(1)+"%";
export const condition=v=>v.baseCm+" cm · "+signed(v.rollDeg);
export const label=r=>r.stableMs===null?r.nonFootMs!==null?"Non-foot contact":"Unstable finish":"Settled";
export function save(name,data,type="application/json"){
  const a=part("a");
  a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
export const language=()=>document.documentElement.lang;
export function link(url){
  const dest=new URL(url,location.href);
  dest.searchParams.set("lang",language());dest.searchParams.set("theme",dark()?"dark":"light");
  if(document.body.dataset.package&&dest.origin===location.origin&&!dest.pathname.startsWith("/classroom/"))
    return new URL(dest.pathname.slice(1)+dest.search+dest.hash,origin).href;
  return dest.href;
}
export const text=(id,s)=>{if(el(id).textContent!==String(s))el(id).textContent=s;};
export function notice(message){text("notice",message);}
export function jump(target){
  const node=el(target);node.scrollIntoView({block:"start"});
  if(node.matches("[tabindex]"))node.focus({preventScroll:true});
}
