import {$,node,tr,fmt} from "./study.js";
import {save} from "./download.js";
import {initialClock,normalizeClock,readClock,writeClock,recording,periods,logCSV} from "./clock.js";

export function bindRecorder({show,draw,instant,pose,link,compare}){
  const panel=$("recorder"),bank=$("phase-bars"),period=$("period");
  const side=[$("log-a"),$("log-b")];
  let settings=readClock(location.search),runs,readout;
  const usText=t=>t+" µs";
  const sec=t=>t===null?"—":(t/1e6).toFixed(5)+" s";
  function build(){
    const nodes=readout.offsets.map(({phase,peak})=>{
      const button=node("button");
      button.type="button";button.dataset.phase=phase;
      button.setAttribute("translate","no");
      button.title=usText(phase)+" · "+fmt(peak,3)+" N";
      button.append(node("strong",fmt(peak,2)),node("i"," N","sr-record"));
      const bar=node("span");
      bar.style.setProperty("--h",100*peak/Math.max(1,readout.max)+"%");
      button.append(bar,node("small",usText(phase)));
      button.onclick=()=>change({phase});
      return button;
    });
    bank.dataset.count=String(nodes.length);
    bank.style.setProperty("--phases",String(nodes.length));
    bank.replaceChildren(...nodes);
  }
  function refresh(rebuild=false){
    const {side:index,trim,every,phase}=settings;
    const r=runs[index];
    readout=recording(r.fine,settings);
    const {selected,count,span,offsets}=readout;
    if(rebuild)build();
    panel.dataset.side=index?"b":"a";
    period.value=String(every);$("trim").checked=trim;
    side.forEach((b,j)=>b.setAttribute("aria-pressed",String(index===j)));
    for(const b of bank.children)b.setAttribute("aria-pressed",String(+b.dataset.phase===phase));
    $("record-phase").textContent=usText(phase);
    $("record-picked").textContent=fmt(selected.peak,3)+" N";
    $("record-when").textContent=sec(selected.time);
    $("record-range").textContent=fmt(span,3)+" N";
    $("miss-n").textContent=fmt(readout.max-selected.peak,3)+" N";
    $("record-n").textContent=count.toLocaleString("en-US");
    $("single").hidden=offsets.length>1;
    $("logged").disabled=$("pose-at").disabled=selected.time===null;
    $("record-a11y").textContent=[index?"B":"A",usText(every),tr("First reading"),usText(phase),
      fmt(selected.peak,3)+" N",sec(selected.time),tr("Peak spread"),fmt(span,3)+" N"].join(" · ");
  }
  function here(){
    const url=link();
    url.searchParams.set("us",instant());
    url.hash="sampling";
    history.replaceState(null,"",url);
    $("url").hidden=true;
  }
  function setClock(values){
    settings=normalizeClock({...settings,...values},runs[0].fine.us);
    refresh(Object.keys(values).some(k=>k!=="phase"));
    locate();
  }
  function change(values){
    setClock(values);
    if(compare())return;
    here();
    if(readout.selected.time!==null)pose(readout.selected.time,false);
  }
  function locate(){
    if(readout.selected.time===null)draw();
    else show(readout.selected.time/readout.us);
  }
  function load(data,rows){
    runs=data.map(({fine},i)=>({fine,id:rows[i].id}));
    const us=runs[0].fine.us;
    settings=normalizeClock(settings,us);
    period.replaceChildren(...periods.filter(t=>t>=us).map(t=>new Option(
      t>=1000?t/1000+" ms":usText(t),t)));
    panel.hidden=false;
    refresh(true);
  }
  $("logged").onclick=()=>{
    locate();here();pose(readout.selected.time,false);
    $("fast-index").focus({preventScroll:true});
    $("fast-chart").scrollIntoView({block:"center"});
  };
  $("pose-at").onclick=()=>{
    locate();here();
    pose(readout.selected.time);
  };
  $("log-csv").onclick=()=>save("fr3-recording.csv","text/csv",logCSV(runs,settings.trim));
  $("trim").onchange=()=>change({trim:$("trim").checked});
  period.onchange=()=>change({every:+period.value});
  side.forEach((button,i)=>button.onclick=()=>change({side:i}));
  return {
    load,setClock,
    resetClock(patch={}){settings={...initialClock(),...patch};},
    clear(){runs=readout=null;panel.hidden=true;},
    write:url=>writeClock(url,settings),
    selection:()=>readout&&{...settings,end:readout.end},
  };
}
