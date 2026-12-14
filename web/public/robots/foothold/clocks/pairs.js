import {terrainName,nDraws} from "../protocol.js";
import {tr,dot,pretty,heat,heatInk} from "../plots.js";
import {$,text,element,options,pressed} from "../widgets.js";
import {order,times,setting,periods,evaluate,compare,rowOf,offset} from "./study.js";
import {margins} from "./margins.js";

const describe=k=>setting(k).replace(" ms","");
const short=(v)=>v.rule==="time"?v.value+" ms":"≥ "+v.value+" / 21";
const scope=t=>t==="all"?"All terrains":terrainName[t];
const ruleValues=rule=>rule==="time"?times:times.map((_,j)=>j+1);
const tiles=[["end","time",600],["penultimate","time",598],["majority","votes",11],["all","votes",21]];
const ids=["na","nb","both","neither"];
export function population(data,read,choose){
  const effects=margins(data,choose);
  let pop,summary,pairKey;
  const cells=[],buttons=[];
  const matrix=$("matrix");
  element(matrix,"span","A ↓ B →");
  for(const b of order)element(matrix,"span",describe(b).replace(" / "," /\n"),"col");
  for(const a of order){
    element(matrix,"span",describe(a),"row");
    for(const b of order){
      if(a===b){element(matrix,"span","—");continue;}
      const btn=element(matrix,"button");
      btn.onclick=()=>choose({a,b});
      btn.dataset.a=a;btn.dataset.b=b;
      cells.push({a,b,btn});
    }
  }
  element($("tiles"),"span","A");
  element($("tiles"),"span","B");
  for(const [j,ms] of times.entries()){
    const tile=element($("tiles"),"button");
    const marks=[element(tile,"span"),element(tile,"span")];
    tile.dataset.ms=ms;
    tile.onclick=()=>choose({value:ms,rule:"time",ms,span:"tail",rate:.01});
    buttons.push({tile,marks,j,ms});
  }
  const bar=ids.map(()=>element($("breakdown"),"i"));
  function tick(ms){
    for(const b of buttons)b.tile.classList.toggle("now",ms===b.ms);
  }
  function grid(v){
    const peak=Math.max(...pop.grid.flat());
    text("highest",pretty(peak));
    for(const {a,b,btn} of cells){
      const value=pop.grid[a][b],rate=peak?value/peak:0;
      text(btn,pretty(value));
      const label=dot("A "+setting(a),"B "+setting(b),pretty(value));
      btn.title=label;btn.setAttribute("aria-label",label);
      btn.style.setProperty("--cell",heat(rate));
      btn.style.setProperty("--text",heatInk(rate));
      pressed(btn,v.a===a&&v.b===b);
    }
  }
  function show(v,p){
    if(!pop||v.rule!==pop.rule||v.value!==pop.value||v.terrain!==pop.terrain){
      pop=evaluate(data,v);pairKey=null;
    }
    if(pairKey!==v.a*7+v.b){
      summary=compare(pop,v);
      pairKey=v.a*7+v.b;
    }
    options("terrain",["all",...Object.keys(terrainName)],scope);
    options("value",ruleValues(v.rule),value=>short({...v,value}));
    for(const id of ["terrain","rule","value"])$(id).value=String(v[id]);
    const row=rowOf(v);
    for(const {tile,marks,j,ms} of buttons){
      const left=data.history[offset(v.a,row)+j],right=data.history[offset(v.b,row)+j];
      for(const [i,flag] of [left,right].entries()){
        marks[i].classList.toggle("pass",!flag);
        text(marks[i],flag?"×":"✓");
      }
      pressed(tile,v.rule==="time"&&v.value===ms);
      const label=dot(ms+" ms","A "+tr(left?"Outside limits":"Supported"),"B "+tr(right?"Outside limits":"Supported"));
      tile.title=label;tile.setAttribute("aria-label",label);
    }
    for(const [key,rule,value] of tiles)pressed($(key),v.rule===rule&&v.value===value);
    text("when",short(v));tick(v.ms);
    grid(v);
    const {onlyA,onlyB,both,neither,changes}=summary;
    text("group",dot(tr(scope(v.terrain)),short(v)));
    text("comparison",dot("A "+setting(v.a),"B "+setting(v.b)));
    text("changes",pretty(changes.length));
    text("fraction","/ "+pretty(pop.count)+"  ·  "+(100*changes.length/pop.count).toFixed(2)+"%");
    const [step,period]=periods[v.a],other=periods[v.b];
    text("explainer",step===other[0]?"Only the control period changes. The solver uses the same step on both sides.":
      period===other[1]?"Only the physics step changes. Both runs update the controller every 2 ms.":
      "Both intervals change. This comparison cannot separate their effects.");
    const counts=[onlyA.length,onlyB.length,both,neither];
    for(const [i,n] of counts.entries()){
      text(ids[i],pretty(n));
      bar[i].style.width=n/pop.count*100+"%";
      bar[i].style.background=[p.a,p.b,p.aux,p.line][i];
    }
    $("onlyA").disabled=!onlyA.length;$("onlyB").disabled=!onlyB.length;
    $("viewChange").disabled=$("change").disabled=!changes.length;
    effects(v);
    $("change").max=Math.max(changes.length,1);
    $("change").value=changes.length?Math.max(1,changes.indexOf(row)+1):"";
    text("outOf"," / "+pretty(changes.length));
    if(!changes.length)text("reason","All matched pairs agree under this rule.");
    else if(v.rule==="votes")text("reason","Each run needs at least the selected number of passes. A pass at the last instant alone may not suffice.");
    else{
      let triangle=0;
      for(const r of changes){
        const k=(v.value-560)/2;
        if((data.history[offset(v.a,r)+k]^data.history[offset(v.b,r)+k])&32)triangle++;
      }
      text("reason",dot(pretty(triangle)+" / "+pretty(changes.length),tr("The contact triangle test also changes in these pairs. Other limits can change at the same time.")));
    }
  }
  function replay(row){
    if(row===undefined)return;
    const {value,rule}=read();
    choose({site:Math.floor(row/nDraws),d:row%nDraws,ms:rule==="time"?value:600,span:"tail",metric:"support",rate:.01},true);
  }
  for(const id of ["onlyA","onlyB"])$(id).onclick=()=>{
    const list=summary[id];
    replay(list[(list.indexOf(rowOf(read()))+1)%list.length]);
  };
  $("viewChange").onclick=()=>{
    if($("change").reportValidity())replay(summary.changes[Number($("change").value)-1]);
  };
  $("change").onkeydown=e=>{if(e.key==="Enter")$("viewChange").click();};
  $("terrain").onchange=()=>{
    const terrain=$("terrain").value,pos=data.positions[read().site];
    const site=terrain==="all"||terrain===pos.terrain?pos.index:data.terrains[terrain].start;
    choose({site,terrain});
  };
  const pick=(rule,value)=>choose({rule,value,ms:rule==="time"?value:600,span:"tail",rate:.01});
  $("rule").onchange=()=>pick($("rule").value,$("rule").value==="time"?600:11);
  $("value").onchange=()=>pick(read().rule,+$("value").value);
  for(const [id,rule,value] of tiles)$(id).onclick=()=>pick(rule,value);
  return {show,tick};
}
