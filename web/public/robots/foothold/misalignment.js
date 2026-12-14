import {asset} from "../g1/assets.js";
import {mmChoices,shiftedScan,applyModel,checkScores,rowIndex,scanPair} from "./registration.js";
import {download} from "./record.js";
import {pitches,summary,flag,nDraws} from "./protocol.js";
import {tr,percent,dot,locationText,heat,shiftPlot,prepare,heatInk} from "./plots.js";
import {$,text,element,twin,one,pressed} from "./widgets.js";

const sign=v=>v>0?"+"+v:String(v);
const coordinates=(x,y)=>"X "+sign(x)+"   /   Y "+sign(y)+" mm";
export function registration(data,read,choose){
  const get=path=>asset("../foothold/data/"+path,data.digest(path));
  const json=async file=>JSON.parse(new TextDecoder().decode(await get(file)));
  const boxes=twin("shiftSide",document.querySelector(".shiftPair"));
  let report,metadata,jobs=new Map(),last="",active=0;
  const panels=pitches.map(pitch=>{
    const box=element($("matrices"),"div","","shiftGrid");
    const label=element(box,"strong");
    element(box,"span","Y↑");
    for(const x of mmChoices)element(box,"span",sign(x));
    const targets=[];
    for(const dy of mmChoices.slice().reverse()){
      element(box,"span",sign(dy));
      for(const dx of mmChoices){
        const button=element(box,"button","—");
        button.disabled=true;
        button.onclick=()=>choose({pitch,method:"Pitch"+pitch,dx,dy});
        targets.push({button,dx,dy});
      }
    }
    return {pitch,targets,label};
  });
  function grid(v){
    const key=[document.documentElement.lang,v.seed,v.pitch,v.dx,v.dy].join();
    if(last===key)return;
    last=key;
    for(const {pitch,targets,label} of panels){
      const series=report.aggregates["Pitch"+pitch+"-"+v.seed];
      text(label,dot(pitch+" mm",tr("Mean"),series.all.brier.toFixed(4)));
      for(const {button,dx,dy} of targets){
        const row=report.scores[rowIndex(pitch,v.seed,dx,dy)];
        const score=row.brier,level=Math.min(1,Math.max(0,(.11-score)/.065));
        button.disabled=false;
        text(button,score.toFixed(4));
        const hint=dot(pitch+" mm",coordinates(dx,dy),"Brier "+score.toFixed(5));
        button.setAttribute("aria-label",dot(score.toFixed(4),pitch+" mm",coordinates(dx,dy),tr("Brier")));
        button.title=hint;
        button.style.setProperty("--cell",heat(level));
        button.style.setProperty("--letter",heatInk(level));
        const match=v.dx===dx&&v.dy===dy;
        pressed(button,match&&v.pitch===pitch);
        button.dataset.coord=match?"selected":"other";
      }
    }
  }
  async function network(name){
    if(!jobs.has(name)){
      const item=metadata.weights[name];
      const pending=get(item.file).then(raw=>applyModel(name,metadata,raw)).catch(e=>{jobs.delete(name);throw e;});
      jobs.set(name,pending);
    }
    return jobs.get(name);
  }
  function message(word,ok){
    text("shiftStatus",word);
    $("shiftStatus").dataset.state=ok;
  }
  const render=async(v,f,p)=>{
    if(!report)return;
    const serial=++active;
    grid(v);
    const key="Pitch"+v.pitch+"-"+v.seed;
    const score=report.scores[rowIndex(v.pitch,v.seed,v.dx,v.dy)];
    text("shiftTitle",dot(v.pitch+" mm",coordinates(v.dx,v.dy),"Brier "+score.brier.toFixed(4)));
    $("shiftJSON").disabled=true;
    boxes.forEach((node,i)=>{
      const loc=f.positions[i];
      const patch=shiftedScan(f.g,loc,v.pitch,v.dx,v.dy);
      shiftPlot(prepare(one(node,"canvas")),f.g,loc,patch,i,p);
      text(one(node,".location"),dot(i?"B":"A",locationText(loc)));
      text(one(node,".network"),dot(v.pitch+" mm",tr("Seed")+" "+v.seed));
      text(one(node,".original"),percent(data.predictions[key][loc.index]));
      text(one(node,".observed"),percent(summary(data,2000,3,loc.index)[0]/48));
      text(one(node,".shifted"),"…");
    });
    message("Evaluating both scans…","pending");
    try{
      const apply=await network(key);
      if(serial!==active)return;
      const pair=scanPair(data,v,f,report,metadata,apply);
      boxes.forEach((node,i)=>text(one(node,".shifted"),percent(pair.samples[i].shifted.estimate)));
      $("shiftJSON").onclick=()=>download("g1-scans.json",JSON.stringify(pair),"application/json");
      $("shiftJSON").disabled=false;
      message("Recomputed in this tab","ready");
    }catch{
      if(serial!==active)return;
      boxes.forEach(node=>text(one(node,".shifted"),"—"));
      message("Prediction unavailable. You can still read the score grid.","error");
    }
  };
  $("aligned").onclick=()=>choose({dx:0,dy:0});
  $("maxShift").onclick=()=>{
    const v=read(),{xErrorMm:dx,yErrorMm:dy}=report.aggregates["Pitch"+v.pitch+"-"+v.seed].worst;
    choose({dx,dy});
  };
  $("shiftError").onclick=()=>{
    const v=read(),{site}=report.scores[rowIndex(v.pitch,v.seed,v.dx,v.dy)];
    const d=summary(data,2000,3,site)[0];
    const draws=Array.from({length:nDraws},(_,i)=>flag(data,2000,3,site,i));
    choose({mode:"sites",a:site,b:site,k:3,us:2000,aim:"b",method:"Pitch"+v.pitch,
      d:Math.max(0,draws.findIndex(value=>!value===(d>=nDraws/2)))});
    $("alignment").scrollIntoView();
  };
  async function load(){
    for(const id of ["aligned","maxShift","shiftError"])$(id).disabled=true;
    try{
      const [table,layout]=await Promise.all([json("registration.json"),json("sampling.json")]);
      checkScores(table,data.digest("report.json"));
      if(table.flagsSha256!==data.digest("flags.bin")||data.report.samplingSha256!==data.digest("sampling.json"))
        throw new Error("Changed scan data");
      metadata=layout;report=table;
      for(const id of ["aligned","maxShift","shiftError"])$(id).disabled=false;
    }catch{
      message("Scan study unavailable. Try reloading the page.","error");
    }
  }
  return {load,render};
}
