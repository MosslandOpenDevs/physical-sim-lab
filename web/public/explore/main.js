import {experiments} from "./experiments.js";
import {choose,domains,indexItems,listLink,models,protocols,savedIds} from "./catalog.js";
import {preview} from "./preview.js";

const get=selector=>document.querySelector(selector);
const node=(tag,text="")=>Object.assign(document.createElement(tag),{textContent:text});
const tr=text=>window.MossI18n?.t(text)??text;
const params=new URLSearchParams(location.search);
const storeKey="moss.experiments";
const search=get("#catalog input"),method=get("#catalog select"),cards=get("#cards");
const saved=get("#saved"),copy=get("#copy"),status=get("#copied");
const known=items=>value=>items.includes(value)?value:items[0];
const index=indexItems(window.MossMessages);
let active=known(domains)(params.get("domain"));
let pins=[],temporary=false;
try{pins=savedIds(localStorage.getItem(storeKey));}catch{temporary=true;}
const shared=savedIds(params.get("list"));
let source=shared.length?"shared":params.get("saved")==="1"?"saved":"all";
search.value=(params.get("q")??"").slice(0,100);
method.value=known(["",...models])(params.get("method"));
function clear(){
  search.value=method.value="";active="All";
}
function change(next){
  source=next;clear();render();
}
const list=()=>source==="shared"?shared:source==="saved"?pins:null;
const nothing=()=>source==="saved"&&!pins.length;
function save(values){
  pins=values;
  try{localStorage.setItem(storeKey,pins.join(","));}catch{temporary=true;}
}
function syncFilters(){
  const url=new URL(location.href);
  const next={domain:active==="All"?"":active,q:search.value.trim(),method:method.value,
    list:source==="shared"?shared.join(","):"",saved:source==="saved"?"1":""};
  for(const [key,value] of Object.entries(next)){
    if(value)url.searchParams.set(key,value);
    else url.searchParams.delete(key);
  }
  if(url.href!==location.href)history.replaceState(history.state,"",url);
}
function showInfo(){
  const custom=source==="shared";
  saved.setAttribute("aria-pressed",source==="saved");
  get("#saved .count").textContent=pins.length;
  copy.hidden=!(custom||pins.length);
  copy.textContent=custom?"Copy shared link":"Copy saved list link";
  status.replaceChildren();
  get("#guide").hidden=source==="all"&&!temporary;
  get("#merge").hidden=!custom||shared.every(id=>pins.includes(id));
  get("#back").hidden=source==="all";
  get("#listTitle").textContent=custom?"Shared experiments":source==="saved"?"My experiments":"Temporary list";
  get("#note").textContent=custom?"This link opens its own list. Add all of it or save individual experiments with the bookmark.":
    temporary?"Storage is unavailable. Copy your list link before leaving the page.":
    !pins.length?"Use the bookmark on an experiment to save it here. You can then share the list with a class or lab.":
    "Saved on this browser in the order you added them. Copy the link to share the full list.";
}
function labelBookmark(button,item){
  const selected=pins.includes(item.id);
  button.setAttribute("aria-pressed",String(selected));
  button.title=tr(selected?"Remove from my list":"Save experiment")+" · "+tr(item.title);
  button.setAttribute("aria-label",button.title);
}
function cardFor(item){
  const card=node("a"),group=node("article");
  group.dataset.id=item.id;
  card.href=item.url;
  const img=new Image();
  img.loading="lazy";img.decoding="async";img.alt="";
  img.src=item.art||"art/"+item.id+".webp";
  const key=node("div");key.className="classify";
  key.append(node("small",item.domain),node("span",item.method));
  if(item.challenge)key.append(node("em","Challenge"));
  const title=node("h3",item.title);
  title.append(node("span",item.art?"→":"↗"));
  card.append(img,key,title,node("p",item.description));
  if(!item.art){
    const viewer=node("small","MuJoCo Live · MJCF ↗");
    if(card.hostname==="live.mujoco.org"){
      const hint=node("span","External viewer · Landscape recommended");
      hint.className="viewer-hint";
      viewer.append(hint);
    }
    card.append(viewer);
  }
  const button=node("button");
  button.type="button";button.className="pin";
  button.append(saved.querySelector("svg").cloneNode(true));labelBookmark(button,item);
  button.onclick=()=>{
    save(pins.includes(item.id)?pins.filter(id=>id!==item.id):[...pins,item.id]);
    if(source==="saved"){
      const i=[...cards.children].indexOf(group);
      render();
      const after=cards.querySelectorAll(".pin");
      (after[i]||after[i-1]||saved).focus({preventScroll:true});
    }else{labelBookmark(button,item);showInfo();}
  };
  group.append(card,button);
  if(active==="Challenges"){
    const [path,trial,settings,metric]=protocols[item.title];
    const values=node("dl");
    for(const [term,value] of [["Trial",trial],["Tune",settings],["Score",metric]]){
      values.append(node("dt",term),node("dd",value));
    }
    const entry=node("a","Entry format and example ↗");
    entry.href="https://github.com/MosslandOpenDevs/physical-sim-lab/tree/main/web/"+path+"-entries";
    group.append(values,entry);
  }
  return group;
}
function render(){
  syncFilters();showInfo();
  const criteria={domain:active,q:search.value,method:method.value,list:list()};
  for(const button of get("#filters").children){
    const domain=button.dataset.key;
    button.setAttribute("aria-pressed",String(domain===active));
    button.lastChild.textContent=choose(index,{...criteria,domain}).length;
  }
  get("#participate").hidden=active!=="Challenges";
  const items=choose(index,criteria);
  cards.replaceChildren(...items.map(cardFor));
  get("#count").textContent=items.length+" / "+(criteria.list?.length??experiments.length);
  if(!items.length&&!nothing()){
    const reset=node("button","No matches · Clear filters");
    reset.onclick=()=>{clear();render();search.focus();};
    cards.append(reset);
  }
}
for(const domain of domains){
  const button=node("button");
  button.append(node("span",domain),node("span"));
  button.lastChild.className="count";
  button.dataset.key=domain;
  button.onclick=()=>{active=domain;render();};
  get("#filters").append(button);
}
get("#merge").onclick=()=>{
  save([...new Set([...pins,...shared])]);
  change("saved");saved.focus({preventScroll:true});
};
get("#back").onclick=()=>{change("all");search.focus({preventScroll:true});};
saved.onclick=()=>change(source==="saved"?"all":"saved");
copy.onclick=async()=>{
  const link=listLink(location.href,source==="shared"?shared:pins);
  try{
    await navigator.clipboard.writeText(link.href);
    status.textContent="Link copied";
  }catch{
    const manual=node("a","Open list to copy the address ↗");
    manual.href=link.href;
    status.replaceChildren(manual);
  }
};
function researchLink(){
  get("#research").textContent=({en:"Research & reproducibility",ko:"연구와 재현성",ja:"研究と再現性"})[document.documentElement.lang]+" →";
}
researchLink();
window.addEventListener("moss:display",()=>{
  researchLink();
  for(const group of cards.querySelectorAll("article"))
    labelBookmark(group.querySelector(".pin"),experiments.find(x=>x.id===group.dataset.id));
});
window.addEventListener("storage",e=>{
  if(e.key!==storeKey&&e.key!==null)return;
  pins=savedIds(e.newValue);render();
});
document.addEventListener("keydown",e=>{
  if(e.key!=="/"||e.altKey||e.ctrlKey||e.metaKey||e.target.closest("input,select,textarea,[contenteditable]"))return;
  e.preventDefault();search.focus();search.select();
});
search.oninput=method.onchange=render;
render();
preview();
