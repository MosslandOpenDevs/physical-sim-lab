import {clearances,columns,coordinates,defaults,gapLabel,mapSize,names,offsets,policies,
  signed,testTimes,timed} from "./profile.js";
import {channels,unit} from "./charts.js";
import {category,pairedCounts,summarize} from "./results.js";

const el=id=>document.getElementById(id);
export const steps=[2000,1000,500,250];
const allowedViews=["cut","top","gap","arm"];
const outcomes=["Neither held","Only A held","Only B held","Both held"];
const symbols=["","A","B","+"];
const choose=(value,list,fallback)=>list.includes(value)?value:fallback;
function append(parent,tag,content){
  const child=document.createElement(tag);
  parent.append(child);
  child.textContent=content;
  return child;
}
function menu(input,values,label,initial){
  input.replaceChildren(...values.map(v=>new Option(label(v),String(v))));
  input.value=String(initial);
}

export function initial(query){
  const number=(key,list,fallback)=>query.get(key)?.trim()?choose(Number(query.get(key)),list,fallback):fallback;
  const view=choose(query.get("view"),allowedViews,"cut");
  const frame=Number(query.get("frame")??2000);
  let camera=query.get("camera")?.split(",").map(Number);
  const target=view==="arm"?[.36,.04,.34]:[0,0,0];
  const distance=camera?.length===3?Math.hypot(...camera.map((v,i)=>v-target[i])):NaN;
  if(!Number.isFinite(distance)||(view==="arm"?distance<.32||distance>3.6:distance<45||distance>330))camera=null;
  return {
    fixture:{dxMm:number("x",offsets,defaults.dxMm),dyMm:number("y",offsets,defaults.dyMm),
      clearanceMm:number("c",clearances,defaults.clearanceMm),timeMs:number("t",testTimes,defaults.timeMs)},
    policies:[choose(query.get("a"),policies,defaults.a),choose(query.get("b"),policies,defaults.b)],
    step:number("us",steps,defaults.step),view,frame:Number.isInteger(frame)&&frame>=0&&frame<=2000?frame:2000,
    camera,channel:number("ch",channels.map((_,i)=>i),0),inspect:query.get("zoom")==="1",
    speed:number("speed",[.1,.25,.5,1],1),
  };
}
export function link(state){
  const {dxMm:x,dyMm:y,clearanceMm:c,timeMs:t}=state.fixture;
  const page=new URL(location.href);
  page.hash="";
  page.search=new URLSearchParams({x,y,c,t,a:state.policies[0],b:state.policies[1],us:state.step,
    view:state.view,frame:state.frame,ch:state.channel,zoom:+state.inspect,speed:state.speed,
    lang:document.documentElement.lang,theme:document.documentElement.dataset.theme});
  if(state.camera&&["cut","arm"].includes(state.view)){
    page.searchParams.set("camera",state.camera.map(v=>v.toFixed(6)).join(","));
  }
  return page.href;
}

export function controls(state,refresh){
  const {fixture}=state;
  for(const [id,key,values] of [["clearance","clearanceMm",clearances],["tau","timeMs",testTimes],
      ["dx","dxMm",offsets],["dy","dyMm",offsets]]){
    menu(el(id),values,n=>id==="tau"?n+" ms":(id==="clearance"?gapLabel(n):signed(n))+" mm",fixture[key]);
    el(id).onchange=()=>{fixture[key]=Number(el(id).value);refresh();};
  }
  menu(el("step"),steps,n=>n/1000+" ms",state.step);
  el("step").onchange=()=>{state.step=Number(el("step").value);refresh();};
  menu(el("channel"),channels.map((_,i)=>i),i=>channels[i]+" · "+unit(i),state.channel);
  el("speed").value=state.speed;
  el("edit").onclick=()=>{
    const expanded=el("edit").getAttribute("aria-expanded")==="true";
    el("edit").setAttribute("aria-expanded",String(!expanded));
  };
  const cards=state.policies.map((controller,i)=>{
    const card=el("card").content.firstElementChild.cloneNode(true);
    el("comparison").append(card);
    const get=css=>card.querySelector(css);
    const label=i?"B":"A";
    get(".tag").textContent=label;
    get(".policy").setAttribute("aria-label",label+" controller");
    menu(get(".policy"),policies,n=>names[n],controller);
    get(".policy").onchange=()=>{state.policies[i]=get(".policy").value;refresh();};
    return {get,dd:card.querySelectorAll("dd"),label,card};
  });
  el("flip").onclick=()=>{fixture.timeMs=fixture.timeMs===testTimes[0]?testTimes[1]:testTimes[0];refresh();};
  function preset(a,x,y,c){
    Object.assign(fixture,{dxMm:x,dyMm:y,clearanceMm:c,timeMs:15});
    state.policies=[a,"Sweep"];
    Object.assign(state,{step:2000,frame:2000,inspect:false});
    refresh();
  }
  if(timed){
    for(const button of document.querySelectorAll("[data-inputs]")){
      const a=button.dataset.inputs;
      button.onclick=()=>{state.policies=[a,a+"Mix"];refresh();};
    }
  }else{
    el("tight").onclick=()=>preset("Dwell",.5,-3,.25);
    el("axial").onclick=()=>preset("Axial",4,.5,.5);
  }
  function sync(){
    for(const button of document.querySelectorAll("[data-inputs]")){
      const a=button.dataset.inputs;
      button.setAttribute("aria-pressed",String(state.policies[0]===a&&state.policies[1]===a+"Mix"));
    }
    el("fixtureLabel").textContent=gapLabel(fixture.clearanceMm)+" mm · τ "+fixture.timeMs+
      " ms · Δt "+state.step/1000+" ms\n"+coordinates(fixture.dxMm,fixture.dyMm);
    el("dx").value=fixture.dxMm;
    el("dy").value=fixture.dyMm;
    el("clearance").value=fixture.clearanceMm;
    el("tau").value=fixture.timeMs;
    el("step").value=state.step;
    cards.forEach(({get},i)=>{get(".policy").value=state.policies[i];});
    for(const button of el("modes").querySelectorAll("[data-mode]")){
      button.setAttribute("aria-pressed",String(state.view===button.dataset.mode));
    }
  }
  return {cards,sync};
}

