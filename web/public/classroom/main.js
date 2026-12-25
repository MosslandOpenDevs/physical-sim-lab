import {poses,key,presets,preview,modelSha256,heights,rolls,maxScoreMs} from "../robots/landing-grid/protocol.js";
import {Solver,Sweep} from "../robots/landing-grid/pool.js";
import {checked} from "../robots/landing-grid/integrity.js";
import {defaults,parseView,lessonURL,replayURL,controller,preset,initialGain,workedGain,summary,findCases,decodeTables,
  worksheet,numericGrid,verdict,sourceURL,start,steps,origin,leadSeries} from "./lesson.js";
import {el,part,text,dark,notice,ms,condition,signed,label,language,link,save,jump} from "./ui.js";
import {drawMap,describeKey,mapPosition,coverageChart,eventTime} from "./charts.js";
import {player} from "./player.js";
import {reviewer} from "./review.js";

const titles=["Which robot settles first?","Change one gain","Find a counterexample","What does winning mean?","Make the case"];
const duration=["0–5 min","5–15 min","15–30 min","30–40 min","40–45 min"];
const verdicts={left:"Only A recovers",right:"Only C recovers",fasterLeft:"A settles sooner",fasterRight:"C settles sooner",
  same:"Equal recovery time",neither:"Both fail"};
const leaders={A:"A leads",C:"C leads",tie:"Tied",none:"No eligible trials"};
const notes={
  coverage:"Compare passes over the whole grid. If the counts match, compare P90 among each controller’s successes.",
  byTime:"Count successful runs whose final stable interval begins by this time. Each failure stays in the denominator.",
  shared:"Compare P90 only on poses that both pass. This excludes all one-sided failures.",
};
const answers={prediction:null,limit:null};
const query=new URL(location.href).searchParams;
let v;
try{v=parseView(query);}
catch{v=defaults();notice("The link has an unsupported setting. The starting pose has been restored.");}
const hasLink=query.has("stage")&&v.stage>0;
let sources,model,sweep,mode="idle",checkedData=null,solving=false,token=0,queue=0,initialized=false;
const done=new Set(),empty=new Map();
const rows=()=>checkedData??sweep?.rows??empty;
const full=()=>rows().size===poses.length;
const frozen=()=>preset(v.gain);
const labels=()=>[language(),dark()?"dark":"light"];
const shareBase=()=>document.body.dataset.package?origin+"classroom/":location.href;
const stepButtons=[];
const anchor=()=>["#compare","#teaching","#grid","#scores"].includes(location.hash)&&
  !el(location.hash.slice(1)).hidden;
const active=()=>v.stage===0?presets.damped:controller(v.gain);
let pendingStep=0,priorPose=null;
const ruleText=Object.fromEntries([...el("criterion").options].map(o=>[o.value,o.dataset.source]));
const restored=()=>playback.pair&&playback.pair.every(({row})=>key(row)===key(v))&&playback.current;

function updateURL(){
  if(!initialized)return;
  const url=lessonURL(location.href,v,...labels());
  if(anchor())url.hash=location.hash;
  history.replaceState(null,"",url);
  el("inspect").href=replayURL(shareBase(),v,...labels()).href;
  el("raw-a").href=link(sourceURL("reference",v));
  const id=v.stage===0?"damped":frozen();
  el("raw-c").hidden=!id;
  if(id){
    el("raw-c").href=link(sourceURL(id,v));
    text("raw-c",v.stage===0?"B · Source row ↗":"C · Source row ↗");
  }
}
function currentResult(){
  return sources?summary(sources.reference.table,rows(),v.deadline):null;
}
function settings(){
  el("gain").value=v.gain;text("gain-value",v.gain);
  text("vector","Kp  "+active().kp.join("  ")+"\nKd  "+active().kd.join("  "));
  el("criterion").value=v.criterion;
  el("deadline").value=v.deadline;text("deadline-value",ms(v.deadline));
  el("height").value=v.baseCm;el("roll").value=v.rollDeg;
  for(const box of document.querySelectorAll(".gain-echo"))box.textContent="A · Kp 34     C · Kp "+v.gain;
  for(const [id,roll] of [["gentle",8],["steep",28],["edge",31]])
    el(id).setAttribute("aria-pressed",String(v.rollDeg===roll&&v.baseCm===40));
  for(const button of document.querySelectorAll("[data-time]"))button.setAttribute("aria-pressed",String(v.deadline===+button.dataset.time));
}
function connect(pair){
  const available=pair&&v.stage>0;
  if(available){
    const [a,b]=pair.map(x=>x.row);
    const d=a.stableMs===null||b.stableMs===null?null:Math.abs(a.stableMs-b.stableMs);
    const delta=el("delta");delta.replaceChildren(part("span",verdicts[verdict(a,b)]));
    if(d>0)delta.append(" · "+ms(d));
  }else text("delta","Choose a test pose");
  el("reveal").disabled=!initialized||!pair||!answers.prediction||playback.revealed;
  el("copy").disabled=!initialized||!pair;
  if(v.stage===0&&playback.revealed){
    text("prediction-result",answers.prediction==="B"?"Your prediction holds here.":"B settles first.");
    el("answer").hidden=false;
  }
  if(v.stage===4)report();
  updateURL();
}
const playback=player(v,updateURL,connect);

