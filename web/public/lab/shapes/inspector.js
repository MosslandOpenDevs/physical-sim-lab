import {$,node,fmt,signed,tr} from "./study.js";
import {save} from "./download.js";
import {periods} from "./clock.js";
import {readComparison,pairedRecording,inspection,peakCSV} from "./comparison.js";

const seconds=t=>t===null?"—":(t/1e6).toFixed(5)+" s";
const force=n=>n===null?"—":fmt(n,3)+" N";
const periodText=t=>t>=1000?t/1000+" ms":t+" µs";
const stepText=t=>signed(t,0)+" µs";
const difference=(n,digits)=>n!==0&&Math.abs(n)<.5*10**(-digits)?
  (n<0?"−":"+")+Math.abs(n).toExponential(0).replace("-","−"):signed(n,digits);
const setPressed=(b,v)=>b.setAttribute("aria-pressed",String(v));

// Draw the same time range and force scale for both branches. Don't stretch
// short traces at the end of the run. Dots are actually retained readings.
function waveforms(lanes,traces,report,plan){
  const {us,every,end,selected}=report;
  const series=plan.anchors.map((t,i)=>{
    const points=[];
    if(t!==null)for(let dt=-8000;dt<=8000;dt+=us){
      const time=t+dt;
      if(time>=0&&time<end)points.push({dt,n:traces[i].wall[time/us],logged:time%every===selected.phase});
    }
    return points;
  });
  const max=Math.max(1,...series.flat().map(p=>p.n));
  for(const [i,points] of series.entries()){
    const graph=lanes[i].querySelector(".event-wave");
    if(!points.length){graph.style.visibility="hidden";continue;}
    graph.style.visibility="";
    const xy=p=>(150+p.dt*150/8000)+" "+(64-p.n*58/max).toFixed(2);
    graph.querySelector(".signal").setAttribute("d","M"+points.map(xy).join(" L"));
    graph.querySelector(".dots").setAttribute("d",points.filter(p=>p.logged).map(p=>"M"+xy(p)+" h.01").join(" "));
    const [x,y]=xy(points.find(p=>p.dt===plan.shiftUs)).split(" ");
    graph.querySelector("circle").setAttribute("cx",x);
    graph.querySelector("circle").setAttribute("cy",y);
    for(const key of ["x1","x2"])graph.querySelector(".needle").setAttribute(key,x);
  }
}

function plotStarts(report,choose){
  const scale=Math.max(...report.phases.map(p=>Math.abs(p.deltaN)))||1;
  const buttons=report.phases.map(({phase,deltaN})=>{
    const button=node("button");
    button.type="button";button.dataset.start=phase;button.translate=false;
    button.className=deltaN===0?"equal":deltaN>0?"positive":"negative";
    const chart=node("span"),bar=node("i");
    bar.style.height=(49*Math.abs(deltaN)/scale)+"%";chart.append(bar);
    const value=difference(deltaN,2);
    button.append(node("strong",value),chart,node("small",phase+" µs"));
    button.setAttribute("aria-label",phase+" µs · B − A "+difference(deltaN,3)+" N");
    button.onclick=()=>choose(phase);
    return button;
  });
  $("starts").style.setProperty("--count",buttons.length);
  $("starts").replaceChildren(...buttons);
}

