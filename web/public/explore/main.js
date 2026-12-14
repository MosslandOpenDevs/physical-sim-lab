import {experiments} from "./experiments.js";

const get=selector=>document.querySelector(selector);
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const params=new URLSearchParams(location.search);
const domains=["All","Robotics","Industry","Buildings","Fundamentals","Challenges"];
let active=domains.includes(params.get("domain"))?params.get("domain"):"All";
const search=get("input"),method=get("#catalog select");
search.value=params.get("q")??"";
method.value=params.get("method")||"";
if(method.selectedIndex===-1) method.selectedIndex=0;
for(const domain of domains){
  const button=node("button",domain);
  button.dataset.key=domain;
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
  for(const button of get("#filters").children) button.setAttribute("aria-pressed",button.dataset.key===active);
  get("#participate").hidden=active!=="Challenges";
  const cards=get("#cards");
  cards.replaceChildren();
  const items=experiments.filter(item=>
    (active==="All"||item.domain===active||(active==="Challenges"&&item.challenge))&&
    (!method.value||item.method===method.value)&&
    [item.title,item.domain,item.description,item.method].flatMap(text => [
      text,...(window.MossMessages?.[text] || [])
    ]).join(" ").toLowerCase().includes(q));
  get("#count").textContent=items.length+" / "+experiments.length;
  if(!items.length){
    const reset=node("button","No matches · Clear filters");
    reset.onclick=()=>{active="All";method.value=search.value="";render();search.focus();};
    cards.append(reset);
  }
  const protocols={
    "Go2 landing":["landing","0.40 m drop at 8° roll","Hip, thigh and calf PD gains and offsets","Earliest sustained recovery for at least 0.40 s"],
    "G1 walking":["g1","8 s trial at 1.00 m/s","Six bilateral action scales and target offsets","Lowest speed RMSE among upright runs"],
    "FR3 column insertion":["fr3","121 sampled poses over 4 s","Joint 3 target and preparation fraction","Largest minimum clearance on successful routes"],
    "G1 low-grip recovery":["slip","Four courses, 8 s each","Speed ratio, hip scale and trigger position","Most clears, fewest falls, then fastest crossings"],
  };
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
    if(active==="Challenges"){
      const [path,trial,settings,metric]=protocols[item.title];
      const group=node("article","");
      const list=node("dl","");
      for(const [term,value] of [["Trial",trial],["Tune",settings],["Score",metric]]){
        list.append(node("dt",term),node("dd",value));
      }
      const entry=node("a","Entry format and example ↗");
      entry.href="https://github.com/MosslandOpenDevs/physical-sim-lab/tree/main/web/"+path+"-entries";
      group.append(card,list,entry);
      cards.append(group);
    }else cards.append(card);
  }
}
search.oninput=method.onchange=render;
render();
