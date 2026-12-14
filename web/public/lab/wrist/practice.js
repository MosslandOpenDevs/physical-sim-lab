import {$,text,line,dot,num,option,pretty} from "../step/panels.js";
import {save} from "../step/exports.js";
import {tr} from "../step/charts.js";
import {tableStats} from "../step/analysis.js";
import {score,identity} from "./runner.js";
import {cases} from "./protocol.js";
import {variants,id,rank,resultsFor} from "./analysis.js";
import {names} from "./view.js";
import {maxBytes,parseEntry,exportRows,preview,all} from "./entry.js";
import {example} from "./resources.js";

function setMessage(el,label,error=false){
  text(el,label);el.dataset.state=error?"error":"normal";
}
export function practice(read,choose,updated){
  let data,commands=null,active=null,version=0,shown=null;
  const complete={},small={};
  const sample=$("evaluation"),note=$("fileState"),status=$("scoreStatus");
  option(sample,Object.keys(cases),key=>cases[key].label);
  sample.value=Object.hasOwn(cases,read().s)?read().s:"tail";
  function buttons(){
    const pending=Boolean(active);
    for(const key of ["preview","all","one"])$(key).disabled=pending||!commands;
    for(const key of ["example","open"])$(key).disabled=pending||!data;
    sample.disabled=pending;
    $("discard").hidden=!commands||pending;
    $("progress").hidden=$("cancel").hidden=!pending;
    $("local").hidden=!shown;
  }
  function draw(){
    if(!shown||!data)return;
    const {s,short,stats}=shown;
    const n=stats.n;
    text($("localTitle"),dot(tr("Local results"),tr(cases[s].label),pretty(n)));
    text($("localMeta"),tr(short?"Preview on 64 fixed placements":"Full grid")+" · "+
      tr("My commands")+" "+stats.held+" / "+pretty(n));
    const board=$("localTable").tBodies[0];board.replaceChildren();
    const entries=variants.map(player=>{
      const layer=data.layers[s][id(player)];
      return {...player,stats:short?layer.preview:layer};
    });
    entries.push({method:"Local",stats});
    const indices=short?preview:all;
    const location=indices.includes(read().index)?read().index:indices[0];
    for(const item of rank(entries,"held")){
      const {stats:r,method,seed}=item;
      const select=document.createElement("button");text(select,"Compare");
      select.setAttribute("aria-label",dot(tr("Compare"),tr(names[method]),seed));
      select.onclick=()=>choose({s,a:method,b:"Local",seed:seed??read().seed,restore:-1,index:location},true);
      const mine=method==="Local";
      const row=line(board,[item.rank,names[method],seed??"—",r.held,num(r.errorMm.mean,3),num(r.peakN.p95,1),mine?"—":select]);
      if(mine)row.className="mine";
    }
    $("localCSV").onclick=()=>save("wrist-"+s+"-"+n+".csv",exportRows(shown.rows),"text/csv");
    $("showLocal").onclick=()=>choose({s,b:"Local",restore:-1,index:location},true);
  }
  function selectScore(){
    const s=sample.value;
    shown=complete[s]??small[s]??null;
    buttons();draw();
  }
  function clearResults(){
    for(const key of Object.keys(cases)){delete complete[key];delete small[key];}
    shown=null;
  }
  function replace(next,label){
    clearResults();commands=next;
    setMessage(note,label);
    setMessage(status,"Start with the same 64 placements for every method. A full pass can take several minutes.");
    buttons();updated();
    if(read().b==="Local")choose({b:commands?"Local":"Ridge"},false);
  }
  async function open(file){
    const ticket=++version;
    setMessage(note,"Checking the command file…");
    try{
      if(file&&(!file.size||file.size>maxBytes))throw new Error("File size");
      const next=file?parseEntry(await file.arrayBuffer()):await example(data.hashes);
      if(ticket!==version)return;
      replace(next,file?"4,096 command pairs ready. Your file stays in this tab.":"Example ready. These are the linear model’s commands.");
    }catch{
      if(ticket!==version)return;
      replace(null,"Choose a command file");
      setMessage(note,file?"Could not read this file. Use the kit format with four sets of 1,024 XY pairs, within ±5 mm per axis and 1 MiB in total.":
        "The example is unavailable. You can still open a local file.",true);
    }
  }
  async function evaluate(short){
    if(active||!commands||!data)return;
    const s=sample.value,progress=$("progress");
    progress.max=short?preview.length:all.length;progress.value=0;
    const ticket=++version;
    setMessage(status,"Running MuJoCo on this device…");
    active=score(s,commands[s],short?"preview":"full",identity(data),(i,n)=>{
      if(ticket!==version)return;
      progress.value=i;setMessage(status,dot(tr(cases[s].label),pretty(i)+" / "+pretty(n)));
    });
    buttons();
    try{
      const {rows}=await active.result;
      if(ticket!==version)return;
      if(rows.length!==progress.max||rows.some((r,j)=>r.index!==(short?preview:all)[j]))
        throw new Error("Incomplete result");
      const result={s,short,rows,stats:short?tableStats(rows):resultsFor(rows)};
      (short?small:complete)[s]=result;
      shown=result;
      setMessage(status,dot(tr("Score ready"),tr(cases[s].label),tr("Held")+" "+result.stats.held+" / "+pretty(rows.length)));
      draw();updated();
    }catch{
      if(ticket===version)setMessage(status,"Scoring stopped. No partial score was added.",true);
    }finally{
      if(ticket===version){active=null;buttons();}
    }
  }
  $("open").onclick=()=>$("file").click();
  $("file").onchange=()=>{
    const file=$("file").files[0];$("file").value="";
    if(file&&!active)open(file);
  };
  $("discard").onclick=()=>{version++;replace(null,"Choose a file or try the example. Only numeric commands from the kit format are accepted.");};
  $("example").onclick=()=>open(null);
  $("one").onclick=()=>choose({s:sample.value,b:"Local",restore:-1},true);
  $("preview").onclick=()=>evaluate(true);
  $("all").onclick=()=>evaluate(false);
  $("cancel").onclick=()=>{
    if(!active)return;
    version++;active.cancel();active=null;buttons();
    setMessage(status,"Cancelled. No partial score was added.");
  };
  sample.onchange=selectScore;
  buttons();
  return {
    connect(info){data=info;buttons();},draw,complete,
    values:()=>commands,
    sync(s){if(!active&&sample.value!==s){sample.value=s;selectScore();}},
  };
}
