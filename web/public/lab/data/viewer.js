import {digest,distribution,metricKeys,metricLabels,metricNote,parseSheet,policy,subsetCsv,trialLink,verdict} from "./library.js";

const el=name=>document.getElementById(name);
const format=n=>n.toLocaleString("en-US");
const decimal=n=>n===null?"—":Number(n.toFixed(5)).toString();
const unique=values=>Array.from(new Set(values));
const perPage=8;
function add(parent,name,text){
  const node=document.createElement(name);
  node.textContent=text;
  parent.append(node);
  return node;
}
function options(name,choices,label,value){
  const select=el(name);
  select.replaceChildren(...choices.map(item=>new Option(label(item),item)));
  select.value=choices.includes(value)?value:choices[0];
}
function link(url){
  url.searchParams.set("lang",document.documentElement.lang);
  url.searchParams.set("theme",document.documentElement.dataset.theme);
  history.replaceState(null,"",url);
}
function bounds(bin){
  return "["+decimal(bin.lo)+", "+decimal(bin.hi)+(bin.last?"]":")");
}
function toggle(disabled){
  for(const key of ["subset","share"])el(key).disabled=disabled;
}

export function viewer(url){
  let token=0,source,item,sheet,data,rows=[],page=0,bin=null;
  const panel=el("viewer");
  const columns=["file","metric","controller","result","bin","page"];
  const active=()=>el("metric").value;
  const key=(name,value)=>value===null||value===""?url.searchParams.delete(name):url.searchParams.set(name,value);
  const metricName=metric=>metric==="peakN"&&source.key==="insertion"?"Peak normal load · N":metricLabels[metric];
  function close(){
    token++;
    panel.hidden=true;
    rows=[];
    sheet=data=null;
    for(const field of columns)key(field,null);
    if(url.hash==="#viewer")url.hash="";
    history.replaceState(null,"",url);
  }
  function renderTable(){
    const n=rows.length;
    const pages=Math.ceil(n/perPage);
    page=Math.max(0,Math.min(page,pages-1));
    const selection=rows.slice(page*perPage,(page+1)*perPage);
    const header=el("columns"),body=el("rows");
    header.replaceChildren();
    body.replaceChildren();
    const fields=[["row","#"],["controller","Controller"],["seed","Seed"],["clearanceMm","c · mm"],
      ["timeMs","τ · ms"],["friction","μ"],["tiltDeg","θ · °"],["offset","Offset · mm"],
      ["dxMm","X · mm"],["dyMm","Y · mm"]].filter(([k])=>k==="row"||(k!==active()&&sheet.fields.includes(k)));
    fields.splice(1,0,[active(),metricName(active())],["verdict","Result"]);
    const example=trialLink(source,item.path,sheet.records[0]);
    if(example)fields.splice(1,0,["replay","Replay"]);
    const tr=add(header,"tr","");
    for(const [,heading] of fields)add(tr,"th",heading).scope="col";
    for(const record of selection){
      const tr=add(body,"tr","");
      for(const [name] of fields){
        const cell=add(tr,"td","");
        if(name==="controller")cell.textContent=policy(record.controller);
        else if(name==="verdict")cell.textContent=verdict(record);
        else if(name==="replay"){
          const anchor=add(cell,"a","3D ↗");
          anchor.href=trialLink(source,item.path,record);
          anchor.setAttribute("aria-label","Open trial in 3D · "+record.row);
        }else{
          cell.textContent=record[name]===""?"—":decimal(Number(record[name]));
          if(record[name]!=="")cell.title=record[name];
          if(name===active())cell.className="chosen";
        }
      }
    }
    el("previous").disabled=page===0;
    el("next").disabled=page+1>=pages;
    el("cursor").textContent=(n?format(page*perPage+1)+"–"+format(page*perPage+selection.length):"0")+" / "+format(n);
    if(!n)el("replay-note").textContent="No rows match. Clear a filter to see more trials.";
    else if(example)el("replay-note").textContent="Open 3D to load this row as A with a comparison controller. Values in the table are rounded for display.";
    else if(item.path==="seeds.csv")el("replay-note").textContent="These rows use one fit at a time. The 3D viewer uses the average correction from three fits.";
    else el("replay-note").textContent="These are fitting records. Only evaluation trials have 3D replay links.";
    key("page",page?page+1:null);
    history.replaceState(null,"",url);
  }
  function choose(next){
    bin=next;
    page=0;
    draw();
  }
  function draw(){
    const visible=data.rows;
    const missing=bin==="missing";
    const chosen=Number.isInteger(bin)?data.bins[bin]:null;
    rows=missing?data.missing:chosen?chosen.rows:visible;
    el("count").textContent=format(rows.length);
    el("selection").textContent=missing?"Missing values":chosen?bounds(chosen):"All ranges";
    el("missing").setAttribute("aria-pressed",String(missing));
    el("subset").disabled=!rows.length;
    const stats=bin===null?data:distribution(rows,active());
    el("median").textContent=decimal(stats.median);
    el("range").textContent=stats.n?decimal(stats.min)+" … "+decimal(stats.max):"—";
    const buttons=Array.from(el("plot").children);
    buttons.forEach((button,i)=>button.setAttribute("aria-pressed",String(i===bin)));
    key("bin",bin);
    renderTable();
  }
  function filter(restore=false){
    const controller=el("controller").value;
    const result=el("result").value;
    const metric=active();
    el("meaning").textContent=metricNote(metric,source);
    const all=sheet.records.filter(r=>(!controller||r.controller===controller)&&(!result||verdict(r)===result));
    data={...distribution(all,metric),rows:all};
    if(!restore){bin=null;page=0;}
    if(bin==="missing"&&!data.missing.length||bin!=="missing"&&!data.bins[bin]?.rows.length)bin=null;
    const plot=el("plot");
    plot.replaceChildren();
    const most=Math.max(1,...data.bins.map(group=>group.rows.length));
    for(const [i,bucket] of data.bins.entries()){
      const button=add(plot,"button","");
      const n=bucket.rows.length;
      add(button,"b",format(n));
      add(button,"i","").style.setProperty("--level",100*n/most+"%");
      button.title=bounds(bucket)+" · "+format(n)+" rows";
      button.setAttribute("aria-label",button.title);
      button.disabled=!n;
      button.onclick=()=>choose(bin===i?null:i);
      button.onfocus=()=>{el("selection").textContent=bounds(bucket);};
      button.onblur=()=>{
        el("selection").textContent=bin==="missing"?"Missing values":bin===null?"All ranges":bounds(data.bins[bin]);
      };
    }
    el("start").textContent=decimal(data.min);
    el("end").textContent=decimal(data.max);
    el("missing").textContent=format(data.missing.length);
    el("missing").disabled=!data.missing.length;
    key("controller",controller);
    key("result",result);
    key("metric",metric);
    draw();
  }
  function start(restore){
    const field=name=>restore?url.searchParams.get(name):null;
    const controllers=unique(sheet.records.map(r=>r.controller).filter(Boolean));
    const results=unique(sheet.records.map(verdict));
    options("controller",["",...controllers],name=>name?policy(name):"All",field("controller"));
    el("controller").parentElement.hidden=!controllers.length;
    options("result",["",...results],v=>v||"All",field("result"));
    options("metric",metricKeys(sheet.fields),metricName,field("metric"));
    const index=field("bin");
    bin=index==="missing"?index:/^\d+$/.test(index??"")?Number(index):null;
    const p=Number(field("page"));
    page=Number.isSafeInteger(p)&&p>0?p-1:0;
    filter(true);
  }
  async function open(file,collection,restore=false){
    if(!file?.rows)return;
    const id=++token;
    source=collection;
    item=file;
    sheet=data=null;
    panel.hidden=false;
    el("preview").hidden=true;
    toggle(true);
    el("filename").textContent=file.path;
    el("load").textContent="Loading and checking the table…";
    if(!restore)for(const field of columns)key(field,null);
    key("file",item.path);
    url.hash="#viewer";
    history.replaceState(null,"",url);
    if(!restore)panel.scrollIntoView({block:"start"});
    try{
      const response=await fetch(collection.base+file.path);
      if(!response.ok)throw new Error("Table missing");
      const bytes=await response.arrayBuffer();
      const verified=!!globalThis.crypto?.subtle;
      if(bytes.byteLength!==file.bytes||verified&&await digest(bytes)!==file.sha256)throw new Error("Checksum mismatch");
      if(token!==id)return;
      sheet=parseSheet(new TextDecoder().decode(bytes),file);
      toggle(false);
      el("load").textContent=verified?"File matches the published checksum.":"Checksum unavailable. Use HTTPS or localhost to verify.";
      start(restore);
      el("preview").hidden=false;
      if(!restore)el("metric").focus({preventScroll:true});
    }catch{
      if(token!==id)return;
      toggle(true);
      el("load").textContent="Could not load or verify this table. Try the archive instead.";
    }
  }
  el("close").onclick=()=>{close();el("inspect").focus();};
  for(const name of ["controller","result","metric"])el(name).onchange=()=>filter();
  el("missing").onclick=()=>choose(bin==="missing"?null:"missing");
  el("reset").onclick=()=>start(false);
  el("previous").onclick=()=>{page--;renderTable();};
  el("next").onclick=()=>{page++;renderTable();};
  el("subset").onclick=()=>{
    const csv=subsetCsv(sheet,rows);
    const a=document.createElement("a");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
    a.href=URL.createObjectURL(blob);
    a.download=source.key+"-subset-"+item.path.split("/").at(-1);
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  el("share").onclick=async()=>{
    link(url);
    try{await navigator.clipboard.writeText(url.href);el("load").textContent="View link copied.";}
    catch{el("load").textContent="Copy the updated URL from the address bar.";}
  };
  return {open,close};
}
