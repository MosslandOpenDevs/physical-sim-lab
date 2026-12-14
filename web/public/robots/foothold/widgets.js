import {tr} from "./plots.js";
export const $=id=>document.getElementById(id);
export const one=(node,query)=>node.querySelector(query);
export const text=(node,word)=>{
  const el=typeof node==="string"?$(node):node;
  const label=tr(String(word));
  if(el.textContent!==label)el.textContent=label;
};
export const pressed=(node,value)=>node.setAttribute("aria-pressed",String(value));
export function element(root,tag,word,cls){
  const el=document.createElement(tag);
  if(word!==undefined)text(el,word);
  if(cls)el.className=cls;
  root.append(el);
  return el;
}
export function options(id,list,name=k=>k){
  const el=$(id),selected=el.value;
  el.replaceChildren(...list.map(k=>new Option(tr(String(name(k))),String(k))));
  if(list.map(String).includes(selected))el.value=selected;
}
export function clone(id,parent){
  const node=$(id).content.firstElementChild.cloneNode(true);
  parent.append(node);
  return node;
}
export function twin(id,parent){
  return [clone(id,parent),clone(id,parent)];
}
export function point(event){
  const box=event.currentTarget.getBoundingClientRect();
  return [event.clientX-box.left,event.clientY-box.top];
}
