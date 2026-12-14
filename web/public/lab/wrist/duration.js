import {delays,delayKey,augmented,seeds,signature,signals} from "./protocol.js";
import {different,changes} from "./analysis.js";
import {names} from "./view.js";
import {outcomes} from "../step/analysis.js";
import {signed} from "../step/selection.js";
import {tr,surface} from "../step/charts.js";
import {$,text,dot,num,option,pretty} from "../step/panels.js";
import {save} from "../step/exports.js";

const labels={held:"Holds",error:"Mean error · mm",peak:"P95 peak · N"};
const xAt=(w,ms)=>44+(w-65)*ms/120;
const readValue=(r,key)=>key==="held"?r.held:key==="error"?r.errorMm.mean:r.peakN.p95;
const display=(r,key)=>key==="held"?pretty(r.held)+" / 1,024":key==="error"?num(r.errorMm.mean,3)+" mm":num(r.peakN.p95,1)+" N";
const get=(layers,method,seed,ms)=>layers[delayKey(ms)][signature(method,seed)];
const pair=(layers,seed,ms)=>augmented.map(method=>get(layers,method,seed,ms));
function chart(layers,seed,position,metric,p){
  const size=surface($("curve"));
  if(!size)return;
  const {c,w,h}=size,top=25,bottom=h-32;
  const band=augmented.map(method=>delays.map(ms=>{
    const values=seeds.map(s=>readValue(get(layers,method,s,ms),metric));
    return {x:xAt(w,ms),mean:values[seeds.indexOf(seed)],low:Math.min(...values),high:Math.max(...values)};
  }));
  const upper=Math.max(...band.flat().map(row=>row.high));
  const step=metric==="held"?200:metric==="error"?.5:50;
  const max=step*Math.ceil(upper/step);
  const y=value=>bottom-(bottom-top)*value/max;
  const label=(value,x0,y0,align,color=p.muted)=>{
    c.textAlign=align;c.fillStyle=color;c.fillText(value,x0,y0);
  };
  const path=(list,color,width,dash=[])=>{
    c.beginPath();
    list.forEach(([x0,y0],j)=>j?c.lineTo(x0,y0):c.moveTo(x0,y0));
    if(width){
      c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([]);
    }else{c.closePath();c.fillStyle=color;c.fill();}
  };
  const mark=xAt(w,position);
  c.fillStyle=p.muted+"0f";c.fillRect(xAt(w,50),top,xAt(w,120)-xAt(w,50),bottom-top);
  label(tr("Beyond training"),xAt(w,85),10,"center",p.muted);
  path([[xAt(w,50),top],[xAt(w,50),bottom]],p.muted,1,[3,4]);
  for(let j=0;j<=max+.0001;j+=step){
    path([[44,y(j)],[w-21,y(j)]],p.line,1);label(j,36,y(j),"right");
  }
  for(const ms of delays){
    if(w<470&&ms%20!==0)continue;
    label(ms+(ms===120?" ms":""),xAt(w,ms),h-12,"center",ms===position?p.ink:p.muted);
  }
  path([[mark,top],[mark,bottom]],p.ink,1.3);
  for(const [i,series] of band.entries()){
    const color=p.side[i];
    path([...series.map(r=>[r.x,y(r.high)]),...series.slice().reverse().map(r=>[r.x,y(r.low)])],color+"2c",0);
    path(series.map(r=>[r.x,y(r.mean)]),color,2.5,i?[6,4]:[]);
    series.forEach(({x,mean},j)=>{
      const d=delays[j]===position?5.5:3.8;
      c.beginPath();
      if(i)c.rect(x-d,y(mean)-d,d*2,d*2);
      else c.arc(x,y(mean),d,0,Math.PI*2);
      c.fillStyle=color;c.fill();c.lineWidth=1.5;c.strokeStyle=p.panel;c.stroke();
    });
  }
}
export function scan(read,choose,link){
  let layers,palette,ms=50;
  option($("scanMeasure"),Object.keys(labels),k=>labels[k]);
  option($("scanSeed"),seeds);
  const buttons=delays.map(delay=>{
    const b=document.createElement("button");
    b.append(delay);
    for(const method of augmented)b.append(document.createElement("i"));
    b.onclick=()=>change(delay);
    $("ribbon").append(b);
    return b;
  });
  function change(n){
    ms=read().scanMs=n;read().stat=$("scanMeasure").value;render();link();
  }
  function render(){
    if(!layers)return;
    const v=read(),seed=v.seed,key=$("scanMeasure").value;
    const selected=pair(layers,seed,ms);
    const desc=dot(ms+" ms",...selected.map((r,i)=>tr(names[augmented[i]])+" "+display(r,key)));
    text($("scanValue"),tr(labels[key]));
    text($("scanMeta"),ms+" ms");text($("scanID"),"#"+v.index);
    $("durationValue").value=ms;
    $("durationValue").setAttribute("aria-valuetext",desc);
    $("curve").setAttribute("aria-label",dot(tr("Outage length"),desc));
    for(const [j,b] of buttons.entries()){
      const signals=pair(layers,seed,delays[j]);
      b.setAttribute("aria-pressed",String(delays[j]===ms));
      const pieces=[delays[j]+" ms"];
      signals.forEach((r,i)=>{
        const mark=b.children[i],code=r.codes[v.index],ok=code==="H";
        mark.className=ok?i?"B":"A":"fail";text(mark,ok?"●":"×");
        pieces.push(tr(names[augmented[i]])+" "+tr(outcomes[code]));
      });
      b.title=b.ariaLabel=dot(...pieces);
    }
    ["left","right"].forEach((tag,i)=>{
      text($(tag+"Score"),display(selected[i],key));
      text($(tag+"State"),dot("#"+v.index,tr(outcomes[selected[i].codes[v.index]])));
    });
    const gain=changes(layers,delayKey(ms),...augmented,seed);
    text($("delta"),dot(tr("Net change"),"B − A",signed(gain.delta,0),tr("Holds")));
    $("otherDelay").disabled=different(...selected,v.index)===null;
    chart(layers,seed,ms,key,palette);
  }
  const pick=index=>{
    if(!layers||index==null)return;
    choose({a:augmented[0],b:augmented[1],s:delayKey(ms),index,restore:-1},true);
  };
  $("loadDelay").onclick=()=>pick(read().index);
  $("otherDelay").onclick=()=>{
    if(layers)pick(different(...pair(layers,read().seed,ms),read().index));
  };
  $("durationValue").oninput=e=>change(Number(e.target.value));
  $("curve").onclick=e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    ms=10*Math.max(0,Math.min(12,Math.round((e.clientX-rect.left-44)/(rect.width-65)*12)));
    change(ms);
  };
  $("scanMeasure").onchange=()=>change(ms);
  $("scanSeed").onchange=e=>choose({seed:Number(e.target.value)},false);
  $("scanCSV").onclick=()=>{
    if(!layers)return;
    const rows=["outageMs,seed,controller,placements,held,meanErrorMm,p95PeakN"];
    for(const n of delays)for(const seed of seeds)for(const method of augmented){
      const r=get(layers,method,seed,n);
      rows.push([n,seed,method,r.n,r.held,r.errorMm.mean,r.peakN.p95].join(","));
    }
    save("wrist-duration.csv",rows.join("\n")+"\n","text/csv");
  };
  return (data,p)=>{
    const v=read();layers=data?.layers;palette=p;
    ms=v.scanMs;
    $("scanMeasure").value=v.stat;
    $("scanSeed").value=v.seed;
    render();
  };
}
