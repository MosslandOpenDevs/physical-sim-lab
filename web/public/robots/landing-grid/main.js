import {baseline,findOpponent,baseId} from "./opponent.js";
import {compareRows} from "./audit.js";
import {el,ms,node,save,t,message} from "./elements.js";
import {heights,rolls,key,paramsOf,withGains,statistics,signature,presetOf,
  presets,modelSha256,rules,readTable,csv,readEntry,validFilename,version} from "./protocol.js";
import {checked,hash} from "./integrity.js";
import {initial,parseView,permalink} from "./selection.js";
import {setupReplay} from "./replay.js";
import {setupMap} from "./map.js";
import {Sweep,Solver} from "./pool.js";

const query=new URLSearchParams(location.search);
let state;
try{state=parseView(query);}
catch{
  state=initial();
  el("warning").textContent="This link has invalid settings or an unsupported model. Showing the original example.";
  el("warning").hidden=false;
}
if(!query.has("zoom"))state.zoom=innerWidth<850;
const inputs=[],saved=new Map();
let board,sweep,map,replay,source="none",ready=false,valid=true,revision=0,pending,painting;
const entryLabel=()=>el("name").value.trim();
const controls=["height","roll","base","preset","import","layer","deadline","zoom","start","fault","slow","split"];
for(const id of controls)el(id).disabled=true;
for(const h of heights)el("height").add(new Option(h+" cm",h));
for(const r of rolls)el("roll").add(new Option((r>0?"+":"")+r+"°",r));
el("height").value=state.baseCm;el("roll").value=state.rollDeg;
if(state.base.length!==64)el("base").value=state.base;
for(const [field,low,high] of [["kp",0,100],["kd",0,10],["offset",-.3,.3]]){
  const row=el("numbers").insertRow(),th=node("th",field);
  th.scope="row";row.append(th);
  for(const joint of ["hip","thigh","calf"]){
    const input=node("input");
    Object.assign(input,{type:"number",min:low,max:high,required:true,step:"any",disabled:true});
    input.setAttribute("aria-label",field+" "+joint);
    input.title=low+" … "+high;
    input.name=field+"-"+joint;
    row.insertCell().append(input);inputs.push(input);
  }
}
function fill(){
  const numbers=paramsOf(state.entry);
  inputs.forEach((input,i)=>input.value=numbers[i]);
  el("preset").value=presetOf(state.entry)??"custom";
}
fill();
const empty=new Map();
function tables(){
  const a=saved.get(signature(baseline(state)))?.rows??empty;
  const b=source==="local"?sweep.rows:source==="saved"?saved.get(signature(state.entry))?.rows??empty:empty;
  return {a,b};
}
function showPose(p,when){
  state.baseCm=p.baseCm;state.rollDeg=p.rollDeg;
  el("height").value=p.baseCm;el("roll").value=p.rollDeg;
  map.render();
  if(valid){
    clearTimeout(pending);replay.load(when);
  }
}
function controlsForRun(){
  const running=!!sweep.task;
  const full=valid&&source==="local"&&sweep.complete&&!running;
  el("preview").disabled=!valid||running;
  el("run").disabled=!valid||running;
  el("run").textContent=full?"Rerun 780":source==="local"&&sweep.rows.size>0&&!running?"Continue to 780":"Run all 780";
  el("receipt").disabled=el("results").disabled=!full;
  el("download").disabled=!full;
  el("progress").parentElement.hidden=!running;
}
function score(){
  const b=tables().b;
  const s=statistics(b.values());
  const running=sweep.task;
  el("passes").textContent=s.runs?s.passes:"—";
  el("failures").textContent=s.runs?s.contact+s.unstable:"—";
  el("p90").textContent=ms(s.p90Ms);
  if(running)el("progress").max=running.target;
  el("progress").value=source==="local"?s.runs:0;
  el("progressText").textContent=el("progress").value+" / "+el("progress").max;
  if(running){
    el("source").textContent="Computing in your browser";
    el("evaluation").textContent="Only completed poses are shown. You can inspect a landing while the rest run.";
  }else if(source==="saved"){
    el("source").textContent=presetOf(state.entry)==="example"?"Example · 780 poses":"Recorded · 780 poses";
    el("evaluation").textContent="These are saved results. Change a gain or run the same settings in your browser.";
  }else if(source==="local"&&sweep.complete){
    el("source").textContent="Local result · 780 poses";
    el("evaluation").textContent=t("Ready to export")+" · "+t("Non-foot contact")+" "+s.contact+" · "+t("No stable finish")+" "+s.unstable;
  }else if(s.runs){
    el("source").textContent=t("Partial result")+" · "+s.runs+" / 780";
    el("evaluation").textContent="A preview can miss failures. Finish all 780 poses to export or submit.";
  }else{
    el("source").textContent="No sweep yet";
    el("evaluation").textContent="Preview 24 poses or run the full grid. Changing B clears the current evaluation.";
  }
  if(!el("download").disabled&&!el("entryNote").dataset.imported&&!el("entryNote").classList.contains("error")){
    el("entryNote").textContent="Use a display name in any supported language. Your GitHub handle sets the filename.";
  }
}

