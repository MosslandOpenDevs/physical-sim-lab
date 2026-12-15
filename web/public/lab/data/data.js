import {collection,collections,describe,digest,group,isWeight,studyURL,validPath} from "./library.js";
import {overlap} from "./overlap.js";
import {viewer} from "./viewer.js";
import {displayLink} from "./receipts.js";
import {loadIndex,spotlight} from "./spotlight.js";

const id=name=>document.getElementById(name);
const tag=(name,text)=>Object.assign(document.createElement(name),{textContent:text});
const format=value=>value.toLocaleString("en-US");
const url=new URL(location.href);
let active,manifest,request=0,check=0,archiveHash;
const inspector=viewer(url,()=>manifest);
const index=loadIndex();
const matching=overlap(url);
window.addEventListener("moss:display",()=>{
  const current=new URL(location.href);
  for(const key of ["lang","theme"])if(current.searchParams.has(key))url.searchParams.set(key,current.searchParams.get(key));
});

function row(item,source){
  const line=tag("article","");
  const details=tag("details","");
  const summary=tag("summary",describe(item,source));
  const path=tag("span",item.path);
  path.setAttribute("translate","no");
  summary.append(path);
  details.append(summary,tag("code","SHA-256   "+item.sha256));
  if(item.columns){
    const columns=tag("p",item.columns.join(" · "));
    columns.setAttribute("translate","no");
    details.append(columns);
  }
  const info=tag("div","");
  const ext=item.path.split(".").at(-1).toUpperCase();
  info.append(tag("strong",item.rows?format(item.rows)+" rows":isWeight(item)?"Weights":ext),
    tag("span",(item.bytes/1024).toFixed(1)+" KiB"));
  const actions=tag("div","");
  if(item.rows){
    const preview=tag("button","Inspect");
    preview.onclick=()=>inspector.open(item,source);
    actions.append(preview);
  }
  const download=tag("a",ext+" ↓");
  download.setAttribute("download",item.path.split("/").at(-1));
  download.setAttribute("aria-label","Download "+item.path);
  download.href=source.base+item.path;
  actions.append(download);
  line.append(details,info,actions);
  return line;
}
function filters(source,m){
  const groups=["All",...new Set(m.files.map(group))];
  function select(current){
    for(const button of id("filters").children)button.setAttribute("aria-pressed",button.dataset.key===current);
    id("files").replaceChildren(...m.files.filter(file=>current==="All"||group(file)===current).map(item=>row(item,source)));
    if(current==="All")url.searchParams.delete("group");
    else url.searchParams.set("group",current);
    history.replaceState(null,"",url);
  }
  for(const name of groups){
    const filter=tag("button",name);
    filter.dataset.key=name;
    filter.onclick=()=>select(name);
    id("filters").append(filter);
  }
  const requested=url.searchParams.get("group");
  select(groups.includes(requested)?requested:"All");
}
function questions(source){
  const probe=source.key==="probe",first=source.key==="insertion";
  id("original").hidden=!first;
  id("questions").hidden=first;
  id("questions").replaceChildren();
  if(first)return;
  const choices=source.key==="landing"?[
    ["1,750 ms","Which margin changes the motion?","Follow the left rear thigh in two simulations of one pose.","margins/"],
    ["0.99 mm","What about the other side?","Try the mirrored release and find the new point of contact.","margins/?roll=31&margin=0.99&ms=1744&view=detail&shapes=1"],
    ["780","Two extra recoveries","Compare the time on poses where both controllers succeed.","#map"],
  ]:source.key==="shapes"?[
    ["+8 / −7","Did wrist sensing help?","Compare matched demonstrations on shapes held out of training.","?x=-1.6&ms=3726"],
    ["+1.6 mm","Reverse the offset","Keep the model and switch the sign of the placement error.","?x=1.6&ms=3146"],
    ["96.998 N","A peak between control ticks","Inspect the first physics step after the last control sample.","?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250#sampling"],
  ]:source.key==="clocks"?[
    ["598 → 600 ms","1 vs 5 contacts","Step forward 2 ms from a shared pass.","?value=598"],
    ["40 mm","Travel limit","Compare travel while both feet touch the step.","?site=13&d=23&span=whole&metric=maximum&rate=0.125"],
    ["7 × 7","Timing matrix","Try a majority of the 21 checks instead of the final sample.","?rule=votes&value=11#grid"],
  ]:source.key==="foothold"?[
    ["3 ↔ 48","Same readings","See how two sites share a height scan and yield different support counts.","?a=489&b=505&d=29"],
    ["40 → 10 mm","What does the sensor miss?","Resample the stone at three different spacings.","?pitch=10#scan"],
    ["25 × 9","Scan offset","Move the sensor without moving the foot.","?pitch=20&dx=10&dy=-10#alignment"],
  ]:source.key==="wrist"?[
    ["1 / 25","Restore one reading","Try restoring a single sample at 2.110 s.","?i=206&at=23#scope"],
    ["0–120 ms","How long can the sensor go quiet?","Follow the same plug through thirteen outage lengths.","#duration"],
    ["64 → 1,024","Can your model do better?","Score your predictions locally in MuJoCo.","#practice"],
  ]:source.key==="step"?[
    ["1 ↔ 16","One prediction or sixteen?","Trace the correction from the same weights at two budgets.","?a=Flow1&b=Flow16"],
    ["50 ms","What the controller saw","Freeze the last five inputs and inspect the original signal.","?a=Regressor&b=Regressor&rb=frozen&x=-3.6&y=-1.2&c=0.7&t=14&frame=1060#signals"],
    ["7 / 50,176","Seven trials that changed the verdict","Compare all 101 samples with the commands exchanged.","#boundary"],
  ]:source.key==="balance"?[
    ["50 ms","Does the supporting foot matter?","Compare the same push on two adjacent beats of the gait cycle.","?a=0&b=50&ms=862"],
    ["100 ↔ 200 ms","Can a gentler push cause a fall?","Keep the impulse fixed and double the push duration.","?mode=duration&a=600&ms=772"],
    ["4.398 s","Can recorded torques keep G1 upright?","Follow four replays of a walk without a push.","feedback/"],
  ]:probe?[
    ["15 ↔ 25 ms","When does the ranking reverse?","Inspect the gap at the closest wall.","?t=25&view=gap"],
    ["240 ms","What does the wrist measure?","Trace the torque during the lateral probe.","?t=25&zoom=1&ch=5&frame=981&speed=0.1"],
    ["2 ↔ 1 ms","Does a shorter step matter?","Change the physics step without changing the sensor period.","?us=1000&t=25"],
  ]:[
    ["14 / 20","Can joint errors replace force sensing?","Select one reading to inspect the corresponding arm pose.","?a=Joints&b=JointsMix&frame=1030&ch=8&zoom=1#observations"],
    ["0.25 ms","Which training regime holds more often?","Compare all 1,024 settings at each physics step.","#generalization"],
    ["3 × 6","Do all three models agree?","Inspect the individual seed results at the same offset.","#table"],
  ];
  for(const [hint,title,explanation,path] of choices){
    const link=tag("a","");
    link.href=displayLink(studyURL(source)+path);
    link.dataset.reports="";
    link.append(tag("small",hint),tag("h3",title+" →"),document.createTextNode(explanation));
    id("questions").append(link);
  }
}
function clearVerification(){
  check++;
  id("local").value="";
  id("local").disabled=true;
  id("checked").textContent="";
  id("digest").hidden=true;
  id("digest").textContent="";
  archiveHash=null;
}
id("local").onchange=async()=>{
  const file=id("local").files?.[0];
  const token=++check;
  id("digest").hidden=true;
  if(!file){id("checked").textContent="";return;}
  if(!crypto.subtle){id("checked").textContent="Use HTTPS or localhost to check file hashes.";return;}
  if(file.size>96*1024*1024){
    id("checked").textContent="This file is larger than any file in this study.";
    return;
  }
  id("checked").textContent="Calculating SHA-256…";
  try{
    const hash=await digest(await file.arrayBuffer());
    if(token!==check)return;
    const item=manifest.files.find(entry=>entry.sha256===hash);
    const match=hash===archiveHash?active.archive+".zip":item?.path??
      Object.keys(manifest.kit??{}).find(k=>manifest.kit[k]===hash);
    id("digest").hidden=false;
    id("digest").textContent=[match,hash].filter(Boolean).join("   ");
    id("checked").textContent=match?"Match. This copy has the published checksum.":"No match in this study. Check the selected archive and file.";
  }catch{
    if(token===check)id("checked").textContent="The file could not be checked.";
  }
};

