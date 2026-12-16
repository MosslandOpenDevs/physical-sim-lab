// A second clock over the SAME run. It has no write path to the controller.
import {$,fmt,node} from "./study.js";
import {save} from "./download.js";
import {bindRecorder} from "./recorder.js";
import {writeComparison} from "./comparison.js";

export function peak(fine){
  const value=Math.max(...fine.wall),index=fine.wall.indexOf(value);
  return {index,us:index*fine.us,value};
}
export function fineCSV(runs){
  const [a,b]=runs.map(r=>r.fine);
  if(a.us!==b.us||a.wall.length!==b.wall.length)throw new Error("Unmatched clocks");
  const rows=["us,controlTick,wallAN,wallBN,wristAN,wristBN"];
  for(let i=0;i<a.wall.length;i++){
    const us=i*a.us;
    rows.push([us,Number(us%2000===0),a.wall[i],b.wall[i],a.wrist[i],b.wrist[i]].join(","));
  }
  return rows.join("\n")+"\n";
}

const seconds=us=>(us/1e6).toFixed(5)+" s";
const css=key=>getComputedStyle(document.documentElement).getPropertyValue("--"+key).trim();
export function bindLens(time,link,pose,compare){
  const recorder=bindRecorder({show,draw,instant,pose,link,compare});
  const slider=$("fast-index"),canvas=$("fast-chart"),metrics=$("fast-metrics"),readout=$("fast-readout");
  let runs,peaks,us,start,span;
  const letters=["A","B"],slot=i=>i===0?"key-a":"key-b";
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  function show(index){
    if(!runs)return;
    // Cover at least eight control intervals, including both sides of an early peak.
    const n=runs[0].fine.wall.length;
    span=16000/us;
    const focus=clamp(index,0,n-1);
    start=clamp(focus-span/2,0,n-1-span);
    slider.max=span;slider.value=focus-start;
    draw();
  }
  function clear(){
    recorder.clear();
    runs=null;$("lens-status").textContent="";$("fast-url").hidden=true;
    metrics.replaceChildren();readout.replaceChildren();
    $("fast-clock").textContent=$("fast-scale").textContent="";
    canvas.getContext("2d").clearRect(0,0,canvas.width,canvas.height);
    for(const id of ["fast-index","focus-a","focus-b","focus-now","fine-csv","fast-link","show-instant"])$(id).disabled=true;
  }
  function load(next,requested,rows){
    recorder.load(next,rows);
    runs=next;
    peaks=runs.map(r=>peak(r.fine));us=next[0].fine.us;
    const label=us===2000?"2 ms":us+" µs";
    metrics.replaceChildren(...runs.map((r,i)=>{
      const p=node("div"),title=node("b",letters[i],slot(i)),low=node("span"),high=node("span",null,slot(i));
      const format=(v,t)=>fmt(v,2)+" N · "+seconds(t);
      low.append(node("small","2 ms"),node("strong",format(r.summary.peakContactN,1000*(r.summary.peakContactMs??0))));
      high.append(node("small",label),node("strong",format(peaks[i].value,peaks[i].us)));
      if(!peaks[i].value)low.lastChild.textContent=high.lastChild.textContent="0 N";
      p.append(title,low,high);return p;
    }));
    $("fast-scale").textContent=us===2000?"The two clocks coincide at 2 ms.":"16 ms · 2 ms / "+label;
    for(const id of ["fast-index","focus-a","focus-b","focus-now","fine-csv","fast-link","show-instant"])$(id).disabled=false;
    const miss=peaks.map((p,i)=>p.value-runs[i].summary.peakContactN);
    const restored=/^\d{1,7}$/.test(requested)&&Number(requested)<4000000&&Number(requested)%us===0;
    show(restored?Number(requested)/us:peaks[miss[1]>=miss[0]?1:0].index);
  }
  function draw(){
    if(!runs)return;
    const choice=Number(slider.value),i=start+choice;
    $("fast-url").hidden=true;$("lens-status").textContent="";
    const t=seconds(i*us),w=canvas.clientWidth,h=canvas.clientHeight;
    $("fast-clock").textContent=t;slider.setAttribute("aria-valuetext",t);
    readout.replaceChildren(...runs.map(({fine},j)=>node("b",letters[j]+"  "+fmt(fine.wall[i],3)+" N",slot(j))),
      node("span",(i*us)%2000===0?"Control sample":"Between control samples"));
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    const g=canvas.getContext("2d");
    const values=runs.map(r=>r.fine.wall.subarray(start,start+span+1));
    const ceiling=Math.max(5,5*Math.ceil(Math.max(...values.flatMap(v=>Array.from(v)))/5));
    const left=53,right=w-27,top=16,bottom=h-27;
    const X=n=>left+n*(right-left)/span,Y=v=>bottom-(v/ceiling)*(bottom-top);
    g.scale(ratio,ratio);
    g.font="11px "+css("mono");g.textBaseline="middle";g.textAlign="right";
    for(const v of [0,ceiling/2,ceiling]){
      g.fillStyle=css("muted");g.fillText(v+" N",left-8,Y(v),43);
      g.strokeStyle=css("line");g.beginPath();g.moveTo(left,Y(v));g.lineTo(right,Y(v));g.stroke();
    }
    g.textAlign="center";
    for(let k=0;k<=span;k++){
      const t=(start+k)*us;
      if(t%2000===0){
        const x=X(k);g.strokeStyle=css("line");g.beginPath();g.moveTo(x,top);g.lineTo(x,bottom);g.stroke();
        if(t%(w<490?8000:4000)===0){
          g.fillStyle=css("muted");g.fillText((t/1000)+" ms",x,bottom+16);
        }
      }
    }
    const log=recorder.selection();
    if(log?.trim&&log.end<=(start+span)*us){
      g.fillStyle=css("muted");g.globalAlpha=.16;
      const from=X(Math.max(0,log.end/us-start));
      g.fillRect(from,top,right-from,bottom-top);g.globalAlpha=1;
    }
    for(const j of [1,0]){
      const color=css(j?"b":"a"),series=values[j];
      g.strokeStyle=color;g.lineWidth=2;g.setLineDash(j?[]:[5,3]);
      g.beginPath();series.forEach((v,k)=>k?g.lineTo(X(k),Y(v)):g.moveTo(X(k),Y(v)));g.stroke();g.setLineDash([]);
      series.forEach((v,k)=>{
        const control=((start+k)*us)%2000===0;
        if(!control&&k!==choice)return;
        g.fillStyle=control?css("panel"):color;
        g.beginPath();g.arc(X(k),Y(v),k===choice?6:4,0,Math.PI*2);g.fill();g.stroke();
      });
    }
    // Hollow diamonds mark retained observations, independent of the
    // controller's 2 ms circles. A trimmed interval stays visible in grey.
    if(log){
      g.strokeStyle=css(log.side?"b":"a");g.lineWidth=1.8;
      const size=Math.min(6,Math.max(2,(right-left)/span*log.every/us*.36));
      values[log.side].forEach((v,k)=>{
        const t=(start+k)*us;
        if(t>=log.end||t%log.every!==log.phase)return;
        const x=X(k),y=Y(v);
        g.beginPath();g.moveTo(x,y-size);g.lineTo(x+size,y);g.lineTo(x,y+size);
        g.lineTo(x-size,y);g.closePath();g.fillStyle=css("panel");g.fill();g.stroke();
      });
    }
    g.strokeStyle=css("ink");g.lineWidth=1;
    g.beginPath();g.moveTo(X(choice),5);g.lineTo(X(choice),bottom);g.stroke();
  }
  $("focus-a").onclick=()=>show(peaks[0].index);
  $("focus-b").onclick=()=>show(peaks[1].index);
  $("focus-now").onclick=()=>show(Math.round(time()*1000/us));
  $("fine-csv").onclick=()=>save("fr3-substeps.csv","text/csv",fineCSV(runs));
  function instant(){return runs?(start+Number(slider.value))*us:null;}
  $("show-instant").onclick=()=>pose(instant());
  $("fast-link").onclick=async()=>{
    const url=writeComparison(link(),null);
    url.searchParams.set("us",instant());url.searchParams.set("frame",instant());url.searchParams.set("ms",Math.floor(instant()/2000)*2);url.hash="sampling";
    history.replaceState(null,"",url);
    try{
      await navigator.clipboard.writeText(url.href);$("lens-status").textContent="Scene link copied";
    }catch{
      const el=$("fast-url");el.value=url.href;el.hidden=false;el.focus();el.select();
      $("lens-status").textContent="Copy the selected link";
    }
  };
  slider.oninput=draw;
  new ResizeObserver(draw).observe(canvas);
  return {load,clear,draw,instant,focus:at=>show(at/us),write:recorder.write,resetClock:recorder.resetClock,
    setClock:recorder.setClock,selection:recorder.selection};
}
