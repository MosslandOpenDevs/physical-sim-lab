import {tr,dot,pretty} from "../plots.js";
import {$,text,twin,one,element,pressed} from "../widgets.js";
import {profile,setting} from "./study.js";
import {terrainName} from "../protocol.js";

const rules=["time","votes"];
const label=(rule,value)=>rule==="time"?value+" ms":"≥ "+value+" / 21";
const lead=n=>n===0?tr("Tied"):(n>0?"B +":"A +")+pretty(Math.abs(n));
const counts=point=>dot(tr("A only")+" "+pretty(point.onlyA),tr("B only")+" "+pretty(point.onlyB));
export function margins(data,choose){
  let key,report;
  const charts=twin("bars",$("margins")).map((el,i)=>{
    const rule=rules[i],box=one(el,".horizon"),title=one(el,"h3"),legend=one(el,".leadCounts");
    const read=one(el,".readout"),info=one(read,"strong"),detail=one(read,"span");
    const axis=one(el,".axis");
    for(const s of i?["1","5","11","16","21"]:["560","570","580","590","600 ms"])element(axis,"span",s);
    const describe=point=>{
      text(info,dot(label(rule,point.value),lead(point.net)));
      info.style.color=point.net>0?"var(--b)":point.net<0?"var(--a)":"var(--ink)";
      text(detail,counts(point));
    };
    let selected;
    const bars=Array.from({length:21},(_,j)=>{
      const btn=element(box,"button");
      const bar=element(btn,"i");
      const current=()=>report[rule][j];
      btn.onclick=()=>choose({rule,value:current().value,ms:i?600:current().value,span:"tail",rate:.01});
      btn.onpointerenter=btn.onfocus=()=>describe(current());
      btn.onpointerleave=btn.onblur=()=>describe(selected);
      return {btn,bar};
    });
    return v=>{
      const rows=report[rule],max=Math.max(1,...rows.map(r=>Math.abs(r.net)));
      const nA=rows.filter(r=>r.net<0).length,nB=rows.filter(r=>r.net>0).length;
      text(title,i?"Minimum checks passed":"Observation time");
      text(legend,dot(tr("A leads")+" "+nA,tr("B leads")+" "+nB,tr("Tied")+" "+(21-nA-nB)));
      for(const [j,{btn,bar}] of bars.entries()){
        const r=rows[j],s=dot(label(rule,r.value),lead(r.net),counts(r));
        btn.style.setProperty("--bar",r.net>0?"var(--b)":r.net<0?"var(--a)":"var(--quiet)");
        bar.style.height=r.net===0?"2px":"max(2px,"+Math.abs(r.net)/max*44+"%)";
        bar.style.top=r.net<0?"50%":"auto";
        bar.style.bottom=r.net<0?"auto":"50%";
        btn.title=s;btn.setAttribute("aria-label",s);
        btn.dataset.value=r.value;btn.dataset.net=r.net;
        pressed(btn,v.rule===rule&&v.value===r.value);
      }
      selected=rows.find(r=>r.value===(v.rule===rule?v.value:i?11:600));
      describe(selected);
    };
  });
  $("lastPair").onclick=()=>choose({a:6,b:5,terrain:"all",rule:"time",value:598,site:1879,d:13,ms:598,span:"tail",rate:.01,metric:"support"});
  $("goPair").onclick=()=>$("viewChange").click();
  return v=>{
    const k=[v.a,v.b,v.terrain].join("/");
    if(k!==key){key=k;report=profile(data,v);}
    text("titlePair",dot("A "+setting(v.a),"B "+setting(v.b)));
    text("where",v.terrain==="all"?"All terrains":terrainName[v.terrain]);
    for(const display of charts)display(v);
    const [before,end]=report.time.slice(-2);
    text("context",dot("598 ms   "+lead(before.net),"600 ms   "+lead(end.net),
      before.net*end.net<0?tr("The lead reverses in 2 ms."):tr("These are paired counts for this set of drops.")));
    $("goPair").disabled=$("viewChange").disabled;
  };
}
