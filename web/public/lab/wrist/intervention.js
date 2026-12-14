import {seeds,restored,signature} from "./protocol.js";
import {different} from "./analysis.js";
import {names} from "./view.js";
import {tr} from "../step/charts.js";
import {signed,clock} from "../step/selection.js";
import {$,dot,option,pretty,text} from "../step/panels.js";
import {save} from "../step/exports.js";

const models=["Attention","AttentionBurst"];
const title=j=>clock(940+5*j);
const metrics=[
  ["original","No replacement"],["first","First missing reading"],["last","Last missing reading"],
  ["largest","Largest weight"],["uniform","Random choice"],["upper","Upper limit"],
];
function element(parent,tag,content="",cls=""){
  const node=document.createElement(tag);
  if(content!=="")text(node,content);
  node.className=cls;
  parent.append(node);
  return node;
}
export function intervention(read,choose){
  let info;
  const model=$("repairModel");
  option(model,models,k=>names[k]);
  option($("repairSeed"),seeds);
  function play(index,at){
    const method=model.value;
    choose({index,s:"tail",restore:at,at,scanMs:50,a:method,b:method,pair:true},true);
  }
  function render(data){
    if(!data)return;
    info=data;
    const v=read(),seed=v.seed;
    if(v.pair)model.value=v.a;
    $("repairSeed").value=seed;
    const key=signature(model.value,seed),series=data.repair.layers;
    const baseline=data.layers.tail[key],results=data.repair.strategies[key];
    text($("repairIndex"),"#"+v.index+" · "+tr("Last 50 ms"));
    const section=$("shifts");
    section.replaceChildren();
    const headings=element(section,"div","","shiftLabels");
    for(const word of ["Reading","Lost","Gained","Net change"])element(headings,"span",word);
    const bound=Math.max(1,...restored.flatMap(j=>[series[j][key].lost,series[j][key].gained]));
    for(const j of restored){
      const current=series[j][key],line=element(section,"div","","shiftLine");
      const select=element(line,"button",title(j));
      select.setAttribute("aria-pressed",String(v.pair&&v.restore===j));
      select.setAttribute("aria-label",dot(tr("Compare in 3D"),title(j),"#"+v.index));
      select.onclick=()=>play(read().index,j);
      for(const k of ["lost","gained"]){
        const n=current[k],button=element(line,"button",pretty(n),k);
        button.setAttribute("aria-label",dot(title(j),tr(k==="lost"?"Lost":"Gained"),n,tr("Show in 3D")));
        button.style.setProperty("--size",n*100/bound+"%");
        button.disabled=!n;
        button.onclick=()=>{
          const index=different(baseline,current,read().index,k==="lost"?-1:1);
          if(index!==null)play(index,j);
          else if(n===1)play(read().index,j);
        };
      }
      const net=current.gained-current.lost;
      element(line,"b",signed(net,0),net<0?"negative":"A");
    }
    const box=$("strategies");
    box.replaceChildren();
    for(const [prop,word] of metrics){
      const line=element(box,"div","",prop==="largest"?"accent":"");
      element(line,"span",word);
      element(line,"b",pretty(results[prop]));
      line.style.setProperty("--size",results[prop]/10.24+"%");
    }
    const at=restored[Number(results.choice[v.index])];
    text($("largest"),dot(tr("Use the largest weight"),"#"+v.index,title(at)));
    $("largest").onclick=()=>play(read().index,at);
  }
  $("repairSeed").onchange=e=>choose({seed:Number(e.target.value)});
  model.onchange=()=>{
    if(read().pair)choose({a:model.value,b:model.value});
    else render(info);
  };
  $("repairCSV").onclick=()=>{
    if(!info)return;
    const rows=["controller,seed,choice,restoredIndex,holds,gained,lost,meanErrorMm,p95PeakN"];
    for(const method of models)for(const seed of seeds){
      const key=signature(method,seed),r=info.repair.strategies[key];
      const row=(choice,n,total,stats={})=>rows.push([method,seed,choice,n,total,stats.gained,stats.lost,
        stats.errorMm?.mean,stats.peakN?.p95].join(","));
      for(const j of restored){
        const s=info.repair.layers[j][key];
        row("one",j,s.held,s);
      }
      for(const prop of ["original","largest","uniform","upper"])row(prop,null,r[prop],prop==="largest"?r:{});
    }
    save("wrist-replacement.csv",rows.join("\n")+"\n","text/csv");
  };
  return render;
}
