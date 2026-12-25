import {baseline} from "./opponent.js";
import {createLandingProbe} from "../landing/challenge.js";
import {presets,key,stepMs,samples,lastMs,feet,presetOf} from "./protocol.js";
import {crossSection,drawCut,inspectTarget} from "./section.js";
import {studio,ink} from "./studio.js";
import {frameSheet} from "./snapshot.js";
import {Solver} from "./pool.js";
import {el,t,ms,node,save,dark} from "./elements.js";

const footNames=["Front left","Front right","Rear left","Rear right"];
const labels=[...footNames,"Non-foot","Stable now"];
const bits=mask=>(mask&1)+((mask>>1)&1)+((mask>>2)&1)+(mask>>3);
const fixed=n=>n.toFixed(3)+" mm";
function traceText(items){
  const columns=["side","baseCm","rollDeg","ms","heightM","tiltDeg",...feet,
    "nonFootNow","closestBodyGeom","gapMm","stableNow","disqualified",
    ...Array.from({length:items[0].trace.nq},(_,i)=>"qpos"+i),
    ...Array.from({length:items[0].trace.nv},(_,i)=>"qvel"+i)];
  const rows=[columns.join(",")];
  items.forEach(({trace,row},side)=>{
    const {nq,nv,qpos,velocity}=trace;
    for(let i=0;i<samples;i++){
      const c=trace.contacts[i];
      rows.push([side?"B":"A",row.baseCm,row.rollDeg,i*stepMs,qpos[i*nq+2],trace.tilt[i],
        ...feet.map((_,j)=>(trace.feet[i]>>j)&1),+!!c,c?.geom,c?.gap,trace.stable[i],
        +(row.nonFootMs!==null&&row.nonFootMs<=i*stepMs),
        ...qpos.subarray(i*nq,i*nq+nq),...velocity.subarray(i*nv,i*nv+nv)].join(","));
    }
  });
  return rows.join("\n")+"\n";
}
function intervals(trace){
  return labels.map((_,lane)=>{
    const active=i=>lane<4?(trace.feet[i]&(1<<lane)):lane===4?trace.contacts[i]:trace.stable[i];
    const spans=[];
    for(let i=0;i<samples;i++)if(active(i)){
      const from=i;
      while(i+1<samples&&active(i+1))i++;
      spans.push([from,i+1]);
    }
    return spans;
  });
}
function paintTrack(canvas,bands,lane,side,index){
  const w=Math.round(canvas.clientWidth*2);
  if(!w)return;
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==44)canvas.height=44;
  const c=canvas.getContext("2d");
  c.clearRect(0,0,w,44);
  c.fillStyle=dark()?"#20394b":"#dae6ec";c.fillRect(0,5,w,34);
  c.fillStyle=lane===4?(dark()?"#ffb579":"#9e440e"):dark()?ink(side):side?"#603faa":"#006451";
  for(const [a,b] of bands)c.fillRect(a*w/(samples-1),5,Math.max(3,(b-a)*w/(samples-1)),34);
  c.fillStyle=dark()?"#fff":"#101c23";c.fillRect(Math.round(index*(w-4)/(samples-1)),0,4,44);
}
function describe(trace){
  const name=trace.name;
  if(name==="base")return t("Trunk");
  const [leg,joint]=name.split("_");
  const piece=joint?{thigh:"thigh",calf:"calf",hip:"hip"}[joint]:"foot";
  return t(footNames[feet.indexOf(leg)]+" "+piece);
}
export async function setupReplay(state,bytes,tables){
  const solver=new Solver(bytes);
  let pair,target,ticket=0,ready=false,raf,locked=state.locked,mismatch=false,stored;
  const panels=[];
  for(const side of [0,1]){
    const card=el("side").content.firstElementChild.cloneNode(true);
    el("pair").append(card);
    const get=cls=>card.querySelector("."+cls);
    get("tag").textContent=side?"B":"A";
    const tracks=node("div",undefined,"track"),summary=node("p");
    const heading=node("h3");
    tracks.append(heading);
    const lanes=labels.map(label=>{
      const bar=node("canvas"),lane=node("div",undefined,"lane");
      bar.setAttribute("role","img");
      const caption=node("span",label);
      lane.append(caption,bar);
      bar.onclick=e=>seek(Math.round((samples-1)*e.offsetX/bar.clientWidth)*stepMs);
      tracks.append(lane);
      return bar;
    });
    tracks.append(summary);el("tracks").append(tracks);
    // Only for kinematics of the selected sample. The workers own the dynamics.
    const pose=await createLandingProbe(bytes,presets.reference,{height:.4,rollDeg:8});
    const panel={pose,get,summary,heading,lanes};
    try{
      panel.view=studio(get("scene"),side,(pos,at)=>panels[1-side]?.view?.mirror(pos,at),pose);
      get("scene").querySelector("canvas").setAttribute("role","img");
    }catch{
      get("scene").replaceChildren(node("span","3D unavailable. The section and data still work."));
    }
    panels.push(panel);
  }

  function enable(value){
    ready=value;
    if(value)el("still").hidden=true;
    el("snapshot").disabled=!value||!panels.every(panel=>panel.view);
    el("compare").classList.toggle("busy",!value);
    el("compare").setAttribute("aria-busy",String(!value));
    for(const name of ["play","back","next","trace","scrub","link","lock","shapes","angle"])el(name).disabled=!value;
    for(const button of el("events").children)button.disabled=!value;
  }
  function draw(capture=false){
    if(!ready)return;
    const i=state.ms/stepMs;
    el("clock").textContent=ms(state.ms);
    el("scrub").value=state.ms;el("scrub").setAttribute("aria-valuetext",ms(state.ms));
    el("back").disabled=i===0;el("next").disabled=i===samples-1;
    for(const button of el("events").children)button.setAttribute("aria-pressed",+button.dataset.time===state.ms);
    const cuts=panels.map(({pose},j)=>{
      const {qpos,nq}=pair[j].trace;
      pose.data.qpos.set(qpos.subarray(i*nq,(i+1)*nq));
      pose.mujoco.mj_fwdPosition(pose.model,pose.data);
      return crossSection(pose,target.index);
    });
    const extents=cuts.map(c=>Math.max(4.5,c.gapMm*1.9,-c.gapMm*6));
    const sections=[];
    panels.forEach(({get,view,lanes},j)=>{
      const {trace,bands}=pair[j],cut=cuts[j],mask=trace.feet[i];
      view?.frame(mask,cut,trace.contacts[i]?.geom===target.index,state.shapes,target.name);
      get("tilt").textContent=trace.tilt[i].toFixed(1)+"°";
      get("support").textContent=bits(mask)+" / 4";
      get("distance").textContent=fixed(cut.gapMm);
      const extent=locked?Math.max(...extents):extents[j];
      drawCut(get("section"),cut,extent,ink(j));
      if(capture===true)sections.push({section:cut,extent,color:ink(j)});
      if(el("diagnostics").open)lanes.forEach((bar,lane)=>paintTrack(bar,bands[lane],lane,j,i));
    });
    if(capture===true)frameSheet(state,panels,pair,sections);
  }
  el("snapshot").onclick=()=>{if(ready){stop();draw(true);}};
  function stop(){
    cancelAnimationFrame(raf);raf=undefined;
    el("play").textContent=state.ms===lastMs?"Replay":"Play";
  }
  function seek(time){
    if(!ready)return;
    state.ms=Math.min(lastMs,Math.max(0,Math.round(time/stepMs)*stepMs));
    stop();draw();
  }
  function play(){
    if(!ready)return;
    if(raf!==undefined)return stop();
    if(state.ms===lastMs)state.ms=0;
    let cursor=state.ms,previous=performance.now();
    el("play").textContent="Pause";
    const tick=now=>{
      cursor+=Math.max(0,Math.min(100,now-previous))*Number(el("speed").value);
      previous=now;state.ms=Math.min(lastMs,Math.round(cursor/stepMs)*stepMs);
      draw();
      if(state.ms===lastMs)stop();
      else raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
  }
  el("play").onclick=play;
  el("scrub").oninput=e=>seek(+e.target.value);
  el("back").onclick=()=>seek(state.ms-stepMs);
  el("next").onclick=()=>seek(state.ms+stepMs);
  function camera(){
    el("angle").value=state.view;
    for(const panel of panels)panel.view?.setCamera(state.view,state.baseCm);
  }
  el("angle").onchange=e=>{state.view=e.target.value;camera();draw();};
  el("shapes").setAttribute("aria-pressed",state.shapes);
  el("shapes").onclick=()=>{
    state.shapes=!state.shapes;el("shapes").setAttribute("aria-pressed",state.shapes);draw();
  };
  el("lock").setAttribute("aria-pressed",locked);
  el("lock").onclick=()=>{
    state.locked=locked=!locked;el("lock").setAttribute("aria-pressed",locked);draw();
  };
  el("diagnostics").ontoggle=draw;
  el("trace").onclick=()=>save("go2-"+state.baseCm+"cm-"+state.rollDeg+"deg-traces.csv",traceText(pair));

  function annotate(){
    if(!ready)return;
    const section=describe(target);
    panels.forEach(({get,lanes,heading,summary},j)=>{
      const {row,bands}=pair[j];
      const title=j?(presetOf(stored)==="example"?"Hip gain 39":"Test controller"):state.opponent?t("Ranked controller")+" · #"+(state.opponent.rank??"—"):baseline(state).name;
      get("name").textContent=title;
      get("outcome").textContent=row.failure?(row.nonFootMs!==null?t("Failed")+" · "+ms(row.nonFootMs):t("No stable finish")):t("Pass")+" · "+ms(row.stableMs);
      get("outcome").dataset.fail=!!row.failure;
      get("body-label").textContent=section;
      heading.textContent=(j?"B":"A")+" · "+t(title);
      summary.textContent=t("First non-foot contact")+" "+ms(row.nonFootMs)+" · "+t("Final stable stretch")+" "+ms(row.finalStableMs);
      for(const [k,lane] of lanes.entries()){
        const text=bands[k].map(([a,b])=>ms(a*2)+"–"+ms((b-1)*2)).join(", ");
        lane.setAttribute("aria-label",t(labels[k])+" · "+(text||"—"));
      }
    });
    const rows=pair.map(p=>p.row);
    const events=el("events"),flags=el("flags");
    events.replaceChildren();flags.replaceChildren();
    const markers=new Set();
    function event(label,time,kind,side){
      if(time==null)return;
      const button=node("button");
      button.dataset.kind=kind;button.dataset.time=time;
      const before=side==null?"":(side?"B":"A")+" · ";
      button.append(node("span",before+t(label)),node("b",ms(time)));
      button.onclick=()=>seek(time);
      events.append(button);
      if(markers.has(time))return;
      markers.add(time);
      const flag=node("i");
      flag.style.left=(100*time/lastMs)+"%";
      flag.style.setProperty("--flag",kind==="contact"?"var(--bad)":side===1?"var(--b)":"var(--a)");
      flags.append(flag);
    }
    const first=rows.map(r=>r.firstFootMs).filter(x=>x!==null);
    if(first.length)event("First foot",Math.min(...first),"first");
    rows.forEach((r,j)=>event("Non-foot contact",r.nonFootMs,"contact",j));
    rows.forEach((r,j)=>event(r.failure?"Stable after failure":"Stable",r.finalStableMs,"stable",j));
    if(rows.some(r=>r.finalStableMs===null))event("End",lastMs,"end");
    const note=el("note");note.replaceChildren();
    if(mismatch)note.append(t("Replay differs from the saved score. Showing the local replay.")+" ");
    if(target.nonFoot){
      const j=rows.findIndex(r=>r.nonFootMs===target.ms),r=rows[j];
      note.append(node("b",(j?"B":"A")+" · "+ms(target.ms)+" · "+section+" · "+fixed(r.firstGapMm)+" — "), "");
      note.append(t(r.firstGapMm>0?"The gap enters the 1 mm margin. This disqualifies the run.":"The shape reaches the floor. This disqualifies the run."));
      if(r.finalStableMs!==null)note.append(" "+t("Stable later")+" · "+ms(r.finalStableMs)+".");
    }else{
      note.append(t("The sections track the first foot to touch in A. The orange line marks the 1 mm contact margin."));
    }
    note.append(" "+t(locked?"Same scale in both sections.":"Each section has its own scale."));
    draw();
  }
  el("lock").addEventListener("click",annotate);
  let loading=false;
  function invalidate(){
    ticket++;stop();enable(false);
    if(loading)solver.close();
    loading=false;
    el("events").replaceChildren();el("flags").replaceChildren();
    for(const {get,summary,heading} of panels){
      for(const cls of ["name","outcome","distance","body-label","tilt","support"])get(cls).textContent="—";
      summary.textContent=heading.textContent="";
    }
    el("clock").textContent="—";
  }
  async function load(when){
    invalidate();
    const id=ticket,index=key(state);
    const a=baseline(state),b=structuredClone(state.entry);
    el("note").textContent="Loading the two landings…";loading=true;
    try{
      const left=await solver.solve(index,a,true);
      if(id!==ticket)return;
      const right=await solver.solve(index,b,true);
      if(id!==ticket)return;
      pair=[left,right];stored=b;
      const tablesNow=tables();
      mismatch=pair.some(({row},i)=>{
        const expected=(i?tablesNow.b:tablesNow.a).get(index);
        return expected&&["stableMs","failure","nonFootMs"].some(k=>expected[k]!==row[k]);
      });
      for(const r of pair)r.bands=intervals(r.trace);
      target=inspectTarget(panels[0].pose,pair);
      const time=when==="stable"?right.row.stableMs:when==="event"?target.ms:when;
      if(typeof time==="number")state.ms=time;
      enable(true);camera();stop();annotate();
    }catch(error){
      if(id!==ticket)return;
      console.error(error);enable(false);el("still").hidden=true;
      el("note").textContent="Replay unavailable. Select another pose or reload the page.";
    }finally{if(id===ticket)loading=false;}
  }
  new ResizeObserver(()=>{if(ready){camera();draw();}}).observe(el("pair"));
  window.addEventListener("moss:display",annotate);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  return {load,invalidate,stop,ready:()=>ready};
}