function auditRun(existing){
  const panel=el("audit"),select=el("auditSelect");
  panel.hidden=false;
  el("auditDiff").hidden=true;
  el("auditBar").hidden=true;
  el("auditCounts").textContent="";
  el("auditMeta").parentElement.hidden=!existing;
  if(!existing){
    el("auditStatus").textContent=t("No saved result for these gains.");
    return;
  }
  const {item,rows}=existing;
  const {scores,changes}=compareRows(rows,sweep.rows);
  el("auditMeta").textContent=[item.id,board.runtime.engine,board.runtime.node,
    "Input SHA-256 · "+item.inputSha256,"CSV SHA-256 · "+item.sha256,
    "Runtime · "+board.fingerprint].join("\n");
  el("auditStatus").textContent=t("Matching scores")+" · "+(780-scores)+" / 780";
  el("auditBar").hidden=false;
  el("auditBar").value=780-scores;
  el("auditCounts").textContent=t("Identical rows")+" · "+(780-changes.length)+" / 780";
  if(!changes.length)return;
  el("auditDiff").hidden=false;
  select.replaceChildren();
  for(const {pose,scoring} of changes)
    select.add(new Option(pose.baseCm+" cm · "+pose.rollDeg+"°"+(scoring?" *":"")));
  select.selectedIndex=Math.max(0,changes.findIndex(c=>c.scoring));
  select.onchange=()=>{
    const {fields,a,b,pose}=changes[select.selectedIndex];
    el("auditFields").textContent=t("Saved → local")+"\n"+fields.map(k=>
      k+" · "+(a[k]??"—")+" → "+(b[k]??"—")).join("\n");
    el("auditReplay").onclick=()=>{
      showPose(pose,b.nonFootMs??a.nonFootMs??b.stableMs??a.stableMs??0);
      el("compare").scrollIntoView();
    };
  };
  select.onchange();
}
function resetResults(cancelReplay=true){
  el("audit").hidden=true;
  revision++;
  if(cancelReplay)clearTimeout(pending);
  clearTimeout(painting);painting=null;
  sweep.clear();source="none";
  el("entryNote").textContent="Finish all 780 in your browser to download an entry.";
  el("entryNote").classList.remove("error");
  delete el("entryNote").dataset.imported;
  el("problem").textContent="";
  message("");
}
function switchEntry(entry,options={}){
  resetResults();
  valid=true;state.entry=structuredClone(entry);
  if(saved.has(signature(entry)))source="saved";
  if(options.imported){
    el("name").value=entry.name;
    el("entryNote").textContent="Check the display name and filename before submitting.";
    el("entryNote").dataset.imported="true";
  }
  if(!options.typing)fill();
  else el("preset").value=presetOf(entry)??"custom";
  controlsForRun();score();map.render();
  replay.invalidate();
  if(options.typing)pending=setTimeout(()=>replay.load(),220);
  else replay.load();
}

