import {experiments} from "./experiments.js";
import {choose,domains,groups,indexItems,listLink,models,protocols,savedIds,unknownIds} from "./catalog.js";
import {preview} from "./preview.js";
import {arrive,forget,press,settle} from "./place.js";

const get=selector=>document.querySelector(selector);
const node=(tag,text="")=>Object.assign(document.createElement(tag),{textContent:text});
const tr=text=>window.MossI18n?.t(text)??text;
const place=arrive();
const params=new URLSearchParams(location.search);
const storeKey="moss.experiments";
const search=get("#catalog input"),method=get("#catalog select"),cards=get("#cards");
const compact=get("#compact");
const smallList=matchMedia("(max-width:730px)");
let listChoice;
try{listChoice=sessionStorage.getItem("moss.catalog.compact");}catch{}
function density(){
  const on=listChoice==null?smallList.matches:listChoice==="yes";
  cards.classList.toggle("compact",on);
  compact.setAttribute("aria-pressed",String(on));
}
compact.onclick=()=>{
  listChoice=cards.classList.contains("compact")?"no":"yes";
  try{sessionStorage.setItem("moss.catalog.compact",listChoice);}catch{}
  hold(density);
};
smallList.addEventListener("change",density);
density();
const saved=get("#saved"),copy=get("#copy"),status=get("#copied");
// Phones and tablets start with the group names only. Wider screens have room for the rows.
const unfolded=new Set(place?.open??history.state?.open??
  (matchMedia("(min-width:961px)").matches?groups.map(group=>group.id):[]));
