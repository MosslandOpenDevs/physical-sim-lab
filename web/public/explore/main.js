import {experiments} from "./experiments.js";

const get=selector=>document.querySelector(selector);
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const params=new URLSearchParams(location.search);
const domains=["All","Robotics","Industry","Buildings","Fundamentals","Challenges"];
let active=domains.includes(params.get("domain"))?params.get("domain"):"All";
const search=get("input"),method=get("select");
search.value=params.get("q")??"";
method.value=params.get("method")||"";
if(method.selectedIndex===-1) method.selectedIndex=0;
for(const domain of domains){
  const button=node("button",domain);
  button.onclick=()=>{active=domain;render();};
  get("#filters").append(button);
}
function render(){
  const q=search.value.trim().toLowerCase();
  const url=new URL(location.href);
  for(const [key,value] of Object.entries({domain:active==="All"?"":active,q,method:method.value})){
    if(value) url.searchParams.set(key,value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null,"",url);
  for(const button of get("#filters").children) button.setAttribute("aria-pressed",button.textContent===active);
  const cards=get("#cards");
  cards.replaceChildren();
  const items=experiments.filter(item=>
    (active==="All"||item.domain===active||(active==="Challenges"&&item.challenge))&&
    (!method.value||item.method===method.value)&&
    [item.title,item.domain,item.description,item.method].join(" ").toLowerCase().includes(q));
  get("#count").textContent=items.length+" / "+experiments.length;
  if(!items.length){
    const reset=node("button","No matches · Clear filters");
    reset.onclick=()=>{active="All";method.value=search.value="";render();search.focus();};
    cards.append(reset);
  }
  for(const item of items){
    const card=document.createElement("a");
    card.href=item.url;
    if(item.art){
      const img=new Image();
      img.alt="";img.loading="lazy";img.src=item.art;
      card.append(img);
    }
    const meta=node("small",item.domain+" / "+item.method);
    if(item.challenge) meta.append(node("em","Challenge"));
    card.append(meta,node("h3",item.title+(item.art?" →":" ↗")),node("p",item.description));
    cards.append(card);
  }
}
search.oninput=method.onchange=render;
render();