async function batch(full){
  if(!ready||!valid||sweep.task||!el("gains").reportValidity())return;
  if(!full||sweep.complete||source!=="local")resetResults(false);
  const mark=++revision;
  source="local";
  el("entryNote").textContent="Finish all 780 in your browser to download an entry.";
  el("problem").textContent="";
  const flush=()=>{
    if(mark!==revision)return;
    painting=null;score();map.refresh();
  };
  const progress=row=>{
    if(mark!==revision)return;
    map.paint(key(row));
    if(!painting)painting=setTimeout(flush,130);
  };
  const n=full&&navigator.hardwareConcurrency>=6?2:1;
  const work=sweep.run(state.entry,full,progress,n);
  controlsForRun();score();map.render();
  try{await work;}
  catch(error){
    if(mark!==revision)return;
    console.error(error);el("problem").textContent="The sweep stopped. Check the model and try again.";
  }finally{
    if(mark===revision){
      clearTimeout(painting);painting=null;
      controlsForRun();score();map.render();
      if(full&&sweep.complete){
        const existing=saved.get(signature(state.entry));
        auditRun(existing);
      }
    }
  }
}
function register(){
  el("height").onchange=el("roll").onchange=()=>showPose({baseCm:+el("height").value,rollDeg:+el("roll").value});
  el("base").onchange=e=>chooseA(e.target.value);
  el("preset").onchange=e=>switchEntry(presets[e.target.value]);
  el("gains").oninput=()=>{
    let entry;
    try{entry=withGains(inputs.map(i=>i.valueAsNumber));}
    catch{
      resetResults();valid=false;el("preset").value="custom";
      el("problem").textContent="Enter nine numbers. Use 0–100 for kp, 0–10 for kd and −0.3 to 0.3 for offset.";
      replay.invalidate();el("note").textContent="Correct the controller values to resume.";
      controlsForRun();score();map.render();return;
    }
    switchEntry(entry,{typing:true});
  };
  el("gains").onsubmit=e=>{e.preventDefault();batch(true);};
  el("preview").onclick=()=>batch(false);
  el("stop").onclick=()=>{sweep.cancel();controlsForRun();};
  el("import").onclick=()=>el("file").click();
  el("file").onchange=async()=>{
    const file=el("file").files[0];el("file").value="";
    if(!file)return;
    const mark=revision;
    try{
      if(file.size>4096)throw new Error("size");
      const entry=readEntry(await file.arrayBuffer());
      if(mark!==revision)return;
      switchEntry(entry,{imported:true});
      el("handle").value=validFilename(file.name)?file.name.slice(0,-5):"";
      message(validFilename(file.name)?"Valid controller. Run all poses before submitting.":"Valid parameters. Use a lowercase GitHub handle for the filename.");
    }catch{
      if(mark===revision)el("problem").textContent="Choose a valid Go2 entry under 4 KiB. Only name, kp, kd and offset are accepted.";
    }
  };
  el("results").onclick=()=>{
    if(source!=="local"||!sweep.complete||sweep.id!==signature(state.entry))return;
    save("go2-grid-results.csv",csv(sweep.sorted()));
  };
  el("receipt").onclick=async()=>{
    if(source!=="local"||!sweep.complete||sweep.id!==signature(state.entry))return;
    const rows=sweep.sorted(),data=csv(rows),{lang,dataset}=document.documentElement;
    const replayURL=permalink(location.href,state,lang,dataset.theme);
    const receipt={mode:"browser",rules,parameters:JSON.parse(sweep.id),order:"kp, kd, offset (hip, thigh, calf)",
      score:statistics(rows),file:"go2-grid-results.csv",replay:replayURL.href,
      boardFingerprint:board.fingerprint,engine:board.runtime.engine,sha256:await hash(data)};
    save("go2-grid-run.json",JSON.stringify(receipt,null,2)+"\n","application/json");
  };
  el("entry").onsubmit=e=>{
    e.preventDefault();
    if(!sweep.complete||source!=="local"||sweep.id!==signature(state.entry))return;
    const name=entryLabel(),handle=el("handle").value.trim().toLowerCase(),file=handle+".json";
    const note=el("entryNote");
    note.classList.add("error");
    if(!validFilename(file)){
      note.textContent="Use your GitHub handle without @ or a file extension.";
      return;
    }
    try{
      const raw=JSON.stringify(withGains(paramsOf(state.entry),name),null,2)+"\n";
      if(signature(readEntry(new TextEncoder().encode(raw)))!==sweep.id)throw new Error("Parameters changed");
      save(file,raw,"application/json");
      note.classList.remove("error");
      note.textContent=t("Checked locally")+" · web/landing-grid-entries/"+file;
    }catch{note.textContent="Start with a letter or digit. Use up to 40 letters, digits, spaces or ._-";}
  };
  el("link").onclick=async()=>{
    if(!replay.ready())return;
    replay.stop();
    const root=document.documentElement;
    const url=permalink(location.href,state,root.lang,root.dataset.theme);
    history.replaceState(null,"",url);
    try{await navigator.clipboard.writeText(url.href);message("View copied. The link includes the controls and pose. Names and local scores stay private.");}
    catch{message("Copy the address bar to share this pose and controller.");}
  };
  window.addEventListener("moss:display",()=>{
    controlsForRun();score();map.render();
  });
}