async function choose(source,initial=false){
  const token=++request;
  active=source;
  clearVerification();
  if(!initial){
    matching.clear();
    url.searchParams.delete("group");
    url.hash="";
    inspector.close();
  }
  if(source.key==="insertion")url.searchParams.delete("set");
  else url.searchParams.set("set",source.key);
  history.replaceState(null,"",url);
  for(const button of id("studies").children)button.setAttribute("aria-pressed",String(button.dataset.set===source.key));
  id("download").href=source.directory+source.archive+".zip";
  id("sums").href=source.directory+"SHA256SUMS";
  id("manifest").href=source.directory+"manifest.json";
  id("card").href="https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/docs/"+source.card+".md";
  id("open").href=displayLink(studyURL(source));id("open").dataset.reports="";
  id("study-name").textContent=source.title;
  id("workshop").hidden=source.key!=="landing";
  id("example").hidden=true;id("provenance").hidden=true;
  id("number-label").textContent=String(collections.indexOf(source)+1).padStart(2,"0")+"   /   "+source.archive;
  const current=id("studies").querySelector('[aria-pressed="true"]');
  const host=id("studies");
  host.scrollLeft=current.offsetLeft-(host.clientWidth-current.clientWidth)/2;
  id("inspect").disabled=true;
  id("files").replaceChildren();
  id("filters").replaceChildren();
  for(const name of ["total","tables","models","steps","hash"])id(name).textContent="—";
  id("status").textContent="Loading the data manifest…";
  questions(source);
  try{
    const [reply,checksum]=await Promise.all([fetch(id("manifest").href),fetch(id("sums").href)]);
    if(!reply.ok)throw new Error("Manifest missing");
    const m=await reply.json();
    const sum=checksum.ok?(await checksum.text()).split("  ")[0]:"";
    if(token!==request)return;
    if(!m.files.every(item=>validPath(item.path)&&/^[0-9a-f]{64}$/.test(item.sha256)))throw new Error("Invalid manifest");
    const base=source.key==="insertion",balance=source.key==="balance";
    id("label-total").textContent=source.key==="landing"?"Recorded runs":m.rows?"Trial rows":"Evaluation runs";
    id("label-steps").textContent=base?"Simulation step":"Physics steps";
    id("label-models").textContent=source.key==="landing"?"Release poses":balance?"Distinct pushes":source.key==="clocks"?"Timing settings":"Weight files";
    id("status").textContent=source.key==="landing"?"MuJoCo 4.1.0 · 2,340 browser runs and 14,040 native reruns on the same 780 poses":
      source.key==="shapes"?"MuJoCo 4.1.0 · 5,184 learned trials and 432 reference trials. The sampling table measures these same runs.":
      source.key==="clocks"?"MuJoCo 4.1.0 · 2,588 sites × 48 loads × 7 timing settings":
      source.key==="foothold"?"MuJoCo 4.1.0 · 2,588 sites × 48 loads × 4 configurations × 2 physics steps":
      source.key==="wrist"?"MuJoCo 4.1.0 · 0.25 ms · 141,312 neural predictions and 4,096 linear predictions":
      source.key==="step"?"MuJoCo 4.1.0 · 50,176 browser trials and 50,176 independent Python trials":
      balance?"MuJoCo 4.1.0 · 8 s per walk · Browser and native trials, including four native reference rows":
      m.engine+" · 4 s per trial · Simulated contact and control data";
    id("total").textContent=format(m.rows??m.runs);
    id("tables").textContent=m.files.filter(r=>r.rows).length;
    id("models").textContent=balance||source.key==="landing"?format(m.fixtures):source.key==="clocks"?m.periods.length:m.files.filter(isWeight).length;
    id("steps").textContent=base?m.stepSeconds*1000+" ms":m.stepMicroseconds.length;
    id("hash").textContent=m.modelSha256;
    manifest=m;
    archiveHash=sum;
    const meta=await index;
    if(token!==request)return;
    if(meta&&meta.studies[source.key]?.archive.sha256===sum)spotlight(source,m,meta.studies[source.key]);
    id("local").disabled=!/^[0-9a-f]{64}$/.test(sum);
    if(id("local").disabled)id("checked").textContent="Archive checksum unavailable.";
    matching.show(source.key);
    filters(source,m);
    id("inspect").disabled=false;
    id("inspect").onclick=()=>inspector.open(m.files.find(item=>item.path===source.trial),source);
    const selected=m.files.find(item=>item.rows&&item.path===url.searchParams.get("file"));
    if(selected&&url.hash!=="#overlap")await inspector.open(selected,source,true);
    else if(url.searchParams.has("file"))inspector.close();
    if(token===request&&["#viewer","#record","#files-title","#verify","#provenance","#overlap"].includes(url.hash)){
      const destination=document.querySelector(url.hash);
      if(destination instanceof HTMLDetailsElement&&url.hash==="#provenance")destination.open=true;
      destination?.scrollIntoView();
    }
  }catch{
    if(token===request)id("status").textContent="Manifest unavailable. Use the ZIP link above for the offline copy.";
  }
}
for(const source of collections){
  const button=tag("button","");
  button.dataset.set=source.key;
  const thumb=tag("img","");
  thumb.src="../../explore/art/"+source.image+".webp";
  thumb.alt="";
  const copy=tag("div","");
  copy.append(tag("b",source.title));
  button.title=source.description;
  button.append(thumb,copy);
  button.onclick=()=>{if(active!==source)choose(source);};
  id("studies").append(button);
}
for(const [name,offset] of [["previous-study",-1],["next-study",1]]){
  id(name).onclick=()=>choose(collections[(collections.indexOf(active)+collections.length+offset)%collections.length]);
}
await choose(collection(url.searchParams.get("set")),true);
