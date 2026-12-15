import {digest,distribution,metricKeys,metricLabels,metricNote,ordered,parseSheet,policy,settingUnits,terrain,
  settingsFor,subsetCsv,trialLink,verdict,scenarioFor,timingName} from "./library.js";
import {attach,choiceNames,linkedSheets,pairedValue} from "./paired.js";
import {displayLink,rowNumber} from "./receipts.js";
import {inspector} from "./record.js";
import {cases} from "../wrist/protocol.js";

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

export function viewer(url,manifest){
  const recordPane=inspector(manifest);
  let pinned=null;
  let token=0,source,item,sheet,data,rows=[],page=0,bin=null;
  const panel=el("viewer");
  let conditions={},previous=null,canMatch=false;
  const columns=["file","row","metric","controller","result","bin","page","sort",...Object.keys(settingUnits)];
  const active=()=>el("metric").value;
  const key=(name,value)=>value===null||value===""?url.searchParams.delete(name):url.searchParams.set(name,value);
  const conditionNames={...choiceNames,a:"A · step / control",b:"B · step / control",rule:"Support criterion",value:"Time (ms) or count",draw:"Draw"};
  const metricName=metric=>Object.hasOwn(conditionNames,metric)?conditionNames[metric]:
    source.key==="shapes"&&["xMm","yMm"].includes(metric)?(metric==="xMm"?"X · mm":"Y · mm"):
    source.key==="shapes"&&metric==="impulseNs"?"Wall impulse at physics steps · N·s":
    source.key==="landing"&&metric==="marginMm"?"Listed margin · mm":
    metric==="site"?"Site":metric==="terrain"?"Terrain":metric==="peakN"&&source.key==="insertion"?"Peak normal load · N":
    metric==="impulseNs"&&source.key==="balance"?"Push impulse · N·s":metricLabels[metric];
  function unpin(){
    pinned=null;recordPane.reset();key("row",null);
    if(url.hash==="#record")url.hash="#viewer";
  }
  function pin(number,scroll=true){
    const i=rows.findIndex(r=>r.row===number);
    if(i<0){
      unpin();
      el("row-note").textContent="This row is outside the current view. Reset filters or choose another row.";
      history.replaceState(null,"",url);return;
    }
    page=Math.floor(i/perPage);
    pinned=number;key("row",number);url.hash="#record";
    renderTable();
    recordPane.show(source,item,rows[i]);
    if(scroll){
      el("record").focus({preventScroll:true});
      el("record").scrollIntoView({block:"start"});
    }
  }
  function close(){
    token++;unpin();
    panel.hidden=true;
    rows=[];
    sheet=data=null;
    for(const field of columns)key(field,null);
    if(url.hash==="#viewer")url.hash="";
    history.replaceState(null,"",url);
  }
  function match(record){
    if(!previous)previous=new URLSearchParams(url.search);
    el("undo-match").hidden=false;
    for(const k of Object.keys(conditions))el(k).value=["phaseMs","seed","mode"].includes(k)?"":record[k];
    el("condition-filters").open=true;
    el("controller").value="";
    el("result").value="";
    filter();
    el("undo-match").focus({preventScroll:true});
    el("match-tools").scrollIntoView({block:"nearest"});
  }
  el("undo-match").onclick=()=>{
    if(!previous)return;
    for(const k of columns)key(k,previous.get(k));
    start(true);
    el("rows").querySelector("button")?.focus({preventScroll:true});
  };
  function renderTable(){
    const n=rows.length;
    const pages=Math.ceil(n/perPage);
    page=Math.max(0,Math.min(page,pages-1));
    const selection=rows.slice(page*perPage,(page+1)*perPage);
    const header=el("columns"),body=el("rows");
    header.replaceChildren();
    body.replaceChildren();
    const fields=[["row","#"],["controller","Controller"],
      ...(source.key==="landing"?["baseCm","heightCm","rollDeg","mode","nonFootMs","firstOtherMs","minContactGapMm","minOtherDistanceMm"]:
      source.key==="shapes"?["family","block","xMm","yMm","freezeMs","wallPeakN","peakContactN","depthMm","gapMm"]:[]).map(k=>[k,metricName(k)]),["seed","Seed"],["clearanceMm","c · mm"],
      ["timeMs","τ · ms"],["friction","μ"],["tiltDeg","θ · °"],["offset","Offset · mm"],
      ["dxMm","X · mm"],["dyMm","Y · mm"],...(source.key==="foothold"?
        [["site","Site"],...["terrain","stepUs","yawDeg","xMm","yMm","xErrorMm","yErrorMm","observed","absoluteError"]
          .map(k=>[k,metricName(k)])]:[]),...(source.key==="clocks"?
        ["a","b","rule","value","terrain","site","draw","votesA","votesB","onlyA","onlyB","holdRate"].map(k=>[k,metricName(k)]):[]),
        ...(source.key==="balance"?
        ["phaseMs","durationMs","directionDeg","impulseNs"].map(k=>[k,metricName(k)]):[])]
      .filter(([k])=>k==="row"||(k!==active()&&sheet.fields.includes(k)&&(!conditions[k]||!el(k).value)));
    fields.splice(1,0,[active(),metricName(active())],["verdict","Result"]);
    fields.splice(3,0,["record","Source"]);
    if(item.path==="ridge.csv")fields.splice(3,0,["signal","Wrist signal"]);
    const example=trialLink(source,item.path,sheet.records[0]);
    if(example)fields.splice(1,0,["replay","3D"]);
    const tr=add(header,"tr","");
    for(const [,heading] of fields)add(tr,"th",heading).scope="col";
    for(const record of selection){
      const tr=add(body,"tr","");
      tr.dataset.number=record.row;
      if(record.row===pinned)tr.classList.add("pinned");
      for(const [name] of fields){
        const cell=add(tr,"td","");
        if(name==="row"&&canMatch){
          const button=add(cell,"button",String(record.row));
          button.className="match";
          button.title="Match physical settings";
          button.setAttribute("aria-label","Match physical settings · "+record.row);
          button.onclick=()=>match(record);
        }
        else if(name==="record"){
          const button=add(cell,"button","Inspect");
          button.className="pin";button.onclick=()=>pin(record.row);
          button.setAttribute("aria-label",(window.MossI18n?.t("Inspect")??"Inspect")+" · "+record.row);
          button.setAttribute("aria-pressed",String(pinned===record.row));
        }
        else if(["mode","family","block"].includes(name))cell.textContent=pairedValue(name,record[name]);
        else if(name==="controller")cell.textContent=policy(record.controller,source);
        else if(name==="terrain")cell.textContent=terrain(record.terrain);
        else if(source.key==="clocks"&&["a","b","rule"].includes(name))cell.textContent=timingName(name,record[name]);
        else if(name==="signal")cell.textContent=cases[scenarioFor(item.path,record)].label;
        else if(name==="verdict")cell.textContent=verdict(record);
        else if(name==="replay"){
          const anchor=add(cell,"a","3D ↗");
          anchor.href=displayLink(trialLink(source,item.path,record));
          anchor.dataset.reports="";
          anchor.setAttribute("aria-label","3D ↗ · Open trial in 3D · "+record.row);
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
    else if(source.key==="landing")el("replay-note").textContent=item.path==="margins/native.csv"?
      "Open 3D to compare rescoring with a new simulation at this margin. The right panel repeats the selected native setting.":
      item.path==="data/example.csv"?"Hip 39 replays on the right. This example is outside the ranking.":
      "The selected controller replays on the left. Blank recovery times are failures.";
    else if(source.key==="shapes")el("replay-note").textContent=item.path==="data/sampling.csv"?
      "Each row remeasures an existing command. Open the peak on A or inspect its linked command. The filtered CSV contains the original physics samples.":
      item.path==="teachers/demonstrations.csv"?"These are training demonstrations. Keep both signs and all readings from a demonstration together.":
      "The selected command is A. B changes the inputs or the reference policy. The signal freeze is masked for joint-only controllers.";
    else if(source.key==="clocks")el("replay-note").textContent=item.path==="switches.csv"?
      "Each row is a drop where changing the control period changed support at 600 ms.":
      "Open 3D for the first disagreement in each group, or its first pair if all agree. A and B show step and control period in ms.";
    else if(source.key==="foothold")el("replay-note").textContent=item.path==="support.csv"?
      "Each row covers 48 drops. Open 3D for one load with a 2 ms step on A and 1 ms on B.":
      item.path==="registration.csv"?"Each row scores an offset across 2,588 sites. Open its largest error in the scan comparison.":
      "Open a placement to compare the estimate with the observed support rate. The predictor uses the 2 ms reference.";
    else if(source.key==="balance")el("replay-note").textContent=example?
      "Open 3D to compare A with the next 50 ms phase of the same push. The phase wraps from 750 to 0 ms.":
      "These trials use native MuJoCo. The browser shows their fall times in the step comparison. The live 3D replay uses a 2 ms browser step.";
    else if(source.key==="step"&&!example)el("replay-note").textContent=item.path==="grid.csv"?
      "This table defines test settings. Select an evaluation table to replay the arm.":
      "These are independent Python results. Open the matching WASM table for 3D replay.";
    else if(source.key==="wrist"&&item.path.startsWith("restore/"))
      el("replay-note").textContent="Open 3D to see this row as B. A keeps all five frozen readings.";
    else if(example)el("replay-note").textContent="Open 3D to load this row as A with a comparison controller. Values in the table are rounded for display.";
    else if(item.path==="seeds.csv")el("replay-note").textContent="These rows use one fit at a time. The 3D viewer uses the average correction from three fits.";
    else el("replay-note").textContent="These are fitting records. Only evaluation trials have 3D replay links.";
    key("page",page?page+1:null);
    history.replaceState(null,"",url);
  }
  function choose(next){
    unpin();bin=next;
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
    const constraints=Object.keys(conditions).map(k=>[k,el(k).value]).filter(([,v])=>v!=="");
    const sort=el("sort").value;
    const all=ordered(sheet.records.filter(r=>(!controller||r.controller===controller)&&(!result||verdict(r)===result)&&
      constraints.every(([k,v])=>r[k]===v)),metric,sort);
    data={...distribution(all,metric),rows:all};
    if(!restore){bin=null;page=0;unpin();}
    if(bin==="missing"&&!data.missing.length||bin!=="missing"&&!data.bins[bin]?.rows.length)bin=null;
    const plot=el("plot");
    plot.replaceChildren();
    const most=Math.max(1,...data.bins.map(group=>group.rows.length));
    plot.classList.toggle("narrow-counts",most<100);
    for(const [i,bucket] of data.bins.entries()){
      const button=add(plot,"button","");
      const n=bucket.rows.length;
      add(button,"b",format(n));
      add(button,"i","").style.setProperty("--level",100*n/most+"%");
      button.title=bounds(bucket)+" · "+format(n)+" rows";
      button.setAttribute("aria-label",format(n)+" · Rows in view · "+bounds(bucket));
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
    key("sort",sort);
    for(const k of Object.keys(conditions))key(k,el(k).value);
    draw();
  }
  function start(restore){
    const field=name=>restore?url.searchParams.get(name):null;
    const requestedRow=field("row");
    unpin();
    const controllers=unique(sheet.records.map(r=>r.controller).filter(Boolean));
    const results=unique(sheet.records.map(verdict));
    previous=null;
    el("undo-match").hidden=true;
    const settings=el("settings");
    settings.replaceChildren();
    conditions=settingsFor(sheet,source);
    for(const k of Object.keys(settingUnits)){
      if(!conditions[k]){key(k,null);continue;}
      const label=add(settings,"label",k==="seed"?"Seed":metricName(k));
      if(k==="site"){
        const ids=conditions[k],value=field(k);
        const input=add(label,"input","");
        Object.assign(input,{type:"number",id:k,inputMode:"numeric",min:ids[0],max:ids.at(-1),
          placeholder:"All",value:ids.includes(value)?value:""});
        input.oninput=()=>filter();
        input.onchange=()=>{
          if(!input.value)return;
          const canonical=String(input.valueAsNumber);
          input.value=ids.includes(canonical)?canonical:"";filter();
        };
        continue;
      }
      const select=add(label,"select","");
      select.id=k;
      options(k,["",...conditions[k]],n=>n?k==="terrain"?terrain(n):
        ["block","family","mode"].includes(k)?pairedValue(k,n):timingName(k,n)+settingUnits[k]:"All",field(k));
      select.onchange=()=>filter();
    }
    el("condition-filters").hidden=!settings.childElementCount;
    el("condition-filters").open=["balance","foothold","clocks","shapes","landing"].includes(source.key)||Object.keys(conditions).some(k=>el(k).value);
    canMatch=source.key==="balance"||controllers.length>1&&item.path!=="teachers/demonstrations.csv";
    el("match-tools").hidden=!canMatch;
    el("match-note").textContent=source.key==="landing"?
      "Select a row number to compare all controllers and margins at this height and roll.":
      source.key==="balance"?
      "Select a row number to compare all phases of the same push.":
      "Select a row number to compare controllers and seeds at the same physical settings.";
    el("sort").value=["asc","desc"].includes(field("sort"))?field("sort"):"";
    options("controller",["",...controllers],name=>name?policy(name,source):"All",field("controller"));
    el("controller").parentElement.hidden=!controllers.length;
    options("result",["",...results],v=>v||"All",field("result"));
    options("metric",metricKeys(sheet.fields),metricName,field("metric"));
    const index=field("bin");
    bin=index==="missing"?index:/^\d+$/.test(index??"")?Number(index):null;
    const p=Number(field("page"));
    page=Number.isSafeInteger(p)&&p>0?p-1:0;
    filter(true);
    if(requestedRow!==null){
      const n=rowNumber(requestedRow,sheet.records.length);
      if(n!==null)pin(n,false);
      else el("row-note").textContent="Invalid row number. The first data row is 1.";
    }
  }
  async function read(file,collection,verified){
    const response=await fetch(collection.base+file.path);
    if(!response.ok)throw new Error("Table missing");
    const bytes=await response.arrayBuffer();
    if(bytes.byteLength!==file.bytes||verified&&await digest(bytes)!==file.sha256)throw new Error("Checksum mismatch");
    return parseSheet(new TextDecoder().decode(bytes),file);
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
    url.hash=restore&&url.searchParams.has("row")?"#record":"#viewer";
    history.replaceState(null,"",url);
    if(!restore)panel.scrollIntoView({block:"start"});
    try{
      const verified=!!globalThis.crypto?.subtle;
      const parents=linkedSheets(collection,file.path).map(path=>manifest().files.find(f=>f.path===path));
      const [primary,...support]=await Promise.all([file,...parents].map(f=>read(f,collection,verified)));
      if(token!==id)return;
      sheet=attach(primary,collection,file.path,support);
      el("number").max=file.rows;el("number").placeholder="1–"+format(file.rows);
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
  el("lookup").onsubmit=e=>{
    e.preventDefault();
    const n=rowNumber(el("number").value,sheet.records.length);
    if(n===null){el("row-note").textContent="Invalid row number. The first data row is 1.";return;}
    pin(n);
  };
  el("unpin").onclick=()=>{unpin();renderTable();el("number").focus();};
  el("close").onclick=()=>{close();el("inspect").focus();};
  for(const name of ["controller","result","metric","sort"])el(name).onchange=()=>filter();
  el("missing").onclick=()=>choose(bin==="missing"?null:"missing");
  el("reset").onclick=()=>start(false);
  el("previous").onclick=()=>{unpin();page--;renderTable();};
  el("next").onclick=()=>{unpin();page++;renderTable();};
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
