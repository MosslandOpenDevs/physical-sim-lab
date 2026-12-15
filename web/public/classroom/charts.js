import {heights,rolls,poses,key,lastMs,maxScoreMs} from "../robots/landing-grid/protocol.js";
import {verdict,leadSeries} from "./lesson.js";
import {el,part,dark} from "./ui.js";

const labels={left:"A only",right:"C only",fasterLeft:"A faster",fasterRight:"C faster",same:"Same time",neither:"Neither passed"};
const inks=()=>dark()?
  {left:"#5cf3d6",right:"#ffb359",fasterLeft:"#2c887d",fasterRight:"#ab723f",same:"#607584",neither:"#ed6c84"}:
  {left:"#00634f",right:"#984100",fasterLeft:"#6dc1af",fasterRight:"#f3b36c",same:"#9babb4",neither:"#a02850"};
const countFeet=mask=>(mask&1)+((mask>>1)&1)+((mask>>2)&1)+((mask>>3)&1);
export function read(trace,i,signal){
  if(signal==="feet")return countFeet(trace.feet[i]);
  return signal==="tilt"?trace.tilt[i]:trace.qpos[i*trace.nq+2]*100;
}
function frame(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return null;
  const ratio=Math.min(2,devicePixelRatio);
  const x=Math.round(w*ratio),y=Math.round(h*ratio);
  if(canvas.width!==x||canvas.height!==y){canvas.width=x;canvas.height=y;}
  const ctx=canvas.getContext("2d");
  ctx.setTransform(x/w,0,0,y/h,0,0);ctx.clearRect(0,0,w,h);
  ctx.font="11px ui-monospace,monospace";ctx.textBaseline="middle";
  const theme=getComputedStyle(document.documentElement);
  const c=(name)=>theme.getPropertyValue("--"+name).trim();
  return {ctx,w,h,c};
}
function line(ctx,x,y,u,v){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
}
function axes(box,maxTime,maxValue,step,minValue=0){
  const {ctx,w,h,c}=box;
  const l=35,r=w-19,t=10,b=h-23;
  const x=n=>l+(r-l)*n/maxTime,y=n=>b-(b-t)*(n-minValue)/(maxValue-minValue);
  ctx.lineWidth=1;ctx.fillStyle=c("muted");ctx.strokeStyle=c("line");
  ctx.textAlign="right";
  for(let i=minValue;i<=maxValue;i+=step){
    line(ctx,l,y(i),r,y(i));ctx.fillText(i,l-6,y(i));
  }
  ctx.textAlign="center";
  const divisions=w<440?2:maxTime===3000?6:4;
  for(let j=0;j<=divisions;j++){
    const v=maxTime*j/divisions;
    ctx.fillText(v,x(v),h-8);
  }
  return {x,y,l,r,t,b};
}
function cursor(ctx,c,x,t,b){
  ctx.strokeStyle=c("ink");ctx.lineWidth=1.2;
  line(ctx,x,t-3,x,b+4);
}
export function pairedChart(pair,v,signal,end){
  const box=frame(el("curve"));
  if(!box||!pair?.[0]?.trace)return;
  const {ctx,c}=box;
  const n=end/2;
  let top=signal==="feet"?4:0;
  const series=pair.map(({trace})=>Array.from({length:n+1},(_,i)=>{
    const value=read(trace,i,signal);top=Math.max(top,value);return value;
  }));
  const tick=signal==="feet"?1:Math.max(1,Math.ceil(top/4));
  const {x,y,t,b}=axes(box,end,4*tick,tick);
  for(const [j,values] of series.entries()){
    const tone=c(j?"b":"a");
    ctx.strokeStyle=tone;ctx.lineWidth=j?2:2.4;
    ctx.setLineDash(j?[6,3]:[]);ctx.beginPath();
    let previous;
    for(let i=0;i<values.length;i++){
      if(signal==="feet"&&i)ctx.lineTo(x(2*i),y(previous));
      ctx.lineTo(x(2*i),y(values[i]));previous=values[i];
    }
    ctx.stroke();ctx.setLineDash([]);
    const row=pair[j].row,at=row.nonFootMs??row.stableMs;
    if(at!==null&&at<=end){
      ctx.fillStyle=tone;
      ctx.fillRect(x(at)-2,t+j*5,5,5);
    }
  }
  if(v.ms<=end){
    cursor(ctx,c,x(v.ms),t,b);
    for(const [j,values] of series.entries()){
      ctx.beginPath();ctx.arc(x(v.ms),y(values[v.ms/2]),j?3.3:4.8,0,Math.PI*2);
      ctx.fillStyle=c(j?"b":"a");ctx.fill();
    }
  }
}
export function eventTime(e,end=lastMs){
  const rect=e.currentTarget.getBoundingClientRect();
  const x=(e.clientX-rect.left-35)/(rect.width-54);
  return Math.min(end,Math.max(0,2*Math.round(x*end/2)));
}

