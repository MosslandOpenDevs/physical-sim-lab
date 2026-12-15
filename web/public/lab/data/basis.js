import {setting} from "../../robots/foothold/clocks/study.js";
import {descriptions,dependencies,metrics} from "./aggregates.js";
import {metricLabels,trialLink,validPath} from "./library.js";
import {displayLink} from "./receipts.js";

const el=k=>document.getElementById(k);
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const labels={example:"Example draw",draw:"Draw",site:"Site"};
const text=s=>window.MossI18n?.t(s)??s;
const show=n=>n.toLocaleString("en-US",{maximumFractionDigits:Math.abs(n)>=10?3:Math.abs(n)>=1?4:6});

function render(source,item,row,{result,strip}){
  const group=el("basis-numbers"),bars=el("basis-strip");
  group.replaceChildren();bars.replaceChildren();
  for(const key of metrics[item.path]){
    const cell=node("div","");
    const number=node("dd",key==="holdRate"?show(100*result[key])+"%":show(result[key]));
    number.title=String(result[key]);
    cell.append(node("dt",metricLabels[key]||labels[key]||key),number);
    group.append(cell);
  }
  const {list,ms,selected,site}=strip;
  const foot=source.key==="foothold";
  el("basis-caption").textContent=ms?"21 checks on one drop · A / B":
    foot?"48 draws at this placement · 2 ms / 1 ms":"48 draws at this placement · A / B";
  el("basis-site").textContent="#"+site;
  bars.classList.toggle("time",ms);
  const links=[];
  function move(i){
    for(const [j,a] of links.entries()){
      a.tabIndex=i===j?0:-1;
      a.classList.toggle("point",i===j);
    }
  }
  for(const [i,[v,a,b]] of list.entries()){
    const url=new URL(displayLink(trialLink(source,item.path,row)));
    if(ms){url.searchParams.set("ms",v);url.searchParams.set("value",v);}
    else url.searchParams.set("d",v);
    if(foot)url.hash="";
    const link=node("a","");
    link.href=url.href;
    link.dataset.reports="";
    link.dataset.value=v;
    const label=ms?v+" ms":"#"+v;
    link.append(node("b",label));
    for(const supported of [a,b]){
      const mark=node("i",supported?"✓":"×");
      mark.className=supported?"pass":"miss";
      mark.setAttribute("aria-hidden","true");
      link.append(mark);
    }
    link.onfocus=()=>move(i);
    link.onkeydown=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      const across=getComputedStyle(bars).gridTemplateColumns.split(" ").length;
      const j={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-across,ArrowDown:i+across,Home:0,End:list.length-1}[e.key];
      if(j===undefined)return;
      e.preventDefault();
      links[Math.min(list.length-1,Math.max(0,j))].focus();
    };
    bars.append(link);links.push(link);
  }
  move(list.findIndex(([v])=>v===selected));
  const describe=()=>{
    const signed=held=>text(held?"Supported":"Support failed");
    const names=foot?["2 ms","1 ms"]:["A","B"];
    for(const [i,[v,a,b]] of list.entries()){
      const label=ms?v+" ms":text("Draw")+" "+v;
      links[i].setAttribute("aria-label",label+" · "+names[0]+" "+signed(a)+" · "+names[1]+" "+signed(b)+" · "+text("Replay in 3D"));
      links[i].title=links[i].getAttribute("aria-label");
    }
  };
  describe();
  el("basis-result").hidden=false;
  return describe;
}

export function basis(){
  let worker,describe;
  window.addEventListener("moss:display",()=>describe?.());
  const action=el("recalculate"),status=el("basis-status");
  const stop=()=>{worker?.terminate();worker=null;};
  function clear(){
    stop();describe=null;
    action.onclick=null;action.disabled=false;
    status.textContent="";status.removeAttribute("data-status");
    el("basis-result").hidden=true;el("basis").hidden=true;
    for(const id of ["basis-numbers","basis-strip","basis-files"])el(id).replaceChildren();
  }
  function show(source,item,r,manifest){
    clear();
    const names=dependencies(source.key,item.path,r);
    if(!names.length)return;
    const files=names.map(name=>manifest.files.find(f=>f.path===name));
    if(files.some(f=>!f||!validPath(f.path)))return;
    el("basis").hidden=false;
    el("basis-clock").hidden=source.key!=="clocks";
    if(source.key==="clocks"){
      el("basis-a").textContent=setting(+r.a);
      el("basis-b").textContent=setting(+r.b);
    }
    el("basis-formula").textContent=descriptions[item.path];
    const total=files.reduce((n,f)=>n+f.bytes,0);
    el("basis-size").textContent=(total/1048576).toFixed(1)+" MiB";
    for(const file of files){
      const link=node("a",file.path);
      link.href=source.base+file.path;link.download="";link.setAttribute("translate","no");
      el("basis-files").append(link);
    }
    if(!globalThis.crypto?.subtle){
      action.disabled=true;
      status.textContent="Use HTTPS or localhost to check file hashes.";
      return;
    }
    action.onclick=()=>{
      stop();
      action.disabled=true;
      el("basis-result").hidden=true;
      status.textContent="Checking input files and recomputing…";
      status.removeAttribute("data-status");
      const complete=value=>{
        stop();
        action.disabled=false;
        status.dataset.status=value.status;
        if(value.status==="match"){
          describe=render(source,item,r,value);
          status.textContent="Matches the published row.";
        }else if(value.status==="mismatch"){
          status.textContent="The calculation differs. Check these fields.";
          status.append(" ",node("strong",value.errors.map(e=>e.field).join(", ")));
        }else status.textContent="Could not verify the inputs. Retry or use the offline check.";
      };
      try{
        const job=new Worker(new URL("./aggregate-worker.js",import.meta.url),{type:"module"});
        worker=job;
        job.onmessage=e=>{if(worker===job)complete(e.data);};
        job.onerror=()=>{if(worker===job)complete({status:"failed"});};
        job.postMessage({collection:source.key,table:item.path,row:r,fields:item.columns,files});
      }catch{complete({status:"failed"});}
    };
  }
  return {clear,show};
}
