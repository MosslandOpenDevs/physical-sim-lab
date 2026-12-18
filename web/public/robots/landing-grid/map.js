import {highlights,baseline} from "./opponent.js";
import {marginPanel} from "./margin-panel.js";
import {presetOf,heights,rolls,poses,key,outcome,summarizePair,contactFailure} from "./protocol.js";
import {el,ms,node,signed,t} from "./elements.js";

const labels={
  left:["A+","Only A recovered"],right:["B+","Only B recovered"],
  fasterLeft:["A","A faster"],fasterRight:["B","B faster"],same:["=","Same time"],neither:["×","Neither recovered"],
  early:["✓","By deadline"],late:["+","After deadline"],contact:["×","Non-foot contact"],
  unstable:["!","No stable finish"],pass:["✓","Stable finish"],empty:["·","Not evaluated"],
};
const groups={difference:["left","right","fasterLeft","fasterRight","same","neither"],
  time:["early","late","contact","unstable"],contact:["pass","contact","unstable"]};
const score=row=>row?(row.failure?t(row.failure):ms(row.stableMs)):t("Not evaluated");
export function setupMap(state,tables,select,board){
  const updateMargins=marginPanel(state,tables,select,board);
  const grid=el("grid"),buttons=new Map();
  function code(i){
    const {a,b}=tables(),l=a.get(i),r=b.get(i);
    if(!l||!r)return "empty";
    if(state.layer==="difference")return outcome(l.stableMs,r.stableMs);
    if(r.failure)return r.failure===contactFailure?"contact":"unstable";
    if(state.layer==="time")return r.stableMs<=state.deadline?"early":"late";
    return "pass";
  }
  function description(index){
    const {a,b}=tables(),pose=poses[index];
    return pose.baseCm+" cm · "+signed(pose.rollDeg)+" · A "+score(a.get(index))+" · B "+score(b.get(index));
  }
  function read(index){el("read").textContent=description(index);}
  function choose(i,focus=false){
    select(poses[i]);
    if(focus)buttons.get(i)?.focus({preventScroll:true});
  }
  function paint(i,button=buttons.get(i)){
    if(!button)return;
    const selected=i===key(state),value=code(i);
    if(button.dataset.code!==value){
      button.dataset.code=value;
      button.textContent=labels[value][0];
    }
    const descriptionText=description(i)+" · "+t(labels[value][1]);
    button.setAttribute("aria-label",descriptionText);
    button.title=descriptionText;
    button.tabIndex=selected?0:-1;
    button.setAttribute("aria-pressed",selected);
  }
  grid.onpointerleave=()=>read(key(state));
  function render(){
    const reduced=state.zoom;
    buttons.clear();grid.replaceChildren();
    grid.classList.toggle("zoom",reduced);
    const start=Math.max(0,Math.min(rolls.length-11,rolls.indexOf(state.rollDeg)-5));
    const visible=reduced?rolls.slice(start,start+11):rolls;
    grid.style.setProperty("--n",visible.length);
    grid.append(node("span"));
    for(const r of visible)grid.append(node("span",(reduced||r%8===0)?r+"°":"","tick"));
    for(const h of heights.slice().reverse()){
      grid.append(node("span",h,"tick"));
      for(const r of visible){
        const i=key({baseCm:h,rollDeg:r});
        const button=node("button","","cell");
        buttons.set(i,button);
        button.dataset.index=i;
        button.onpointerenter=()=>read(i);
        button.onclick=()=>choose(i,true);
        button.onkeydown=event=>{
          const move={ArrowUp:[4,0],ArrowDown:[-4,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Home:[0,-32-r],End:[0,32-r]}[event.key];
          if(!move)return;
          event.preventDefault();
          const baseCm=h+move[0],rollDeg=r+move[1];
          if(heights.includes(baseCm)&&rolls.includes(rollDeg))choose(key({baseCm,rollDeg}),true);
        };
        paint(i,button);grid.append(button);
      }
    }
    el("zoom").textContent=reduced?"Full sweep":"Zoom in";
    el("zoom").setAttribute("aria-pressed",reduced);
    el("layer").value=state.layer;
    el("deadline").value=state.deadline;
    refresh();
  }
  function jump(id,options,sort=false){
    const button=el(id);
    button.disabled=!options.length;
    button.onclick=()=>{
      const at=options.indexOf(key(state));
      const next=options[(at+1)%options.length];
      if(next===undefined)return;
      select(poses[next],sort?"stable":"event");
      el("compare").scrollIntoView({block:"start"});
    };
  }
  const cards=Object.entries(highlights(new Map(),new Map())).map(([name])=>{
    const button=node("button"),value=node("b"),detail=node("small");
    button.dataset.side=name==="left"||name==="fasterLeft"?"a":"b";
    button.append(node("span",labels[name][1]),value,detail);
    el("highlights").append(button);
    return {name,button,value,detail};
  });
  function refresh(){
    updateMargins();read(key(state));
    const {a,b}=tables(),count=b.size;
    el("coverage").textContent=t("Evaluated")+" · "+count+" / 780";
    const base=baseline(state);
    const titleA=state.opponent?"#"+(state.opponent.rank??"—")+" · "+base.name:t(base.name);
    const titleB=presetOf(state.entry)==="example"?t("Hip gain 39"):t(presetOf(state.entry)?state.entry.name:"Test controller");
    el("matchA").textContent="A　"+titleA;
    el("matchB").textContent="B　"+titleB;
    const matches=highlights(a,b);
    for(const {name,button,value,detail} of cards){
      const items=matches[name];
      button.disabled=!items.length;
      value.textContent=count?items.length:"—";
      const current=items.findIndex(item=>item.index===key(state));
      const next=items[(current+1)%items.length];
      const pose=next&&poses[next.index];
      detail.textContent=pose?(next.delta!==null?"Δ "+ms(next.delta)+" · ":"")+pose.baseCm+" cm / "+signed(pose.rollDeg):"—";
      const preview=()=>buttons.get(next?.index)?.classList.add("suggested");
      const clear=()=>buttons.get(next?.index)?.classList.remove("suggested");
      button.onpointerenter=button.onfocus=preview;
      button.onpointerleave=button.onblur=clear;
      button.onclick=()=>{
        if(!next)return;
        select(pose,next.when);
        el("compare").scrollIntoView({block:"start"});
      };
    }
    const counts={empty:poses.length-count},splits=[],faults=[],slow=[];
    for(const [i,row] of b){
      const value=code(i);
      counts[value]=(counts[value]??0)+1;
      if(!a.has(i))continue;
      if(!!a.get(i).failure!==!!row.failure)splits.push(i);
      if(row.nonFootMs!==null||a.get(i).nonFootMs!==null)faults.push(i);
      if(row.stableMs!==null)slow.push(i);
    }
    jump("split",splits.sort((x,y)=>x-y));
    jump("fault",faults.sort((x,y)=>x-y));
    jump("slow",slow.sort((x,y)=>b.get(y).stableMs-b.get(x).stableMs||x-y),true);
    const legend=[...groups[state.layer],"empty"].filter(id=>counts[id]).map(id=>{
      const box=node("span"),[glyph,label]=labels[id],icon=node("i",glyph);
      icon.dataset.code=id;box.append(icon,t(label),node("b",counts[id]));
      return box;
    });
    el("legend").replaceChildren(...legend);
    el("until").textContent=ms(state.deadline);
    el("deadline").setAttribute("aria-valuetext",ms(state.deadline));
    for(const item of document.querySelectorAll("[data-ms]"))item.setAttribute("aria-pressed",+item.dataset.ms===state.deadline);
    const {common,valid,counts:c}=summarizePair(a,b,state.deadline);
    el("byTime").replaceChildren(...valid.map((n,i)=>{
      const box=node("div",undefined,"counter"),bar=node("span"),fill=node("i");
      fill.style.width=(count?n/count*100:0)+"%";
      bar.append(fill);box.append(i?"B":"A",bar,node("b",count?n+" / "+count:"—"));
      return box;
    }));
    const matched=common[0].passes;
    el("common").textContent=t("Matched passes")+" · "+matched+" / "+count;
    el("dist").replaceChildren(...["fasterLeft","same","fasterRight"].map((label,i)=>{
      document.querySelectorAll(".balance i")[i].style.width=(matched?100*c[label]/matched:0)+"%";
      return node("span",t(labels[label][1])+" · "+c[label]);
    }));
    el("comparison").replaceChildren(...["p90Ms","p95Ms"].map((field,i)=>{
      const row=node("div");
      row.append(node("span",i?"P95":"P90"),node("b","A "+ms(common[0][field])),node("b","B "+ms(common[1][field])));
      return row;
    }));
  }
  function byTime(t){
    state.deadline=t;el("deadline").value=t;
    if(state.layer!=="time"){state.layer="time";render();}
    else{for(const [i,button] of buttons)paint(i,button);refresh();}
  }
  el("zoom").onclick=()=>{state.zoom=!state.zoom;render();};
  el("layer").onchange=e=>{state.layer=e.target.value;render();};
  el("deadline").oninput=e=>byTime(+e.target.value);
  for(const button of document.querySelectorAll("[data-ms]"))button.onclick=()=>byTime(+button.dataset.ms);
  el("start").onclick=()=>{select({baseCm:40,rollDeg:8},166);el("compare").scrollIntoView({block:"start"});};
  return {render,paint,refresh};
}