export function coverageChart(a,b,v){
  const box=frame(el("slope"));
  if(!box||!b.size)return;
  const {ctx,c}=box;
  if(el("show-gap").getAttribute("aria-pressed")==="true"){
    const {gap}=leadSeries(a,b);
    const step=Math.max(1,Math.ceil(Math.max(...gap.map(Math.abs))/3));
    const max=Math.max(1,Math.ceil(Math.max(...gap)/step))*step;
    const min=Math.min(-1,Math.floor(Math.min(...gap)/step))*step;
    const {x,y,t,b:bottom}=axes(box,maxScoreMs,max,step,min);
    ctx.strokeStyle=c("muted");
    line(ctx,x(0),y(0),x(maxScoreMs),y(0));
    for(const positive of [false,true]){
      const color=c(positive?"b":"a");
      ctx.strokeStyle=ctx.fillStyle=color;
      ctx.beginPath();ctx.moveTo(x(0),y(0));
      let prev=0;
      for(const [i,n] of gap.entries()){
        const next=positive?Math.max(0,n):Math.min(0,n);
        if(prev===next)continue;
        ctx.lineTo(x(2*i),y(prev));ctx.lineTo(x(2*i),y(next));
        prev=next;
      }
      ctx.lineTo(x(maxScoreMs),y(prev));ctx.lineTo(x(maxScoreMs),y(0));ctx.closePath();
      ctx.globalAlpha=.22;ctx.fill();ctx.globalAlpha=1;
      ctx.save();ctx.beginPath();
      ctx.rect(x(0)-1,positive?t-2:y(0),x(maxScoreMs)-x(0)+2,positive?y(0)-t+2:bottom-y(0)+2);
      ctx.clip();
      ctx.lineWidth=1.6;
      ctx.beginPath();
      prev=0;
      for(const [i,n] of gap.entries()){
        const next=positive?Math.max(0,n):Math.min(0,n);
        if(prev===next)continue;
        ctx.moveTo(x(2*i),y(prev));
        ctx.lineTo(x(2*i),y(next));
        if(next!==0){
          let j=i+1;
          while(j<gap.length&&gap[j]===n)j++;
          ctx.lineTo(x(Math.min(maxScoreMs,2*j)),y(next));
        }
        prev=next;
      }
      ctx.stroke();
      ctx.restore();
    }
    cursor(ctx,c,x(v.deadline),t,bottom);
    const n=gap[v.deadline/2];
    ctx.beginPath();ctx.arc(x(v.deadline),y(n),4,0,2*Math.PI);
    ctx.strokeStyle=c("panel");ctx.fillStyle=c(n>0?"b":n<0?"a":"ink");
    ctx.lineWidth=1;ctx.fill();ctx.stroke();
    return;
  }
  const tick=b.size===24?6:195;
  const {x,y,t,b:bottom}=axes(box,maxScoreMs,tick*4,tick);
  const active=[...b.keys()];
  cursor(ctx,c,x(v.deadline),t,bottom);
  for(const [j,table] of [a,b].entries()){
    const times=active.map(i=>table.get(i).stableMs).filter(x=>x!==null).sort((a,b)=>a-b);
    ctx.strokeStyle=c(j?"b":"a");ctx.lineWidth=2.6;ctx.setLineDash(j?[6,3]:[]);
    ctx.beginPath();ctx.moveTo(x(0),y(0));
    let count=0;
    for(const time of times){ctx.lineTo(x(time),y(count));ctx.lineTo(x(time),y(++count));}
    ctx.lineTo(x(maxScoreMs),y(count));ctx.stroke();ctx.setLineDash([]);
    const valid=times.filter(time=>time<=v.deadline).length;
    ctx.beginPath();ctx.arc(x(v.deadline),y(valid),j?3.3:5,0,2*Math.PI);
    ctx.fillStyle=ctx.strokeStyle;ctx.fill();
  }
}
const bounds=(w,h)=>({l:40,t:8,cw:(w-48)/rolls.length,ch:(h-33)/heights.length});
export function mapPosition(e){
  const rect=e.currentTarget.getBoundingClientRect();
  const {l,t,cw,ch}=bounds(rect.width,rect.height);
  const dx=Math.floor((e.clientX-rect.left-l)/cw),dy=Math.floor((e.clientY-rect.top-t)/ch);
  if(rolls[dx]===undefined||heights[dy]===undefined)return null;
  return {baseCm:heights[dy],rollDeg:rolls[dx]};
}
export function drawMap(a,b,v){
  const box=frame(el("map"));
  if(!box)return;
  const {ctx,c,w,h}=box;
  const {l,t:top,cw,ch}=bounds(w,h),colors=inks(),gap=cw<7?.5:1.85;
  const x=n=>l+n*cw,y=n=>top+n*ch;
  const xs=w<520?[-32,-16,0,16,32]:[-32,-24,-16,-8,0,8,16,24,32];
  ctx.fillStyle=c("muted");ctx.textAlign="center";
  for(const n of xs){
    ctx.textAlign=n===32?"right":n===-32?"left":"center";
    const center=x(rolls.indexOf(n)+.5);
    ctx.fillText((n>0?"+":"")+n+"°",center,h-10);
  }
  ctx.textAlign="right";
  for(let i=0;i<heights.length;i++)ctx.fillText(heights[i],l-8,y(i+.5));
  ctx.fillText("cm",l-8,h-10);
  for(let i=0;i<poses.length;i++){
    const left=x(i%rolls.length),right=y(Math.floor(i/rolls.length));
    const row=b.get(i),status=row?verdict(a.get(i),row):null;
    ctx.fillStyle=status?colors[status]:c("field");
    ctx.fillRect(left,right,cw-gap,ch-2);
    if(status&&["left","right","neither"].includes(status)){
      ctx.fillStyle=dark()?"#10232a":"#fff";
      const cx=left+(cw-gap)/2,cy=right+ch/2-1;
      if(cw>10){
        ctx.textAlign="center";
        ctx.fillText(status==="neither"?"×":status==="left"?"A":"C",cx,cy);
      }else ctx.fillRect(cx-1,cy-1,2,2);
    }
  }
  const left=x(rolls.indexOf(v.rollDeg)),right=y(heights.indexOf(v.baseCm));
  ctx.strokeStyle=c("page");ctx.lineWidth=4;ctx.strokeRect(left-1,right-1,cw-gap+2,ch);
  ctx.strokeStyle=c("ink");ctx.lineWidth=2;ctx.strokeRect(left-1,right-1,cw-gap+2,ch);
}
export function describeKey(){
  const target=el("key"),colors=inks();
  target.replaceChildren();
  for(const [id,text] of Object.entries(labels)){
    const span=part("span");
    const swatch=part("i");
    swatch.style.background=colors[id];span.append(swatch,part("span",text));
    target.append(span);
  }
}
