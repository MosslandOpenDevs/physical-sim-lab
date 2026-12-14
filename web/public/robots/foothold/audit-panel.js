import {$,text} from "./widgets.js";
import {tr,dot} from "./plots.js";
import {study,modes,policyName,terrainName} from "./protocol.js";
import {download} from "./record.js";

function difference(value){
  if(value===0)return "0";
  return value<.001?value.toExponential(2):value.toFixed(3);
}

export function auditPanel(data,read,choose){
  let site,worker=null,result=null,completed=0,state="idle";
  function stop(next){
    worker?.terminate();
    worker=null;result=null;completed=0;state=next;
  }
  function update(){
    const v=read();
    if(v.a!==site){stop("idle");site=v.a;}
    const g=data.positions[site].terrain;
    const bytes=data.manifest.files.filter(f=>f.path.startsWith("records/"+g+"-")).reduce((sum,f)=>sum+f.bytes,0);
    text("auditSite",dot("A #"+site,tr(terrainName[g]),(bytes/1e6).toFixed(2)+" MB"));
    $("auditProgress").value=completed;
    text("auditCount",completed+" / 384");
    $("auditStop").hidden=!worker;
    $("auditRun").disabled=!!worker;
    $("auditJSON").disabled=!result;
    $("auditResult").hidden=!result;
    $("auditState").dataset.state=state;
    text("auditState",{
      idle:"",cancelled:"Cancelled",running:"Replaying…",match:"All verdicts and failure flags agree.",
      different:"Some results differ. Download JSON for each trial.",
      error:"Could not check the reference records. Try again.",
    }[state]);
    if(!result)return;
    const {totals:t}=result,example=t.worst.triangleM2;
    text("auditAgree",(384-t.flagChanges)+" / 384");
    text("auditHeld",t.webHeld+" / 384");
    text("auditArea",difference(t.maxAbs.triangleM2*1e6)+" mm²");
    text("auditForce",difference(t.maxAbs.peakN)+" N");
    text("auditCase",dot("#"+example.site,tr("Load case")+" "+example.draw,
      tr(policyName[modes[example.k]]),example.us/1000+" ms",
      tr("Native")+" "+(example.native*1e6).toFixed(3)+" mm²",
      tr("This browser")+" "+(example.web*1e6).toFixed(3)+" mm²"));
  }
  function run(){
    if(worker)return;
    stop("running");
    function fail(){stop("error");update();}
    try{
      const task=new Worker(new URL("audit-worker.js",import.meta.url),{type:"module"});
      worker=task;update();
      task.onerror=()=>{if(task===worker)fail();};
      task.onmessage=({data:message})=>{
        if(task!==worker)return;
        if(message.progress){
          completed=message.progress.trials;
          update();return;
        }
        const report=message.result;
        if(!report||report.study!==study||report.site!==site||report.details?.length!==384||
            report.hashes["flags.bin"]!==data.digest("flags.bin")||report.totals.trials!==384||
            report.totals.frames!==173184){fail();return;}
        result=report;completed=384;task.terminate();worker=null;
        const {flagChanges,outcomeChanges,holdChanges}=report.totals;
        state=flagChanges||outcomeChanges||holdChanges?"different":"match";
        update();
      };
      task.postMessage({site});
    }catch{fail();}
  }
  $("auditRun").onclick=run;
  $("auditStop").onclick=()=>{stop("cancelled");update();};
  $("auditJSON").onclick=()=>{
    if(result)download("g1-check-"+site+".json",JSON.stringify(result),"application/json");
  };
  $("auditShow").onclick=()=>{
    if(!result)return;
    const {site,draw,k,us}=result.totals.worst.triangleM2;
    choose({a:site,b:site,d:draw,k,us,mode:"step",aim:"a",view:"contact",ms:600,metric:"support"},true);
  };
  return {update};
}
