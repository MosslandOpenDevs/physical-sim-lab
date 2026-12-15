export const el=id=>document.getElementById(id);
export const t=source=>window.MossI18n?.t(source)??source;
export const ms=n=>n==null?"—":n.toLocaleString("en-US")+" ms";
export const signed=n=>(n>0?"+":"")+n+"°";
export const dark=()=>document.documentElement.dataset.theme==="dark";
export function node(tag,text,cls){
  const element=document.createElement(tag);
  if(text!==undefined)element.textContent=text;
  if(cls)element.className=cls;
  return element;
}
export function save(name,text,type="text/csv"){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=node("a");
  a.href=url;
  a.download=name;
  document.body.append(a);
  a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
export function message(text){
  el("message").textContent=text;
}