function table(){
  if(!full()||v.stage<3)return;
  const result=currentResult();
  const {stats,common,valid,leaders:order}=result;
  const numbers=el("numbers");
  numbers.replaceChildren();
  const add=(name,source,highlight)=>{
    const row=part("tr");
    row.classList.toggle("chosen",highlight===v.criterion);
    const heading=part("th",name);heading.scope="row";
    row.append(heading,...source.map(n=>part("td",n)));
    numbers.append(row);
  };
  add("Passed",stats.map(s=>s.passes),"coverage");
  add("Failed",stats.map(s=>s.runs-s.passes));
  add("P90 · passes",stats.map(s=>ms(s.p90Ms)));
  add("Within deadline",valid,"byTime");
  add("Both passed",common.map(s=>s.passes));
  add("P90 · shared",common.map(s=>ms(s.p90Ms)),"shared");
  text("scope","A  34   /   C  "+v.gain+"  ·  780");
  text("who",leaders[order[v.criterion]]);text("explain-rule",notes[v.criterion]);
  const delta=valid[1]-valid[0];
  const summary=el("time-summary");
  summary.replaceChildren(part("b",ms(v.deadline)),"   ·   A  "+valid[0]+" / 780   ·   C  "+valid[1]+" / 780   ·   ",
    part("b","C − A    "+(delta>0?"+":"")+delta,delta>0?"measure-b":delta<0?"measure-a":""));
  const byTime=v.criterion==="byTime",shared=v.criterion==="shared";
  const own=shared?common:stats;
  const duel=el("duel");
  duel.replaceChildren();
  for(const [i,tag] of ["A","C"].entries()){
    const line=part("div");
    line.append(part("b",tag,i?"measure-b":"measure-a"),
      part("strong",byTime?valid[i]+" / 780":shared?ms(own[i].p90Ms):own[i].passes+" / 780"),
      part("span",byTime?"≤ "+ms(v.deadline):shared?"n = "+own[i].passes:"P90   "+ms(own[i].p90Ms)));
    duel.append(line);
  }
  coverageChart(sources.reference.table,rows(),v);
}
function gapButtons(){
  const dest=el("gaps");
  dest.replaceChildren();
  if(v.stage<3||!full())return;
  const {extremes}=leadSeries(sources.reference.table,rows());
  for(const {difference:n,ms:at} of extremes){
    const button=part("button");
    button.append(part("span",n<0?"Largest lead for A":"Largest lead for C"),"  +"+Math.abs(n)+"  ·  "+ms(at));
    button.onclick=()=>deadline(at);
    dest.append(button);
  }
}
function grid(){
  if(!sources||el("grid").hidden)return;
  const table=rows(),reference=sources.reference.table;
  drawMap(reference,table,v);
  const a=reference.get(key(v)),b=table.get(key(v)),msg=el("case-note");
  msg.replaceChildren(part("b",condition(v))," · ",part("span",b?verdicts[verdict(a,b)]:"Not yet evaluated"));
  if(b){
    for(const [i,r] of [a,b].entries()){
      const letter=i?"C":"A";
      msg.append(" · "+letter+" ",part("span",label(r)));
      if((r.nonFootMs??r.stableMs)!==null)msg.append(" "+ms(r.nonFootMs??r.stableMs));
    }
  }
}
function shortcuts(){
  const line=el("shortcuts");line.replaceChildren();
  if(!sources||!rows().size||solving)return;
  const choices=findCases(sources.reference.table,rows());
  for(const name of ["right","left","fasterLeft","fasterRight","neither"]){
    const pose=choices[name];
    if(!pose)continue;
    const button=part("button",verdicts[name]);
    button.onclick=()=>{selectPose(pose);if(innerWidth<791)jump("scene");};
    line.append(button);
  }
}
function progress(){
  const n=rows().size;
  const msg=mode==="file"?"Checked example":mode==="done"?"All poses recomputed":mode==="preview"?"Preview only":
    mode==="paused"?"Sweep paused":mode==="bad"?"Sweep interrupted":solving?"Computing in this browser…":"Ready to run";
  text("run-status",msg);
  text("finished",n+" / 780");
  el("progress").value=n;
  const totals=el("preview-totals");
  totals.hidden=!["preview","done","file"].includes(mode);
  if(!totals.hidden&&n){
    const {stats}=currentResult();
    totals.replaceChildren(part("span","Passed"),"   ·   ",part("b","A   "+stats[0].passes+" / "+n,"measure-a"),
      "   ·   ",part("b","C   "+stats[1].passes+" / "+n,"measure-b"));
  }
  el("cancel").hidden=!solving;
  el("sweep").disabled=!initialized||!model||solving;
  el("preview").disabled=el("sweep").disabled||n>=preview.length&&mode!=="file";
  el("use-archive").disabled=!initialized||solving;
  text("sweep",mode==="paused"?"Resume 780":mode==="done"?"Repeat 780":"Run 780");
  el("next").disabled=!initialized||(v.stage===2&&!full())||(v.stage===3&&!full());
}
function report(){
  const needs=el("needs"),enough=full();
  const panel=el("witness");
  panel.replaceChildren();
  el("export-csv").disabled=!enough;
  const missing=!answers.prediction?"Return to Predict and record your choice.":v.gain===initialGain?
    "Choose a gain other than 34 and run the grid.":!enough?"Run the complete grid first.":
    !answers.limit?"Choose a limitation before saving.":"";
  text("needs",missing);
  el("export").disabled=Boolean(missing)||!restored();
  if(!enough)return;
  const i=key(v),a=sources.reference.table.get(i),b=rows().get(i);
  const {leaders:order}=currentResult();
  const heading=part("b",leaders[order[v.criterion]]);
  panel.append(heading,part("span",ruleText[v.criterion]),
    part("strong","C · Kp "+v.gain+"   /   "+ms(v.deadline)),part("span",verdicts[verdict(a,b)]),
    part("strong",condition(v)+"   ·   #"+(i+1)));
}
function renderStage(){
  stepButtons.forEach((button,i)=>{
    if(v.stage===i)button.setAttribute("aria-current","step");else button.removeAttribute("aria-current");
    button.dataset.done=done.has(i);
    button.disabled=!initialized;
  });
  const unmet=v.stage>=3&&!full();
  text("prompt",titles[v.stage]);text("step-number","0"+(v.stage+1)+" / 05");text("duration",duration[v.stage]);
  for(let i=0;i<5;i++)el("stage-"+i).hidden=i!==v.stage||unmet;
  el("pending").hidden=!unmet;
  el("previous").hidden=v.stage===0;el("next").hidden=v.stage===4;
  el("previous").disabled=!initialized;
  el("grid").hidden=v.stage<2||!sources;
  el("scores").hidden=v.stage<3||!full();
  el("hypothesis").disabled=playback.revealed;
  el("answer").hidden=!playback.revealed;
  el("reveal").hidden=playback.revealed;
  el("progress").max=poses.length;
  const skip=v.stage===0&&!playback.revealed;
  el("next").className=skip?"link-button":"action";
  text("next",skip?"Skip prediction →":"Continue →");
  if(v.stage>=3&&el("scores").nextElementSibling!==el("grid"))el("grid").before(el("scores"));
  progress();settings();grid();shortcuts();table();gapButtons();report();
  el("copy").disabled=!initialized||!restored();
}
function clearSweep(){
  token++;sweep?.clear();
  mode="idle";checkedData=null;solving=false;
  text("saved","");
  for(const i of [1,2,3,4])done.delete(i);
}
function pause(){
  if(!solving)return;
  ++token;sweep.cancel();mode="paused";solving=false;renderStage();
}
function archive(){
  if(!sources)return;
  clearTimeout(pendingStep);clearSweep();v.gain=workedGain;
  checkedData=sources.example.table;mode="file";done.add(2);
  renderStage();playback.render(true);
}
function selectPose(p){
  clearTimeout(pendingStep);key(p);Object.assign(v,{baseCm:p.baseCm,rollDeg:p.rollDeg});
  text("saved","");
  settings();grid();report();updateURL();playback.render(true);
}
function stage(n){
  if(!initialized||n<0||n>4)return;
  clearTimeout(pendingStep);
  if(v.stage===1&&v.gain!==initialGain)done.add(1);
  if(v.stage===3&&full())done.add(3);
  if(solving&&n!==2)pause();
  const prior=v.stage;
  v.stage=n;
  if(n===0){
    if(prior>0)priorPose={baseCm:v.baseCm,rollDeg:v.rollDeg,ms:v.ms};
    Object.assign(v,start);v.ms=playback.revealed?310:90;
  }else if(prior===0){
    Object.assign(v,priorPose??{...start,ms:330});
    priorPose=null;
  }
  if(n===2&&prior===1&&v.baseCm===40&&v.rollDeg===8){v.rollDeg=31;v.ms=1742;}
  if(location.hash)history.replaceState(null,"",location.pathname+location.search);
  notice("");renderStage();updateURL();playback.render();
  if(innerWidth<791)jump(n===1?"steps":"task");
  else if(el("steps").getBoundingClientRect().bottom<0)jump("steps");
}
async function compute(all){
  if(solving||!model)return;
  if(checkedData||full())clearSweep();
  const id=++token;
  solving=true;mode="running";
  const entry=controller(v.gain);
  renderStage();notice("");
  try{
    const ok=await sweep.run(entry,all,()=>{
      if(id!==token||queue)return;
      queue=requestAnimationFrame(()=>{queue=0;progress();grid();});
    },navigator.hardwareConcurrency>=4?2:1);
    if(!ok||id!==token)return;
    if(all&&frozen()&&numericGrid(sweep.rows)!==numericGrid(sources[frozen()].table))throw Error("Published run differs");
    mode=all?"done":"preview";
    if(all)done.add(2);
  }catch(error){
    if(id!==token)return;
    sweep.clear();mode="bad";
    notice("The grid could not be verified. Try again or load the checked example.");
  }finally{
    if(id===token){solving=false;renderStage();}
  }
}
function setGain(gain){
  controller(gain);
  if(v.gain!==gain)clearSweep();
  v.gain=gain;
  playback.stop();settings();progress();report();updateURL();
  el("copy").disabled=true;el("pointers").hidden=true;
  text("delta","Recomputing both drops…");
  clearTimeout(pendingStep);
  pendingStep=setTimeout(()=>playback.render(true),100);
}
function deadline(value){
  v.deadline=Math.max(0,Math.min(maxScoreMs,Math.round(value/2)*2));
  el("deadline").value=v.deadline;text("deadline-value",ms(v.deadline));
  for(const button of document.querySelectorAll("[data-time]"))button.setAttribute("aria-pressed",String(v.deadline===+button.dataset.time));
  table();report();updateURL();
}
function reset(){
  clearTimeout(pendingStep);clearSweep();playback.reset();done.clear();priorPose=null;
  Object.assign(v,defaults());answers.limit=answers.prediction=null;
  for(const input of document.querySelectorAll("[name=guess]"))input.checked=false;
  el("limit").value="";el("reveal").disabled=true;
  stage(0);
}