export function renderTables(groups,selected,state,refresh){
  const [a,b]=state.policies;
  const counts=pairedCounts(groups,a,b);
  el("countA").textContent="A · "+(counts[1]+counts[3])+"/"+mapSize;
  el("countB").textContent="B · "+(counts[2]+counts[3])+"/"+mapSize;
  el("key").replaceChildren();
  counts.forEach((count,i)=>{
    const cell=append(el("key"),"div","");
    append(cell,"em",symbols[i]).dataset.case=i;
    append(cell,"span",outcomes[i]);
    append(cell,"b",count);
  });
  const buttons=[],fragment=document.createDocumentFragment();
  const readout=el("readout");
  function select(pair,keyboard=false){
    const {dxMm,dyMm}=pair[a];
    Object.assign(state.fixture,{dxMm,dyMm});
    refresh();
    if(!keyboard&&innerWidth<=1120)el("comparison").scrollIntoView({block:"start"});
  }
  const current=groups.indexOf(selected);
  const next=groups.slice(current+1).concat(groups.slice(0,current)).find(g=>g[a].held!==g[b].held);
  el("next").disabled=!next;
  el("next").onclick=()=>next&&select(next);
  groups.forEach((pair,i)=>{
    const {dxMm,dyMm}=pair[a];
    const result=category(pair[a],pair[b]);
    const button=append(fragment,"button",symbols[result]);
    const desc=coordinates(dxMm,dyMm)+" · "+outcomes[result];
    button.setAttribute("aria-label",desc);
    button.title=desc;
    button.dataset.case=result;
    button.setAttribute("aria-pressed",String(i===current));
    button.tabIndex=current===i?0:-1;
    if(current===i)readout.textContent=desc;
    button.onpointerenter=button.onfocus=()=>{readout.textContent=desc;};
    button.onkeydown=event=>{
      const col=i%columns;
      const move={ArrowLeft:col?-1:0,ArrowRight:col+1<columns?1:0,ArrowUp:-columns,ArrowDown:columns,
        Home:-col,End:columns-1-col}[event.key];
      if(move===undefined)return;
      event.preventDefault();
      const to=buttons[i+move];
      if(to){button.tabIndex=-1;to.tabIndex=0;to.focus();}
    };
    button.onclick=event=>select(pair,event.detail===0);
    buttons.push(button);
  });
  const keyboard=el("cells").contains(document.activeElement);
  el("cells").replaceChildren(fragment);
  if(keyboard)buttons[current].focus({preventScroll:true});
  el("cells").onpointerleave=()=>{readout.textContent=coordinates(state.fixture.dxMm,state.fixture.dyMm)+
    " · "+outcomes[category(selected[a],selected[b])];};
  el("board").replaceChildren();
  for(const name of policies){
    const rows=groups.map(group=>group[name]);
    const summary=summarize(rows);
    const tr=append(el("board"),"tr","");
    const controls=append(tr,"td","");
    for(const i of [0,1]){
      const letter=i?"B":"A";
      const button=append(controls,"button",letter);
      button.setAttribute("aria-label",letter+" · "+names[name]);
      button.setAttribute("aria-pressed",String(state.policies[i]===name));
      button.onclick=()=>{
        state.policies[i]=name;
        refresh();
        el("comparison").scrollIntoView({block:"start"});
      };
    }
    append(tr,"th",names[name]).scope="row";
    append(tr,"td",summary.held+" / "+mapSize).style.setProperty("--rate",100*summary.held/mapSize+"%");
    append(tr,"td",summary.seated+" / "+mapSize);
    append(tr,"td",summary.p95PeakN.toFixed(1)+" N");
    append(tr,"td",summary.meanImpulseNs.toFixed(2)+" N·s");
    append(tr,"td",rows.filter(r=>r.stepMask!==0&&r.stepMask!==15).length+" / "+mapSize);
  }
  el("resolutions").replaceChildren();
  steps.forEach((us,i)=>{
    const button=append(el("resolutions"),"button","");
    button.setAttribute("aria-pressed",String(us===state.step));
    append(button,"b",us/1000+" ms");
    for(const [letter,policy] of [["A",a],["B",b]]){
      const held=!!(selected[policy].stepMask&(1<<i));
      const mark=append(button,"span",letter+(held?" ✓":" ×"));
      mark.dataset.held=held;
      mark.setAttribute("aria-label",letter+" · "+(held?"Held":"Missed"));
    }
    button.onclick=()=>{state.step=us;refresh();};
  });
  const votes=[selected[a].votes,selected[b].votes].map(n=>n===null?"—":n+" / 3");
  const label=timed?"Single-seed holds at 0.25 ms":"Single-seed holds at 2 ms";
  el("seedNote").textContent=label+" · A "+votes[0]+" · B "+votes[1];
}
