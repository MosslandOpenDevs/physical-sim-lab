import {terrainName,nDraws} from "../protocol.js";
import {tr,dot,pretty} from "../plots.js";
import {$,text,element,pressed} from "../widgets.js";
import {download} from "../record.js";
import {setting} from "./study.js";
import {weightStudy,weightCSV} from "./weighting.js";

const leader=n=>n>0?"B":n<0?"A":"=";
function gap(n,units=true){
  const suffix=units?" "+tr("pp"):"";
  if(!n)return "0.0000"+suffix;
  const x=Math.abs(n);
  return leader(n)+"  "+(n>0?"+":"−")+(x<.00005?x.toExponential(2):x.toFixed(4))+suffix;
}

export function weightPanel(data,choose,current){
  let key,stats,item;
  const rows=Object.keys(terrainName).map(terrain=>{
    const line=element($("weightRows"),"div"),name=element(line,"span");
    const track=element(line,"i"),bar=element(track,"i"),rate=element(line,"b");
    track.setAttribute("aria-hidden","true");
    return (r,max)=>{
      text(name,dot(tr(terrainName[terrain]),pretty(r.trials)));
      text(rate,gap(r.pp,false));
      line.dataset.lead=leader(r.pp);
      bar.style.width=r.pp===0?"0":"max(2px,"+Math.abs(r.pp)*49/max+"%)";
      line.title=dot(tr("A only")+" "+pretty(r.onlyA),tr("B only")+" "+pretty(r.onlyB));
    };
  });
  const buttons=Array.from({length:nDraws},(_,d)=>{
    const button=element($("weightCuts"),"button");
    button.dataset.draw=d;
    element(button,"span",d+" ");
    const label=element(button,"b");
    button.onclick=()=>choose({omitDraw:d});
    return (cut,flip)=>{
      const symbol=(flip?"◇ ":"")+leader(cut.terrain);
      const name=dot(tr("Omitted draw")+" "+d,gap(cut.terrain),...(flip?[tr("Lead reversed")]:[]));
      button.title=name;
      button.setAttribute("aria-description",name);
      button.dataset.lead=leader(cut.terrain);
      button.dataset.flip=String(flip);
      pressed(button,item.draw===d);
      text(label,symbol);
    };
  });
  $("weightReset").onclick=()=>choose({omitDraw:-1});
  $("weightFlip").onclick=()=>{
    const flips=stats.terrainFlips;
    if(flips.length)choose({omitDraw:flips[(flips.indexOf(item.draw)+1)%flips.length]});
  };
  $("weightReplay").onclick=()=>{
    if(item.first>=0)choose({site:item.first,d:item.draw,ms:stats.rule==="time"?stats.value:600,
      span:"tail",metric:"support",rate:.01},true);
  };
  $("saveWeights").disabled=$("copyWeights").disabled=false;
  $("saveWeights").onclick=()=>download("g1-terrain-weights.csv",weightCSV(stats),"text/csv");
  $("copyWeights").onclick=async()=>{
    const url=current();url.hash="weights";
    try{
      await navigator.clipboard.writeText(url.href);
      text("copyWeights","Copied");setTimeout(()=>text("copyWeights","Copy weighting link"),1600);
    }catch{window.prompt(tr("Copy weighting link"),url.href);}
  };
  return v=>{
    const k=[v.a,v.b,v.rule,v.value].join("/");
    if(k!==key){stats=weightStudy(data,v);key=k;}
    item=stats.cuts[v.omitDraw]??stats.full;
    const {full,terrainFlips,placementFlips}=stats;
    text("weightCase",dot("A "+setting(v.a),"B "+setting(v.b),v.rule==="time"?v.value+" ms":"≥ "+v.value+" / 21").replaceAll(" ms","\u00a0ms"));
    text("weightUnit","B − A · "+tr("pp"));
    text("weightSize",pretty(item.total));
    const max=Math.max(...item.rows.map(r=>Math.abs(r.pp)));
    rows.forEach((draw,j)=>draw(item.rows[j],max));
    buttons.forEach((draw,j)=>draw(stats.cuts[j],terrainFlips.includes(j)));
    const all=item.draw===-1;
    const context=all?tr("All draws"):tr("Omitted draw")+" "+item.draw;
    text("weightChoice",context);
    for(const [key,k] of [["Site","placement"],["Terrain","terrain"]]){
      const el=$("by"+key);
      text(el,gap(item[k]));el.dataset.lead=leader(item[k]);
      text("full"+key,all?context:dot(tr("All draws"),gap(full[k])));
    }
    $("weightReset").disabled=all;
    $("weightFlip").disabled=!terrainFlips.some(d=>d!==item.draw);
    $("weightReplay").disabled=item.first<0;
    text("weightExample",all?"":item.first<0?"Both settings agree on every placement for this draw.":
      dot(tr("Omitted draw")+" "+item.draw,tr(terrainName[data.positions[item.first].terrain]),"#"+item.first));
    const score=(s,n)=>tr(s)+"  "+n+" / "+nDraws;
    text("weightCounts",dot(score("Equal weight per placement",placementFlips.length),
      score("Equal weight per terrain",terrainFlips.length)));
  };
}
