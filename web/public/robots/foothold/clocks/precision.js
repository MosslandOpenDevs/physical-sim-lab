// Display precomputed, one-update perturbations. No solver or controller
// override is applied to the live A/B replay at the top of the page.
import {asset} from "../../g1/assets.js";
import {tr,prepare,palette,dot,text as caption,path} from "../plots.js";
import {$,one,pressed,text,twin,point} from "../widgets.js";
import {download} from "../record.js";
import {study} from "./study.js";
export const precisionDigests={
  chromium:"8e1fd5ce76274a90b9ab3071b1483a685e8abd1d90dd1fbf20f0cd27f61338d3",
  webkit:"e0083533e87550fb715c06a8e419086802ef0fb4ac75ef4838ffd0ddf17c75d1",
};
export const firstTime=34,lastTime=598,nBins=(lastTime-firstTime)/2+1;
const signName=sign=>sign===1?"+1":"−1";
const name=data=>data.browser==="webkit"?"WebKit "+data.version:"Chrome "+data.version.split(".")[0];
const status=flags=>tr(flags?"Outside limits":"Supported");
const notation=n=>n===0?"0":n.toExponential(3).replaceAll("-","−");
export function summarize(report,info){
  const {rows,variants,mode,site,draw,physicsUs,feedbackUs}=report;
  if(report.study!==study||site!==1947||draw!==4||mode!==4||physicsUs!==500||feedbackUs!==2000||
    report.sourceSha256!==info.sourceSha256||!Object.hasOwn(precisionDigests,report.browser)||
    rows.length!==nBins||variants[0].name!=="hypot")throw Error("Unknown rounding experiment");
  const base=variants[0],changes=[0,0],torques=[0,0],last=[null,null];
  const bits=new DataView(new ArrayBuffer(8));
  const repr=x=>{bits.setFloat64(0,x);return bits.getBigUint64(0);};
  const levels=rows.map(({ms,value,trials},i)=>{
    if(ms!==i*2+firstTime||!(value>1e-10&&value<=1)||trials.length!==2)throw Error("Probe time");
    return trials.map((v,d)=>{
      if(v.sign!==d*2-1||repr(v.adjusted)-repr(value)!==BigInt(v.sign)||v.history.length!==21||
        v.history[20]!==v.flags||v.delta.length!==2||!v.delta.every(Number.isFinite)||
        (v.different>0)!==(v.first!=null)||v.maxUm<0||!(v.first===null||v.first>=ms))
        throw Error("Invalid perturbation");
      const changed=v.delta.some(Boolean),flipped=!v.flags!==!base.flags;
      if(!changed&&(flipped||v.maxUm||v.different))throw Error("Unchanged command");
      if(changed)torques[d]++;
      if(flipped){changes[d]++;last[d]=ms;}
      return flipped?2:changed?1:0;
    });
  });
  return {report,base,changes,torques,last,levels};
}
export function precisionCSV(results){
  const header=["browser","version","site","draw","stepUs","feedbackUs","updateMs","sign","original","adjusted",
    "torqueXNm","torqueYNm","deltaXNm","deltaYNm","firstCountChangeMs","changedCounts","maxUm",
    "originalContacts","contacts","areaMm2","normalN","baseFlags","flags","changedVerdict",
    ...Array.from({length:21},(_,k)=>"flags"+(560+2*k))];
  const lines=[header.join(",")];
  for(const {report,base} of results){
    const {browser,version,site,draw,physicsUs,feedbackUs}=report;
    for(const r of report.rows)for(const v of r.trials){
      lines.push([browser,version,site,draw,physicsUs,feedbackUs,r.ms,v.sign,r.value,v.adjusted,
        ...r.torque,...v.delta,v.first??"",v.different,v.maxUm,base.contacts,v.contacts,
        v.areaMm2,v.normalN,base.flags,v.flags,Number(!base.flags!==!v.flags),...v.history].join(","));
    }
  }
  return lines.join("\n")+"\n";
}
function chartSize(w){
  const small=w<525;
  const start=small?36:98,end=w-(small?34:81);
  return {small,start,end,step:(end-start)/nBins};
}
function draw(canvas,results,index,direction,p){
  const target=prepare(canvas);
  if(!target)return;
  const {w,h,c}=target,{small,start,end,step}=chartSize(w);
  const plot=(k,d)=>26+k*94+d*31;
  const mark=i=>start+(i+.5)*step;
  for(const [k,result] of results.entries()){
    const {report,changes,levels}=result;
    const y=plot(k,0);
    caption(c,dot(name(report),tr("Verdict changed"),(changes[0]+changes[1])+" / 566"),
      1,y-15,p.ink,13,"left",670,w-2);
    for(const d of [0,1]){
      const top=plot(k,d);
      const color=d===0?p.a:p.b;
      caption(c,signName(d*2-1)+(small?"":" ULP"),start-8,top+12,color,13,"right",730,start-10);
      caption(c,String(changes[d])+(small?"":" / 283"),end+6,top+12,p.ink,12,"left",680,w-end-7);
      c.fillStyle=p.surface;c.fillRect(start,top,end-start,24);
      for(const [i,l] of levels.entries()){
        const x=start+i*step,level=l[d],height=[3,11,24][level];
        c.fillStyle=level===2?color:level===1?p.muted:p.line;
        c.fillRect(x,top+24-height,Math.max(.75,step-.28),height);
      }
      if(d===direction){
        c.lineWidth=1.6;c.strokeStyle=p.ink;
        c.strokeRect(mark(index)-Math.max(2.5,step*.52),top-2,Math.max(5,step*1.04),28);
      }
    }
  }
  for(const ms of small?[34,172,314,456,598]:[34,100,200,300,400,500,598]){
    const x=mark((ms-firstTime)/2);
    path(c,[[x,h-24],[x,h-19]],p.muted);
    caption(c,String(ms),x,h-9,p.muted,11,"center",550,30);
  }
  caption(c,"ms",end+13,h-9,p.muted,11,"left",550,20);
}
export function precision(data,read,current,share){
  const cards=twin("ulpCard",$("ulpPairs"));
  let results;
  function show(){
    if(!results)return;
    const {probeMs:ms,neighbour:sign}=read(),index=(ms-firstTime)/2,direction=sign===-1?0:1;
    pressed($("minusUlp"),sign===-1);pressed($("plusUlp"),sign===1);
    $("ulpTime").value=ms;$("ulpTime").setAttribute("aria-valuetext",ms+" ms");
    $("ulpNow").value=dot(ms+" ms",signName(sign)+" ULP");
    $("prevUlp").disabled=ms===firstTime;$("nextUlp").disabled=ms===lastTime;
    draw($("ulpChart"),results,index,direction,palette());
    for(const [k,el] of cards.entries()){
      const {report,base}=results[k],row=report.rows[index],v=row.trials[direction];
      const set=(id,value)=>text(one(el,"."+id),value);
      set("engineName",name(report));
      const changed=Boolean(v.flags)!==Boolean(base.flags);
      el.dataset.changed=String(changed);
      set("newVerdict",status(base.flags)+" → "+status(v.flags));
      set("before",row.value.toPrecision(17));set("after",v.adjusted.toPrecision(17));
      set("torque",v.delta.map(notation).join(" / ")+" N·m");
      set("resultCount",base.contacts+" → "+v.contacts);
      set("maxUm",v.maxUm.toFixed(6)+" µm");
      set("changedFrames",v.different+" / 1,201");
      set("changedAt",v.first==null?"—":v.first+" ms");
    }
  }
  function select(ms,sign=read().neighbour){
    read().probeMs=Math.max(firstTime,Math.min(lastTime,Math.round(ms/2)*2));
    read().neighbour=sign;show();share();
  }
  function jump(last){
    const d=read().neighbour===1?1:0;
    const times=results[0].report.rows.map(r=>r.ms)
      .filter((_,i)=>results.some(r=>r.levels[i][d]===2));
    select((last?times.at(-1):times.find(t=>t>read().probeMs))??times[0]??firstTime);
  }
  $("ulpTime").oninput=e=>select(+e.target.value);
  $("prevUlp").onclick=()=>select(read().probeMs-2);
  $("nextUlp").onclick=()=>select(read().probeMs+2);
  $("plusUlp").onclick=()=>select(read().probeMs,1);
  $("minusUlp").onclick=()=>select(read().probeMs,-1);
  $("firstUlp").onclick=()=>select(34,-1);
  $("flipUlp").onclick=()=>jump(false);$("lastUlp").onclick=()=>jump(true);
  $("ulpChart").onpointerdown=e=>{
    const [x,y]=point(e),{start,step}=chartSize(e.currentTarget.clientWidth);
    const row=y%94;
    if(y>178||row<22||row>85)return;
    select(firstTime+2*Math.floor((x-start)/step),row<54?-1:1);
  };
  $("ulpCsv").onclick=()=>download("g1-rounding-1947.csv",precisionCSV(results),"text/csv");
  $("copyUlp").onclick=async()=>{
    const u=current();u.hash="precision";
    try{
      await navigator.clipboard.writeText(u.href);
      text("copyUlp","Copied");setTimeout(()=>text("copyUlp","Copy probe link"),1600);
    }catch{window.prompt(tr("Copy probe link"),u.href);}
  };
  async function start(){
    try{
      results=await Promise.all(Object.entries(precisionDigests).map(async([engine,digest])=>{
        const raw=await asset("../foothold/clocks/data/rounding-"+engine+".json",digest);
        const report=JSON.parse(new TextDecoder().decode(raw));
        if(report.browser!==engine||report.modelSha256!==data.digest("models/tiles-ankle.mjb"))throw Error("Model mismatch");
        return summarize(report,data.info);
      }));
      $("ulpReport").hidden=false;$("ulpMessage").hidden=true;$("copyUlp").disabled=false;
      show();
    }catch{
      text("ulpMessage","Could not load the rounding records.");
    }
  }
  return {show,start};
}