for(const [i,name] of steps.entries()){
  const button=part("button");
  button.append(part("b",String(i+1).padStart(2,"0")),part("span",name));
  button.onclick=()=>stage(i);
  el("steps").append(button);stepButtons.push(button);
}
for(const h of heights)el("height").add(new Option(h+" cm",h));
for(const r of rolls)el("roll").add(new Option(signed(r),r));
for(const select of ["height","roll"])el(select).onchange=()=>selectPose({baseCm:+el("height").value,rollDeg:+el("roll").value});
for(const el of document.querySelectorAll("[data-stage]"))el.onclick=()=>stage(+el.dataset.stage);
for(const button of document.querySelectorAll("[data-time]"))button.onclick=()=>deadline(+button.dataset.time);
for(const input of document.querySelectorAll("[name=guess]"))input.onchange=()=>{
  answers.prediction=input.value;connect(playback.pair);
};
el("reveal").onclick=()=>{
  if(!answers.prediction||!playback.pair)return;
  done.add(0);playback.reveal();connect(playback.pair);renderStage();
  if(innerWidth<791)jump("scene");
};
el("gain").oninput=e=>setGain(+e.currentTarget.value);
el("worked").onclick=()=>setGain(workedGain);
el("reset-gain").onclick=()=>setGain(initialGain);
for(const [id,roll] of [["gentle",8],["steep",28],["edge",31]])el(id).onclick=()=>selectPose({baseCm:40,rollDeg:roll});
el("next").onclick=()=>stage(v.stage+1);
el("previous").onclick=()=>stage(v.stage-1);
el("restart").onclick=reset;
el("use-archive").onclick=el("pending-example").onclick=archive;
el("preview").onclick=()=>compute(false);
el("sweep").onclick=()=>compute(true);
el("cancel").onclick=pause;
el("map").onclick=e=>{
  const p=mapPosition(e);
  if(p)selectPose(p);
};
el("tiles").onkeydown=e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return;
  const {rollDeg:r,baseCm:h}=v;
  const controls={ArrowRight:[r+1,h],ArrowLeft:[r-1,h],ArrowUp:[r,h-4],ArrowDown:[r,h+4],
    Home:[rolls[0],h],End:[rolls.at(-1),h]};
  if(!Object.hasOwn(controls,e.key))return;
  e.preventDefault();
  const [rollDeg,baseCm]=controls[e.key];
  if(heights.includes(baseCm)&&rolls.includes(rollDeg))selectPose({baseCm,rollDeg});
};
el("criterion").onchange=e=>{v.criterion=e.target.value;table();report();updateURL();};
el("deadline").oninput=e=>deadline(+e.target.value);
el("slope").onclick=e=>deadline(eventTime(e,maxScoreMs));
for(const type of ["gap","total"])el("show-"+type).onclick=()=>{
  for(const item of ["gap","total"]){
    el("show-"+item).setAttribute("aria-pressed",String(type===item));
    el(item+"-explanation").hidden=type!==item;
  }
  table();
};
el("to-scene").onclick=()=>jump("scene");
el("to-task").onclick=()=>jump("task");
el("to-rules").onclick=()=>{if(v.stage===4)stage(3);jump("task");};
el("limit").onchange=e=>{answers.limit=e.target.value||null;report();};
el("copy").onclick=async()=>{
  playback.stop();updateURL();
  const url=lessonURL(shareBase(),v,...labels());
  try{
    await navigator.clipboard.writeText(url.href);
    mossSay("Experiment link copied. Answers stay on this device.");
  }catch{
    notice("Copy this experiment link.");
    const box=part("input");box.setAttribute("aria-label","Experiment link");box.readOnly=true;
    box.value=url.href;box.style.width="100%";el("notice").append(box);box.select();
  }
};
el("export-csv").onclick=()=>save("go2-hip-"+v.gain+".csv",numericGrid(rows()),"text/csv");
el("export").onclick=async()=>{
  if(!restored()||!full()||v.stage!==4)return;
  playback.stop();updateURL();
  try{
    const data=await worksheet({...v},{...answers},sources,rows());
    save("go2-worksheet-"+data.setting.gain+".json",JSON.stringify(data,null,2)+"\n");
    done.add(4);renderStage();text("saved","Worksheet ready. You can check it under Teaching materials.");
  }catch{text("saved","The worksheet could not be verified. Check the gain and rerun all poses.");}
};
const updateHandouts=()=>{
  const languageSuffix=language()==="en"?"":"."+language();
  el("student").href="go2"+languageSuffix+".ipynb";
  el("teaching-guide").href="guide"+languageSuffix+".html";
};
const resize=new ResizeObserver(()=>{grid();if(full())coverageChart(sources.reference.table,rows(),v);});
resize.observe(el("map"));resize.observe(el("slope"));
window.addEventListener("moss:display",()=>{
  describeKey();grid();if(full())table();updateURL();updateHandouts();if(v.stage===4)report();
});
for(const a of document.querySelectorAll('[href="#compare"]'))a.addEventListener("click",()=>{el("compare").open=true;});
if(location.hash==="#compare")el("compare").open=true;
describeKey();renderStage();updateHandouts();
try{
  if(!globalThis.crypto?.subtle)throw Error("Hash support required");
  const [data,bytes]=await Promise.all([
    decodeTables(path=>checked("../robots/landing-grid/"+path)),
    checked("../robots/assets/go2.mjb",modelSha256).catch(()=>null),
  ]);
  sources=data;model=bytes;
  sweep=new Sweep(()=>new Solver(model));
  if(hasLink&&v.stage>=2&&v.gain===workedGain){
    checkedData=sources.example.table;mode="file";done.add(2);
  }
  await playback.initialize(data,bytes);
  reviewer(data,bytes);
  initialized=true;
  renderStage();connect(playback.pair);
  if(anchor())jump(location.hash.slice(1));
}catch(error){
  notice("Could not verify the workshop sources. Reload over HTTPS or localhost.");
  text("loading","Check the source files and reload.");el("loading").hidden=false;
}