const known=items=>value=>items.includes(value)?value:items[0];
const index=indexItems(window.MossMessages);
let active=known(domains)(params.get("domain"));
let pins=[],temporary=false,settled=document.readyState==="complete";
try{pins=savedIds(localStorage.getItem(storeKey));}catch{temporary=true;}
const shared=savedIds(params.get("list"));
const asked=params.get("list"),unknown=unknownIds(asked).length>0;
// Nothing in the link was found. Show every experiment with a note about it.
let lost=unknown&&!shared.length;
let source=shared.length?"shared":params.get("saved")==="1"?"saved":"all";
search.value=(params.get("q")??"").slice(0,100);
method.value=known(["",...models])(params.get("method"));
function clear(){
  search.value=method.value="";active="All";
}
function change(next){
  source=next;lost=false;clear();render();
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
    list:source!=="shared"&&!lost?"":unknown?asked:shared.join(","),saved:source==="saved"?"1":""};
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
  copy.disabled=!(custom||pins.length);
  copy.textContent=custom?"Copy shared link":"Copy saved list link";
  status.replaceChildren();
  get("#guide").hidden=source==="all"&&!temporary&&!lost;
  get("#merge").hidden=!custom||shared.every(id=>pins.includes(id));
  get("#back").hidden=source==="all";
  get("#listTitle").textContent=lost?"Shared list not found":custom?"Shared experiments":source==="saved"?"My experiments":"Temporary list";
  get("#lost").hidden=!custom||!unknown;
  get("#guide .acts").hidden=lost;
  get("#note").textContent=lost?"No experiment matches this link, so all experiments are shown. Ask the sender for the link again.":
    custom?"This link opens its own list. Add all of it or save individual experiments with the bookmark.":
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
// A shorter list must not pull the page out from under the pressed control.
// Keep enough height below it for the current scroll position.
function hold(change){
  const y=scrollY,height=cards.offsetHeight;
  cards.style.minHeight=height+"px";
  change();
  // The challenge instructions above the cards can disappear in this
  // update. Measure the remaining page after the filter has settled.
  const rest=document.documentElement.scrollHeight-cards.offsetHeight;
  cards.style.minHeight=Math.max(0,Math.ceil(y+innerHeight-rest))+"px";
  if(scrollY!==y)scrollTo({top:y,behavior:"instant"});
}
function rowFor(item,level){
  const row=node("article"),link=node("a"),text=node("span");
  row.dataset.id=item.id;
  link.href=item.url;
  const img=new Image(216,144);
  img.loading=settled?"eager":"lazy";img.decoding="async";img.alt="";
  img.src="thumbs/"+item.id+".webp";
  const title=node(level,item.title),about=node("p",item.description),facts=node("small");
  facts.append(node("span",item.method));
  if(item.challenge)facts.append(node("em","Challenge"));
  if(!item.art){
    facts.append(node("span","MuJoCo Live · MJCF ↗"));
    const hint=node("span","External viewer · Landscape recommended");
    hint.className="viewer-hint";facts.append(hint);
  }
  text.append(title,about,facts);link.append(img,text);
  const button=node("button");
  button.type="button";button.className="pin";
  button.append(saved.querySelector("svg").cloneNode(true));labelBookmark(button,item);
  button.onclick=()=>{
    save(pins.includes(item.id)?pins.filter(id=>id!==item.id):[...pins,item.id]);
    if(source==="saved"){
      const i=[...cards.querySelectorAll("article")].indexOf(row);
      render();
      const after=cards.querySelectorAll(".pin");
      (after[i]||after[i-1]||saved).focus({preventScroll:true});
    }else{labelBookmark(button,item);showInfo();}
  };
  row.append(link,button);
  if(active==="Challenges"){
    const [path,trial,settings,metric]=protocols[item.title];
    const values=node("dl");
    for(const [term,value] of [["Trial",trial],["Tune",settings],["Score",metric]]){
      values.append(node("dt",term),node("dd",value));
    }
    const entry=node("a","Entry format and example ↗");
    entry.href="https://github.com/MosslandOpenDevs/physical-sim-lab/tree/main/web/"+path+"-entries";
    row.append(values,entry);
  }
  return row;
}
function rowsOf(items,level){
  const rows=node("div");
  rows.className="rows";
  rows.append(...items.map(item=>rowFor(item,level)));
  return rows;
}
function groupFor({id,title,about,items}){
  const group=node("details"),summary=node("summary"),name=node("h3",title);
  group.dataset.group=id;group.open=unfolded.has(id);
  const count=node("span",String(items.length));
  count.className="count";
  summary.append(name,node("span",about),count);
  summary.onclick=event=>{
    event.preventDefault();
    hold(()=>{group.open=!group.open;});
    if(group.open)unfolded.add(id);else unfolded.delete(id);
    history.replaceState({...history.state,open:[...unfolded]},"");
  };
  group.append(summary,rowsOf(items.map(key=>experiments.find(item=>item.id===key)),"h4"));
  return group;
}
function render(){
  hold(()=>{
    syncFilters();showInfo();
    const criteria={domain:active,q:search.value,method:method.value,list:list()};
    for(const button of get("#filters").children){
      const domain=button.dataset.key;
      button.setAttribute("aria-pressed",String(domain===active));
      button.lastChild.textContent=choose(index,{...criteria,domain}).length;
    }
    get("#participate").hidden=active!=="Challenges";
    const items=choose(index,criteria);
    // A search, a filter or a list shows its rows at once. Groups are for browsing.
    const browse=!criteria.list&&active==="All"&&!method.value&&!search.value.trim();
    cards.replaceChildren(...browse?groups.map(groupFor):[rowsOf(items,"h3")]);
    get("#count").textContent=items.length+" / "+(criteria.list?.length??experiments.length);
    if(!items.length&&!nothing()){
      const reset=node("button","No matches · Clear filters");
      reset.onclick=()=>{clear();render();search.focus();};
      cards.replaceChildren(reset);
    }
  });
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
  const lang=document.documentElement.lang;
  const essay=get("#purpose");
  essay.href="../"+({en:"why.html?lang=en",ko:"why-ko.html",ja:"why-ja.html"})[lang];
  essay.textContent=({en:"Why open source?",ko:"왜 오픈소스인가",ja:"公開する理由"})[lang];
  get("#research").textContent=({en:"Research & reproducibility",ko:"연구와 재현성",ja:"研究と再現性"})[document.documentElement.lang]+" →";
}
researchLink();
window.addEventListener("moss:display",()=>{
  researchLink();
  for(const row of cards.querySelectorAll("article"))
    labelBookmark(row.querySelector(".pin"),experiments.find(x=>x.id===row.dataset.id));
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
document.addEventListener("click",event=>{
  const link=event.target.closest("a");
  if(!link||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey)return;
  const row=link.closest("article"),area=row?.closest("#picks")?"#picks":"#cards";
  if(row?.firstElementChild===link)press(area+' [data-id="'+row.dataset.id+'"]',row,[...unfolded]);
  else if(link.id==="open")press("#open",link,[...unfolded]);
  else forget();
});
// The pictures in folded groups are about 2 kB each. Fetch them after the page.
function fetchRest(){
  settled=true;
  for(const img of cards.querySelectorAll("img"))img.loading="eager";
}
if(!settled)addEventListener("load",fetchRest,{once:true});
render();
preview();
delete document.documentElement.dataset.wait;
if(place)settle(place);
