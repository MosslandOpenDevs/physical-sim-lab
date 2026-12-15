import {baseline,cases,postExitMs} from "./challenge.js";
const el=id=>document.getElementById(id);
const sec=t=>t.toFixed(3)+" s";
const node=(tag,content,cls)=>{
  const element=document.createElement(tag);
  if(cls)element.className=cls;
  if(content!=null)element.textContent=content;
  return element;
};
const pct=t=>100*t/8+"%";
const same=(a,b)=>["slow","scale","trigger"].every(k=>a[k]===b[k]);

export function courseTimeline(current,entry,url){
  const grid=document.querySelector("#courses .course-grid");
  const status=el("progress-courses");
  function jump(ms){
    const slider=el("time");
    if(slider.disabled)return;
    slider.value=ms/1000;
    slider.dispatchEvent(new Event("input",{bubbles:true}));
  }
  function mark(t){grid.style.setProperty("--cursor",pct(t));}
  function lane(heading,row,course,side){
    const section=node("section",undefined,"course-lane");
    const head=node("div",undefined,"lane-head");
    const name=node("h4");
    name.append(node("b",side),node("span",heading));
    head.append(name,node("strong",row.outcome,row.outcome==="Clear"?"good":"bad"));
    const strip=node("div",undefined,"course-track");
    strip.setAttribute("aria-hidden","true");
    if(row.enter!==null){
      const patch=node("span",undefined,"patch");
      patch.style.left=pct(row.enter);patch.style.width=pct((row.exit??row.fallTime??8)-row.enter);
      strip.append(patch);
    }
    if(row.exit!==null){
      const after=node("span",undefined,"after");
      after.style.left=pct(row.exit);after.style.width=pct((row.fallTime??8)-row.exit);
      strip.append(after);
    }
    const keys=node("div",undefined,"course-events");
    for(const [code,label] of [["enter","Patch entry"],["exit","Upright exit"],["fallTime","Fall time"]]){
      const time=row[code];
      if(time!==null){
        const tick=node("i",undefined,code);
        tick.style.left=pct(time);
        strip.append(tick);
      }
      const block=node("div"),event=node("span",label);
      block.append(event);
      if(time===null)block.append(node("span","—"));
      else{
        const ms=Math.round(time*1000);
        const link=node("a",sec(time));
        link.href=url(course.id,entry,ms);link.dataset.event=code;
        link.addEventListener("click",e=>{
          if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||course!==current||el("time").disabled)return;
          e.preventDefault();jump(ms);
          history.replaceState(null,"",url(course.id,entry,ms));
          document.querySelector(".compare").scrollIntoView({block:"center"});
        });
        block.append(link);
      }
      keys.append(block);
    }
    if(course===current)strip.append(node("i",undefined,"cursor"));
    section.append(head,strip,keys);
    const interval=postExitMs(row);
    if(interval!==null){
      const gap=node("p",undefined,"fall-gap");
      gap.append(node("span","Exit to fall"),node("b",interval+" ms"));
      section.append(gap);
    }
    return section;
  }
  function paint(fixed,test,recorded){
    grid.replaceChildren();
    for(const course of cases){
      const card=node("article",undefined,"course-card");
      card.dataset.course=course.id;
      const title=node("h3");
      const link=node("a",course.title);
      link.href=url(course.id,entry);
      if(course===current){link.setAttribute("aria-current","page");card.classList.add("current");}
      title.append(link,node("small","μ "+course.grip+" · "+(course.end-1.5).toFixed(1)+" m · "+course.speed+" m/s"));
      const trial=rows=>rows.find(r=>r.id===course.id);
      card.append(title,lane("Constant command",trial(fixed),course,"A"),lane("Test controller",trial(test),course,"B"));
      grid.append(card);
    }
    status.replaceChildren(node("span",recorded?"Recorded trials":"Evaluated locally"),node("span","B"),node("span",entry.name),
      node("b",test.filter(r=>r.outcome==="Clear").length+" / 4"),node("span","Clears"));
    if(location.hash==="#courses")el("courses").scrollIntoView({block:"start"});
    window.addEventListener("moss:display",()=>{
      for(const link of grid.querySelectorAll("a")){
        const u=new URL(link.href);
        u.searchParams.set("lang",document.documentElement.lang);
        u.searchParams.set("theme",document.documentElement.dataset.theme);
        link.href=u.href;
      }
    });
  }
  function load(results,example){
    try{
      const baselineRows=results.find(r=>same(r.entry,baseline)).trials;
      const match=[...results,example].find(r=>r&&same(r.entry,entry));
      if(!baselineRows.every(row=>Object.hasOwn(row,"enter")))throw Error("Incompatible trial records");
      if(match)return paint(baselineRows,match.trials,true);
      const worker=new Worker(new URL("./timeline-worker.js",import.meta.url),{type:"module"});
      const failed=()=>{worker.terminate();status.textContent="Four-course comparison unavailable. Reload to try again.";};
      worker.onerror=failed;
      worker.onmessage=({data})=>{
        if(data.error)return failed();
        worker.terminate();
        paint(baselineRows,data.trials,false);
      };
      worker.postMessage(entry);
    }catch{status.textContent="Four-course comparison unavailable. Reload to try again.";}
  }
  return {load,jump,mark};
}