export function bindInspector(lanes,lens,{request,standard,exportPair,persist}){
  let choice=readComparison(location.search),plan,report,traces,ids,timer,playing=false,resume=false;
  const period=$("compare-period"),trim=$("compare-trim"),slider=$("micros"),sweep=$("sweep");
  const events=document.querySelectorAll("[data-event]"),sync=document.querySelectorAll("[data-sync]");
  function mode(){
    const active=!!choice;
    $("replay").classList.toggle("comparing",active);
    $("inspector").hidden=!active||!report;
    setPressed($("compare-peaks"),active);setPressed($("regular"),!active);
  }
  function stop(saveTime=false){
    clearTimeout(timer);
    resume=saveTime&&playing&&plan.shiftUs<plan.max;
    if(!playing)return;
    playing=false;setPressed(sweep,false);
    sweep.querySelector("span").textContent="Slow replay";
    if(saveTime)persist();
  }
  function clear(){
    if(choice&&traces)choice.shiftUs=0;
    stop();report=traces=plan=ids=null;
    $("peak-json").disabled=true;
    for(const lane of lanes){
      lane.querySelector(".absent").hidden=true;
      lane.querySelector(".instant").textContent="";
    }
    mode();
  }
  function close(){
    stop();choice=plan=null;mode();
    for(const lane of lanes)lane.querySelector(".absent").hidden=true;
  }
  function recalculate(){
    report=pairedRecording(traces,lens.selection());
    plotStarts(report,phase=>changeClock({phase}));
    const {every,trim:short}=lens.selection();
    period.value=every;trim.checked=short;
    $("one-start").hidden=report.phases.length!==1;
  }
  function locate(patch={}){
    plan=inspection(report,{...choice,...patch});
    choice={event:plan.event,sync:plan.sync,shiftUs:plan.shiftUs};
    mode();
    for(const b of events)setPressed(b,b.dataset.event===plan.event);
    for(const [j,b] of sync.entries()){
      setPressed(b,b.dataset.sync===plan.sync);
      b.disabled=j>0&&plan.times[j-1]===null;
    }
    const {min,max,shiftUs}=plan;
    slider.min=min;slider.max=max;slider.step=report.us;slider.value=shiftUs;
    slider.setAttribute("aria-valuetext",stepText(shiftUs));
    $("lower").textContent=stepText(min);$("upper").textContent=stepText(max);
    $("micro-home").firstElementChild.textContent=stepText(shiftUs);
    $("micro-prev").disabled=shiftUs===min;$("micro-next").disabled=shiftUs===max;
    sweep.disabled=slider.disabled=min===max;
    $("peak-json").disabled=true;
    $("replay").dataset.event=plan.event;
    const {sides,phase,deltaN}=report.selected;
    for(const b of $("starts").children)setPressed(b,Number(b.dataset.start)===phase);
    const delta=$("peak-delta");
    delta.textContent=difference(deltaN,3)+" N";
    delta.className=deltaN<0?"key-a":deltaN>0?"key-b":"";
    $("start-time").textContent=phase+" µs";
    for(const [i,lane] of lanes.entries()){
      const side=sides[i];
      lane.querySelector(".peak-value").textContent=force(side.peakN);
      lane.querySelector(".peak-time").textContent=seconds(side.peakUs);
      const retry=plan.event==="retry";
      lane.querySelector(".absent").textContent=retry?"No positive load recorded during retry":"No positive wall load recorded";
      lane.querySelector(".stat-first span").textContent=retry?"First load on retry":"First contact recorded";
      lane.querySelector(".first-value").textContent=force(retry?side.retryN:side.firstN);
      lane.querySelector(".first-time").textContent=seconds(retry?side.retryUs:side.firstUs);
    }
    const msg=plan.event==="retry"?"Retry contact is the first positive load recorded from 2.460 s onward.":
      plan.event==="first"?"First contact is the first recorded wall load above zero. The two motions are identical up to 2.300 s.":
      plan.sync==="each"?"Each view follows its own peak. Dots are recorded samples.":"Both views use the same time. Each recorded peak stays listed below.";
    $("inspect-caption").textContent=msg;
    request(plan);
  }
  function changeClock(patch){
    stop();lens.setClock(patch);
    if(Object.hasOwn(patch,"phase")){
      report.selected=report.phases[lens.selection().phase/report.us];
    }else recalculate();
    locate({shiftUs:0});
  }
  function load(data,rows){
    traces=data.map(r=>r.fine);ids=rows.map(r=>r.id);
    period.replaceChildren(...periods.filter(t=>t>=traces[0].us).map(t=>new Option(periodText(t),t)));
    if(choice){recalculate();locate();}
  }
  function start(){
    if(!traces||choice)return;
    recalculate();locate({event:"peak",sync:"each",shiftUs:0});
  }
  function followClock(){
    if(!choice)return false;
    stop();recalculate();locate({shiftUs:0});
    return true;
  }
  function move(patch){
    stop();locate(patch);
  }
  function ready(views){
    if(!choice)return;
    const [a,b]=plan.instants;
    $("time-difference").textContent=a===null||b===null?"—":signed((b-a)/1000,2)+" ms";
    for(const [i,lane] of lanes.entries()){
      lane.querySelector(".absent").hidden=!!views[i];
      lane.querySelector(".instant").textContent=seconds(plan.instants[i]);
    }
    waveforms(lanes,traces,report,plan);
    $("peak-json").disabled=false;
    if(playing&&plan.shiftUs<plan.max){
      // Queue at most one reconstruction, including on slower software GPUs.
      timer=setTimeout(()=>locate({shiftUs:plan.shiftUs+report.us}),Math.max(42,report.us*.16));
    }else{
      stop();
      $("comparison-live").textContent=[tr("First reading"),report.selected.phase+" µs",
        ...report.selected.sides.flatMap((side,i)=>[i?"B":"A",force(side.peakN),seconds(side.peakUs),
          tr("Wall load"),force(views[i]?.trace[0].load??null),seconds(plan.instants[i])])].join(" · ");
    }
  }
  $("regular").onclick=()=>{if(choice){close();standard();}};
  $("compare-peaks").onclick=start;
  $("record-pair").onclick=()=>{
    start();$("replay").focus({preventScroll:true});$("replay").scrollIntoView();
    const u=new URL(location.href);u.hash="replay";history.replaceState(null,"",u);
  };
  $("starts").onkeydown=e=>{
    const buttons=[...$("starts").children];
    const i=buttons.indexOf(e.target);
    if(i<0)return;
    const next={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:buttons.length-1}[e.key];
    if(next===undefined)return;
    e.preventDefault();
    if(buttons[next]){buttons[next].focus({preventScroll:true});buttons[next].click();}
  };
  period.onchange=()=>changeClock({every:Number(period.value)});
  trim.onchange=()=>changeClock({trim:trim.checked});
  for(const b of events)b.onclick=()=>move({event:b.dataset.event,shiftUs:0});
  for(const b of sync)b.onclick=()=>move({sync:b.dataset.sync,shiftUs:0});
  slider.oninput=()=>move({shiftUs:Number(slider.value)});
  $("micro-home").onclick=()=>move({shiftUs:0});
  $("micro-prev").onclick=()=>move({shiftUs:plan.shiftUs-report.us});
  $("micro-next").onclick=()=>move({shiftUs:plan.shiftUs+report.us});
  sweep.onclick=()=>{
    if(playing){stop(true);return;}
    playing=true;setPressed(sweep,true);sweep.querySelector("span").textContent="Pause";
    locate({shiftUs:resume?plan.shiftUs+report.us:plan.min});
  };
  $("peak-csv").onclick=()=>save("fr3-peak-pair.csv","text/csv",peakCSV(report,ids));
  $("peak-json").onclick=()=>{stop(true);exportPair(report,plan);};
  mode();
  return {load,ready,clear,close,stop:()=>stop(true),playing:()=>playing,selection:()=>choice,followClock,
    toggleExample(){
      stop();
      const phase=choice&&lens.selection().phase===500?0:500;
      lens.setClock({every:2000,trim:false,phase});
      recalculate();locate({event:"peak",sync:"each",shiftUs:0});
    },
    example(){choice={event:"peak",sync:"each",shiftUs:0};mode();}};
}
