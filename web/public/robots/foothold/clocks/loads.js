import {nDraws,terrainName} from "../protocol.js";
import {tr,heat,heatInk,dot,pretty} from "../plots.js";
import {$,element,text,options,pressed} from "../widgets.js";
import {download} from "../record.js";
import {order,indexOf,setting,mixedSite,checkSite,opening} from "./study.js";

const limit=336;
export function loadMap(data,read,choose){
  const sensitive=mixedSite(data);
  let worker,site=-1,report,error="",key="",selected=-1,checked=0;
  const cells=[],headings=[],selectors=[];
  const draws=Array.from({length:nDraws},(_,i)=>i);
  const button=$("verify");
  for(let start=0;start<nDraws;start+=24){
    const grid=element($("loads"),"div",undefined,"loadGrid");
    element(grid,"span","ms");
    for(let d=start;d<start+24;d++){
      const head=element(grid,"span",String(d));
      selectors.push(head);
    }
    for(const k of order){
      const name=setting(k).replace(" ms","");
      const heading=element(grid,"b",name);
      headings.push({k,heading});
      for(let d=start;d<start+24;d++){
        const btn=element(grid,"button");
        btn.dataset.draw=d;btn.dataset.mode=k;
        btn.onclick=()=>choose({d});
        cells.push({d,k,btn});
      }
    }
  }
  function update(){
    text(button,worker?"Stop":"Recompute 336 drops");
    $("progress").hidden=!worker;
    $("progress").value=checked;
    $("saveCheck").disabled=!report;
    const message=report?report.differences?dot(tr("Replay differs"),report.differences+" / "+pretty(report.conditions)):
      dot(pretty(report.conditions)+" / "+pretty(report.conditions),tr("Matched")):
      worker?checked+" / "+limit:error||"";
    text("checked",message);
    $("checked").dataset.error=String(Boolean(report?.differences||error));
  }
  function stop(){
    worker?.terminate();worker=null;
  }
  button.onclick=()=>{
    if(worker){stop();error="Stopped";update();return;}
    error="";report=null;checked=0;
    const failed=()=>{stop();error="This browser could not finish the check.";update();};
    try{
      const job=new Worker(new URL("./sweep-worker.js",import.meta.url),{type:"module"});
      worker=job;update();
      job.onmessage=({data:message})=>{
        if(worker!==job)return;
        if(message.progress){checked=message.progress.checked;update();return;}
        if(message.error){failed();return;}
        try{report=checkSite(data,message.result,site);stop();update();}
        catch{failed();}
      };
      job.onerror=e=>{e.preventDefault();if(worker===job)failed();};
      job.postMessage({begin:site,end:site+1});
    }catch{failed();}
  };
  $("saveCheck").onclick=()=>{
    if(report)download("g1-clock-check-"+site+".json",JSON.stringify(report),"application/json");
  };
  $("detailDraw").onchange=()=>choose({d:+$("detailDraw").value});
  $("pairReplay").onclick=()=>choose({},true);
  $("original").onclick=()=>choose(opening);
  $("mostMixed").onclick=()=>{
    const s=sensitive.site;
    let d=0;
    for(const j of draws){
      const a=data.votes[indexOf(read().a,s*nDraws+j)],b=data.votes[indexOf(read().b,s*nDraws+j)];
      if(a!==b&&(a>0&&a<21||b>0&&b<21)){d=j;break;}
    }
    choose({site:s,d,ms:600,span:"tail",rate:.01,metric:"support"});
  };
  function show(v){
    if(site!==v.site){
      stop();report=null;error="";site=v.site;checked=0;
    }
    const k=[site,document.documentElement.lang].join("/");
    if(key!==k){
      key=k;
      options("detailDraw",draws);
      selected=-1;
      let mixed=0;
      for(const {btn,d,k:mode} of cells){
        const n=data.votes[indexOf(mode,site*nDraws+d)];
        const rate=n/21;
        if(n>0&&n<21)mixed++;
        btn.style.setProperty("--cell",heat(rate));btn.style.setProperty("--text",heatInk(rate));
        text(btn,String(n));
        const desc=dot(setting(mode),tr("Draw")+" "+d,n+" / 21");
        btn.title=desc;btn.setAttribute("aria-label",desc);
      }
      text("mixed",dot(tr("Both results within 40 ms"),mixed+" / "+limit));
    }
    const pt=data.positions[v.site],[mass,mu,r,dir]=data.spec.draws[v.d];
    text("placement",dot("#"+site,tr(terrainName[pt.terrain]),pt.yaw+"°",mass.toFixed(1)+" kg",
      "μ "+mu.toFixed(2),(mass*r*9.81).toFixed(1)+" N",Math.round(dir*180/Math.PI)+"°"));
    for(const {k,heading} of headings)heading.dataset.side=k===v.a?"a":k===v.b?"b":"";
    if(selected!==v.d){
      selected=v.d;
      for(const {btn,d} of cells)pressed(btn,d===v.d);
      for(const [d,el] of selectors.entries())el.dataset.selected=String(d===v.d);
      $("detailDraw").value=String(v.d);
    }
    update();
  }
  return {show};
}