async function records(item){
  if(!/^(reference|damped|example|entry-[a-z0-9][a-z0-9_-]{0,39})$/.test(item.id)||
    item.file!==item.id+".csv"||!/^[0-9a-f]{64}$/.test(item.sha256))throw new Error("Invalid data reference");
  const table=readTable(new TextDecoder().decode(await checked("data/"+item.file,item.sha256)));
  const stats=statistics(table.values());
  if(Object.keys(stats).some(k=>item[k]!==stats[k]))throw new Error("Invalid score summary");
  saved.set(signature(item.entry),{rows:table,item});
}
let selection=0;
async function chooseA(id,scroll=false){
  const token=++selection;
  el("base").setAttribute("aria-busy","true");
  el("leader").setAttribute("aria-busy","true");
  el("base").value=state.base;
  try{
    const item=findOpponent(board.results,id);
    if(!saved.has(signature(item.entry)))await records(item);
    if(token!==selection)return;
    state.base=id;
    state.opponent=item.source==="reference"?null:item;
    el("base").value=id;
    map.render();
    if(valid)replay.load();
    if(scroll)el("compare").scrollIntoView();
  }catch{
    if(token===selection)message("Could not verify this entry. Reload and try again.");
  }finally{
    if(token===selection){
      el("base").removeAttribute("aria-busy");
      el("leader").removeAttribute("aria-busy");
    }
  }
}
function renderBoard(){
  const headers=[...document.querySelectorAll(".board th")];
  for(const item of board.results){
    const row=el("board").insertRow();
    const id=baseId(item);
    if(item.source==="submission"&&![...el("base").options].some(o=>o.value===id)){
      const option=new Option("#"+(item.rank??"—")+" · "+item.entry.name,id);
      option.translate=false;
      el("base").add(option);
    }
    const button=node("button",item.entry.name,"plain");
    if(item.source==="submission")button.translate=false;
    button.onclick=async()=>{
      const mark=revision;
      try{
        if(!saved.has(signature(item.entry)))await records(item);
        if(mark!==revision)return;
        switchEntry(item.entry);
        el("compare").scrollIntoView();
      }catch{message("Could not verify this entry. Reload and try again.");}
    };
    const link=node("a","CSV ↓");link.setAttribute("download",item.file);
    link.href="data/"+item.file;
    const fields=[item.rank??"—",button,item.passes,item.contact,item.unstable,ms(item.p90Ms),link];
    for(const field of fields)row.insertCell().append(field);
    const asA=node("button","Use as A","asA");
    asA.onclick=()=>chooseA(id,true);
    row.cells[1].append(asA);
    row.cells[1].append(node("small",item.source==="reference"?"Reference":"@"+item.handle));
  }
  el("base").value=state.base;
  const leader=board.results.find(r=>r.rank===1);
  el("leader").disabled=!leader;
  if(leader)el("leader").onclick=()=>chooseA(baseId(leader),true);
  const label=()=>{for(const row of el("board").rows)
    for(const cell of row.cells)cell.dataset.label=headers[cell.cellIndex].textContent;};
  label();window.addEventListener("moss:display",label);
  el("boardNote").textContent=board.mode==="reference"?
    "Local build with reference controllers only. The Hip 39 example is unranked.":
    "Local trials and the Hip 39 example stay off this board. Each row links to all 780 poses.";
}
async function start(){
  const bytes=checked("../assets/go2.mjb",modelSha256);
  const [manifest,model]=await Promise.all([checked("data/board.json"),bytes]);
  board=JSON.parse(new TextDecoder().decode(manifest));
  if(board.rules.id!==version||JSON.stringify(board.rules)!==JSON.stringify(rules))throw new Error("Incompatible board");
  const baselines=[...board.results.filter(r=>r.source==="reference"),board.example];
  if(baselines.length!==3||baselines.some(r=>!Object.hasOwn(presets,r.id)||signature(r.entry)!==signature(presets[r.id])))throw new Error("Unknown reference");
  await Promise.all(baselines.map(records));
  if(state.base.length===64){
    const item=board.results.find(r=>baseId(r)===state.base);
    if(item){
      await records(item);
      state.opponent=item;
    }else{
      state.base="reference";
      el("warning").textContent="The linked opponent is no longer listed. A now uses Reference PD.";
      el("warning").hidden=false;
    }
  }
  const previous=board.results.find(r=>signature(r.entry)===signature(state.entry));
  if(previous&&!saved.has(signature(state.entry)))await records(previous);
  sweep=new Sweep(()=>new Solver(model));
  map=setupMap(state,tables,showPose,board);
  source=saved.has(signature(state.entry))?"saved":"none";
  map.render();score();
  replay=await setupReplay(state,model,tables);
  register();renderBoard();
  for(const id of controls)el(id).disabled=false;
  for(const input of inputs)input.disabled=false;
  ready=true;controlsForRun();score();map.refresh();
  el("entryNote").textContent="Finish all 780 in your browser to download an entry.";
  await replay.load();
  el("compare").dataset.initialized="true";
  const anchor=location.hash.slice(1);
  if(["map","margin","leaderboard","submit","rules","controller","compare"].includes(anchor))
    el(anchor).scrollIntoView({block:"start"});
}
start().catch(error=>{
  console.error(error);
  el("still").querySelector("p").textContent="Replay unavailable.";
  el("warning").textContent="Could not verify the model or results. Reload to retry. The raw records remain available below.";
  el("warning").hidden=false;
  el("note").textContent="Replay unavailable.";
});
