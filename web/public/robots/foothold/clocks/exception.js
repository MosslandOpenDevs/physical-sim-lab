import {asset} from "../../g1/assets.js";
import {tr,dot,prepare,palette,path,text as caption,triangle} from "../plots.js";
import {code,outcomes,modelFile} from "../protocol.js";
import {label} from "../physics.js";
import {download} from "../record.js";
import {$,text,twin,one,point,pressed} from "../widgets.js";
import {opening,nativeWindow,rowOf,study} from "./study.js";
import {inset} from "./scope.js";

export const traceSha="e440dd3c3ebbbc11a0a7c31c44c41824861a78d1a97714cd2b609a79f7d3868a";
export const nodeSha="69ea3325ee15ef920dc4045355d5bbdee9681044fcac1f2bdbe857f976fe53b9";
export const reference=Object.freeze({...opening,site:1947,d:4,a:4,b:3});
function unpack(samples){
  return samples.map(([center,quat,area,slideM,flags,pitch,roll,mx,my,points,normalN],j)=>{
    if(Math.abs(triangle(points).area-area)>1e-14)throw new Error("Inconsistent native contacts");
    return {time:j/2000,center,quat:[0,0,0,0,0,0,0,0,...quat],points,area,normalN,slideM,flags,
      command:[pitch,roll],torque:[mx,my]};
  });
}
export function recording(native,node){
  for(const key of ["study","site","draw","mode","physicsUs","feedbackUs","modelSha256","sourceSha256","historySha256"])
    if(node[key]!==native[key])throw new Error("Unmatched recording");
  const trace=unpack(node.frames);
  if(!node.windows.every((flag,i)=>flag===trace[1120+i*4].flags)||node.windows.length!==21)
    throw new Error("Unexpected Node observations");
  return {trace,windows:node.windows,summary:node.summary};
}
export function diagnose(data,native,web){
  const {site,d,a}=reference;
  const ground=data.terrains[data.positions[site].terrain];
  if(native.study!==study||native.site!==site||native.draw!==d||native.mode!==a||
    native.physicsUs!==500||native.feedbackUs!==2000||native.historySha256!==data.info.historySha256||
    native.sourceSha256!==data.info.sourceSha256||native.modelSha256!==ground.files[modelFile(ground,3)]||
    native.frames.length!==1201||web.trace.length!==1201)throw new Error("Unexpected trace");
  const flags=nativeWindow(data,a,rowOf(reference));
  const frames=unpack(native.frames);
  if(!flags.every((f,j)=>frames[1120+4*j].flags===f))throw new Error("Native prefix mismatch");
  const distance=frames.map((frame,i)=>1e6*Math.hypot(...frame.center.map((x,j)=>x-web.trace[i].center[j])));
  const different=frames.map((f,i)=>f.points.length!==web.trace[i].points.length);
  const peak=Math.max(...distance),first=different.indexOf(true);
  if(!Number.isFinite(peak))throw new Error("Invalid separation");
  return {traces:[frames,web.trace],firstS:web.summary.firstS,flags:[flags,web.windows],distance,different,
    peak,first,maximum:distance.indexOf(peak),count:different.filter(Boolean).length};
}
export function runtimeCSV(check,runtime="web"){
  const columns=["xM","yM","zM","contactCount","triangleM2","normalN","pitchNm","rollNm","torqueXNm","torqueYNm"];
  const lines=[["site","draw","physicsUs","feedbackUs","timeMs","gapUm","countsDiffer",
    ...["native",runtime].flatMap(s=>columns.map(k=>s+"_"+k))].join(",")];
  for(let j=0;j<=1200;j++){
    const row=[reference.site,reference.d,500,2000,j*.5,check.distance[j],+check.different[j]];
    for(const trace of check.traces){
      const f=trace[j];
      row.push(...f.center,f.points.length,f.area,f.normalN,...f.command,...f.torque);
    }
    lines.push(row.join(","));
  }
  return lines.join("\n")+"\n";
}
const left=52,right=20;
function plot(target,check,j,p,lo){
  if(!target)return;
  const {c,w,h}=target;
  const high=Math.max(.001,check.peak)*1.13;
  const x=i=>left+(i-lo)/(1200-lo)*(w-left-right),y=value=>h-22-value/high*(h-34);
  for(let k=0;k<=3;k++){
    const v=high*k/3;
    path(c,[[left,y(v)],[w-right,y(v)]],p.line);
    caption(c,v.toFixed(3),left-7,y(v),p.muted,11,"right",540,left-9);
  }
  const curve=[];
  for(let i=lo;i<=1200;i++){
    curve.push([x(i),y(check.distance[i])]);
    if(check.different[i]){
      c.fillStyle=p.bad+"4d";c.fillRect(x(i)-1.4,11,2.8,h-32);
      c.fillStyle=p.bad;c.fillRect(x(i)-1.4,6,2.8,4);
    }
  }
  const n=w<455?4:8;
  for(let k=0;k<=n;k++){
    const index=lo+(1200-lo)*k/n;
    caption(c,String(index/2),x(index),h-9,p.muted,11,"center",510,48);
  }
  path(c,curve,p.a,2);
  path(c,[[x(j),8],[x(j),h-19]],p.ink,1.5);
  c.beginPath();c.arc(x(j),y(check.distance[j]),4,0,2*Math.PI);c.fillStyle=p.ink;c.fill();
}
export function exception(data,run,read,choose,current,share){
  const panels=twin("plane",$("planes")).map(el=>Object.fromEntries(
    ["plan","runtime","count","force","area","instant"].map(k=>[k,one(el,"."+k)])));
  let check,failed=false,node,browser;
  const first=()=>read().auditRange==="tail"?1000:0;
  function show(){
    if(failed){$("compare").hidden=true;text("exceptionStatus","Native comparison unavailable");return;}
    const local=read().runtime==="browser";
    pressed($("fixedEngine"),!local);pressed($("myEngine"),local);
    check=local?browser:node;
    if(!check)return;
    const p=palette(),ms=read().auditMs,j=ms*2;
    text("exceptionStatus",dot(tr("Different contact counts"),check.count+" / 1,201"));
    $("compare").classList.remove("pending");
    for(const [i,panel] of panels.entries()){
      const frame=check.traces[i][j];
      text(panel.runtime,i?local?"Your browser":"Recorded Node":"Native MuJoCo");
      const flags=frame.flags??label({...frame,firstS:frame.time>=check.firstS?check.firstS:-1,
        heightM:frame.center[2],triangleM2:frame.area}).flags;
      text(panel.instant,dot(ms+" ms",tr(outcomes[code(flags)])));
      inset(prepare(panel.plan),frame,data.positions[reference.site].yaw,p.side[i],p);
      text(panel.count,tr("Contacts")+" "+frame.points.length);
      text(panel.force,frame.normalN.toFixed(2)+" N");
      text(panel.area,(frame.area*1e6).toFixed(2)+" mm²");
    }
    text("separation",dot(ms+" ms",check.distance[j].toFixed(6)+" µm"));
    $("auditRange").value=read().auditRange;
    $("moveAudit").min=first();$("moveAudit").value=j;
    $("moveAudit").setAttribute("aria-valuetext",ms+" ms");
    $("atAudit").value=ms+" ms";
    $("firstDiff").disabled=check.first<0;
    $("leftAudit").disabled=j===first();$("rightAudit").disabled=j===1200;
    plot(prepare($("gapPlot")),check,j,p,first());
    text("difference",dot(tr("First contact count difference"),check.first<0?"—":check.first*.5+" ms",
      tr("Largest separation"),check.peak.toFixed(6)+" µm",check.maximum*.5+" ms"));
  }
  function setFrame(j){
    if(!check)return;
    read().auditMs=.5*Math.max(0,Math.min(1200,Math.round(j)));
    if(read().auditMs<500)read().auditRange="whole";
    show();share();
  }
  async function load(){
    try{
      const readTrace=async(file,digest)=>JSON.parse(new TextDecoder().decode(
        await asset("../foothold/clocks/data/"+file,digest)));
      const [native,fixed]=await Promise.all([readTrace("trace.json",traceSha),readTrace("trace-node.json",nodeSha)]);
      node=diagnose(data,native,recording(native,fixed));
      try{
        const [web]=await run(reference);
        browser=diagnose(data,native,web);
        $("myEngine").disabled=false;
      }catch{read().runtime="node";share();}
      text("liveStatus",!browser?"Browser comparison unavailable":
        browser.flags[1][20]===browser.flags[0][20]?"Your browser matches the native verdict at 600 ms.":
        "Your browser differs from the native verdict at 600 ms.");
    }catch{failed=true;}
    show();
  }
  $("fixedEngine").onclick=()=>{read().runtime="node";show();share();};
  $("myEngine").onclick=()=>{read().runtime="browser";show();share();};
  $("loadCase").onclick=()=>choose({...reference,ms:read().auditMs,auditMs:read().auditMs,auditRange:read().auditRange,runtime:read().runtime,
    span:read().auditMs>=560?"tail":"whole"},true);
  $("copyAudit").onclick=async()=>{
    const link=current();link.hash="exception";
    try{
      await navigator.clipboard.writeText(link.href);
      text("copyAudit","Copied");setTimeout(()=>text("copyAudit","Copy comparison link"),1600);
    }catch{window.prompt(tr("Copy comparison link"),link.href);}
  };
  $("auditRange").onchange=e=>{
    read().auditRange=e.target.value;
    setFrame(Math.max(first(),2*read().auditMs));
  };
  $("moveAudit").oninput=e=>setFrame(+e.target.value);
  $("firstDiff").onclick=()=>setFrame(check.first);
  $("lastDiff").onclick=()=>setFrame(1200);
  $("maxGap").onclick=()=>setFrame(check.maximum);
  $("leftAudit").onclick=()=>setFrame(2*read().auditMs-1);
  $("rightAudit").onclick=()=>setFrame(2*read().auditMs+1);
  $("gapPlot").onpointerdown=e=>{
    if(!check)return;
    const lo=first(),width=e.currentTarget.clientWidth-left-right;
    setFrame(lo+(1200-lo)*Math.max(0,Math.min(1,(point(e)[0]-left)/width)));
  };
  $("auditCsv").onclick=()=>download("g1-runtime-1947-"+read().runtime+".csv",runtimeCSV(check,read().runtime),"text/csv");
  function start(){
    // Keep the geometry section in place while loading the detail below the fold.
    return load();
  }
  return {show,start};
}
