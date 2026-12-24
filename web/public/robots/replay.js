import {createViewer} from "./view.js";
import {showDownload} from "./download.js";

export async function fetchAsset(url,{gzip=false}={}) {
  const response=await fetch(url);
  if (!response.ok) throw new Error(`Asset HTTP ${response.status}`);
  return gzip?new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer():response.arrayBuffer();
}
// A new condition reloads the page. Keep the comparison in sight if the reader
// had already scrolled to it.
export function reopen(query) {
  const scrolled=document.getElementById("trial").getBoundingClientRect().top<0;
  location.assign(query+(scrolled?"#trial":""));
}
// A row of the results table opens its pair and plays it. The next page reads this once.
const playKey="moss.play";
export function replayLink(link,query) {
  link.href=query+"#trial";
  link.addEventListener("click",event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(link.search===location.search) {
      // This pair is already on the page.
      event.preventDefault();
      document.getElementById("trial").scrollIntoView();
      for(const id of ["reset","play"])document.getElementById(id).click();
      return;
    }
    try{sessionStorage.setItem(playKey,query);}catch{/* the pair still opens */}
  });
}
function chosen() {
  try{
    const query=sessionStorage.getItem(playKey);
    sessionStorage.removeItem(playKey);
    return query!==null&&query===location.search;
  }catch{return false;}
}
export const seconds=value=>value===null?"—":`${value.toFixed(2)} s`;

export async function mountReplay({duration,load,labels,describe,highlight,track=true,timeStep,onTime,decorate}) {
  const byId=id=>document.getElementById(id),autoplay=chosen();
  const play=byId("play"),reset=byId("reset"),scrub=byId("time"),clock=byId("clock");
  // The rows are in place before the model arrives, so nothing moves on load.
  const rows=["left","right"].map(id=>labels.map(label=>{
    const term=document.createElement("dt"),value=document.createElement("dd");
    term.textContent=label;value.textContent="—";
    byId(`${id}-metrics`).append(term,value);
    return value;
  }));
  try {
    showDownload(byId("status"));
    const runs=await load();
    const views=runs.map((run,index)=>{
      const id=index?"right":"left";
      const viewer=createViewer(byId(`${id}-view`),{track,focus:run.focus,decorate});
      viewer.load(run);
      return {run,viewer,values:rows[index],state:byId(`${id}-state`)};
    });
    scrub.max=duration;
    let time=0,frame=null,previous=null,queued;
    function render(target) {
      if(target<time) for(const run of runs) run.reset();
      time=timeStep?Math.round(target/timeStep)*timeStep:target;
      scrub.value=time;
      const digits=timeStep&&timeStep<.01?3:2;
      clock.textContent=`${time.toFixed(digits)} / ${duration.toFixed(digits)} s`;
      onTime?.(time);
      for (const {run,viewer,values,state} of views) {
        run.advanceTo(time);
        const metrics=run.metrics();
        const report=describe(metrics,time>=duration);
        state.textContent=report.state;
        values.forEach((value,index)=>{value.textContent=report.values[index];});
        highlight?.(viewer,metrics);
        viewer.draw();
      }
    }
    function pause() {
      cancelAnimationFrame(frame);
      frame=previous=null;
      play.textContent=time>=duration?"Replay both":"Play both";
    }
    function tick(now) {
      render(Math.min(duration,time+(previous===null?0:Math.min(0.05,(now-previous)/1000))));
      previous=now;
      if (time>=duration) pause();
      else frame=requestAnimationFrame(tick);
    }
    play.addEventListener("click",()=>{
      if (frame!==null) {pause();return;}
      if (time>=duration) render(0);
      play.textContent="Pause both";
      frame=requestAnimationFrame(tick);
    });
    reset.addEventListener("click",()=>{cancelAnimationFrame(queued);pause();render(0);});
    scrub.addEventListener("input",()=>{
      pause();
      cancelAnimationFrame(queued);
      const target=Number(scrub.value);
      queued=requestAnimationFrame(()=>{render(target);pause();});
    });
    render(0);
    play.disabled=reset.disabled=scrub.disabled=false;
    byId("status").hidden=true;
    if(autoplay) {
      byId("trial").scrollIntoView();
      play.focus({preventScroll:true});
      play.click();
    }
  } catch (error) {
    window.MossFailed(byId("status"));
    console.error(error);
  }
}
