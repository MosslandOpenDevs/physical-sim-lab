import {read} from "./resources.js";
import {sensitivity,thresholds,heldAt} from "./sensitivity.js";
import {players,signed} from "./selection.js";
import {titleOf,scenarioName} from "./analysis.js";
import {$,text,line,dot,num,option} from "./panels.js";
import {tr} from "./charts.js";

export function threshold(readView,change,load){
  let score,started=false;
  const control=$("limit");
  option(control,thresholds,um=>signed(um,0)+" µm");
  control.onchange=()=>{change(Number(control.value));refresh();};
  $("standard").onclick=()=>{change(0);refresh();};
  function refresh(){
    const v=readView();
    control.value=v.um;
    if(!score)return;
    const body=$("criteria").tBodies[0];body.replaceChildren();
    const c=thresholds.indexOf(v.um);
    for(const [i,player] of players(v).entries()){
      const run=score(player),stat=run.counts[c],base=run.counts[thresholds.indexOf(0)];
      const gap=run.rows[v.index][0];
      const difference=stat.wasm-base.wasm;
      const side=i?"B":"A";
      const row=line(body,[side,dot(tr(titleOf[player.controller]),player.seed,tr(scenarioName[player.scenario])),
        base.wasm,stat.wasm,signed(difference,0),stat.native,stat.onlyNative+stat.onlyWasm,
        Number.isFinite(gap.gap)?num(gap.gap*1000,5):"—",heldAt(gap.depth,gap.gap,v.um)?"Yes":"No"]);
      row.cells[0].className=side;
      const list=stat.changed;
      const button=$("near"+side);
      button.disabled=!list.length;
      button.onclick=()=>load(list.find(j=>j>v.index)??list[0]);
    }
    const panel=$("scoreBars");
    if(!panel.children.length){
      thresholds.forEach(um=>{
        const button=document.createElement("button");
        button.onclick=()=>{change(um);refresh();};
        for(let j=0;j<2;j++){
          const bar=document.createElement("i");bar.className=j?"B":"A";
          button.append(bar);
        }
        const label=document.createElement("b");
        label.textContent=signed(um,0);
        button.append(label);panel.append(button);
      });
    }
    const values=players(v).map(p=>score(p).counts);
    [...panel.children].forEach((button,i)=>{
      const a=values[0][i].wasm,b=values[1][i].wasm;
      const name=dot(signed(thresholds[i],0)+" µm","A "+a,"B "+b);
      button.title=name;button.setAttribute("aria-label",name);
      button.setAttribute("aria-pressed",String(c===i));
      button.children[0].style.height=a/10.24+"%";
      button.children[1].style.height=b/10.24+"%";
    });
    text($("scope"),tr(v.um<0?"Overlap allowed":v.um>0?"Positive gap required":"Original scoring rule"));
  }
  async function run(meta){
    if(started)return;
    started=true;
    const path="hold.json";
    const bytes=await read("data/"+path,meta.hashes[path]);
    const config=JSON.parse(new TextDecoder().decode(bytes));
    score=sensitivity(config,await read("data/hold.bin",meta.hashes["hold.bin"]),meta.hashes);
    $("activeRule").hidden=false;
    $("offlineRule").hidden=true;
    control.disabled=$("standard").disabled=false;
    refresh();
  }
  function connect(meta){
    const begin=()=>run(meta).catch(()=>{
      text($("offlineRule"),"Could not load the gap measurements. The main results are still available.");
    });
    if(typeof IntersectionObserver==="undefined"){begin();return;}
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      observer.disconnect();begin();
    },{rootMargin:"650px"});
    observer.observe($("sensitivity"));
  }
  return {connect,refresh};
}
