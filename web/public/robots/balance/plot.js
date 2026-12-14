import {limits,msText,tick,intervalMs} from "./selection.js";
import {pulse} from "./protocol.js";

const t=text=>window.MossI18n.t(text);
const PI=Math.PI;
export function palette(){
  const style=getComputedStyle(document.documentElement);
  return Object.fromEntries(["ink","panel","line","muted","a","b","bad","field","push","page"].map(
    name=>[name,style.getPropertyValue("--"+name).trim()]));
}
const hpad=width=>width<460?35:46;
const endpad=width=>width<460?14:26;

function globalRange(curves){
  let lo=0,hi=0;
  for(const {values} of curves)for(const value of values){
    if(!Number.isFinite(value))continue;
    lo=Math.min(lo,value);
    hi=Math.max(hi,value);
  }
  const max=Math.max(.1,hi-lo);
  const magnitude=10**Math.floor(Math.log10(max));
  const step=magnitude*(max/magnitude>5?1:.25);
  const pad=.02*max;
  return [lo<0?Math.floor((lo-pad)/step)*step:0,hi>0?Math.ceil((hi+pad)/step)*step:0];
}
export function projection(series,mode,directionDeg,i){
  const rad=directionDeg*PI/180;
  return Math.cos(rad)*series[mode+"X"][i]+Math.sin(rad)*series[mode+"Y"][i];
}
export function plotSpec(runs,view,force=null){
  const paletteNow=palette(),isForce=force!==null;
  const [from,to]=isForce?[-100,300]:limits(view);
  const rows=Object.values(runs);
  const colors=[paletteNow.a,paletteNow.b];
  const curves=[];
  let threshold=null;
  for(let i=0;i<2;i++){
    if(isForce&&force!==i)continue;
    const row=rows[i];
    const direction=row.summary.directionDeg;
    const start=tick(row,from),end=tick(row,to);
    if(isForce){
      for(const mode of ["push",view.estimate]){
        const truth=mode==="push";
        const values=Float64Array.from({length:end-start+1},(_,j)=>projection(row.series,mode,direction,start+j));
        curves.push({values,color:truth?paletteNow.ink:colors[i],dashed:truth});
      }
    }else{
      const values=row.series[view.metric].subarray(start,end+1);
      curves.push({values,color:colors[i],dashed:i===1});
    }
  }
  let [lo,hi]=globalRange(curves);
  if(!isForce&&view.metric==="pelvisZ"){
    hi=Math.max(1,hi);threshold=.5;
  }
  if(!isForce&&view.metric==="vx"){
    hi=Math.max(1.25,hi);threshold=1;
  }
  const marks=rows.map((r,i)=>({width:r.summary.durationMs,color:colors[i]}));
  if(isForce)marks.splice(1-force,1);
  return {from,to,lo,hi,threshold,marks,curves,theme:paletteNow};
}

function axisNumber(v){
  const digits=Math.abs(v)>=100?0:Math.abs(v)>=10?1:2;
  return String(Number(v.toFixed(digits)));
}
function base(ctx,w,h,spec){
  const {from,to,lo,hi,marks,threshold,curves,theme}=spec;
  const left=hpad(w),right=w-endpad(w);
  const top=11,bottom=h-23;
  const y=value=>bottom-(bottom-top)*(value-lo)/(hi-lo);
  const x=ms=>left+(right-left)*(ms-from)/(to-from);
  const line=(x0,y0,x1,y1)=>{
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();
  };
  ctx.fillStyle=theme.panel;
  ctx.fillRect(0,0,w,h);
  ctx.font=(w<460?10:11)+"px ui-monospace, monospace";
  ctx.textBaseline="middle";
  ctx.fillStyle=theme.muted;
  ctx.textAlign="right";
  const ticks=spec.labels??[lo,(lo+hi)/2,hi].map(v=>[v,axisNumber(v)]);
  for(const [value,name] of ticks){
    ctx.strokeStyle=theme.line;
    line(left,y(value),right,y(value));
    ctx.fillText(name,left-6,y(value),left-6);
  }
  ctx.textAlign="center";
  const spacing=to-from<=400?100:to-from<=2000?(w<490?800:400):(w<490?2000:1000);
  for(let i=Math.ceil(from/spacing)*spacing;i<=to;i+=spacing){
    const xi=x(i);
    ctx.strokeStyle=i===0?theme.muted:theme.line;
    line(xi,top,xi,bottom);
    ctx.fillStyle=i===0?theme.ink:theme.muted;
    ctx.fillText(spec.seconds?(i/1000)+" s":i===0?"0 ms":String(i),xi,bottom+14);
  }
  for(const [j,m] of marks.entries()){
    ctx.fillStyle=m.color;
    ctx.globalAlpha=.11;
    ctx.fillRect(x(0),top,x(m.width)-x(0),bottom-top);
    ctx.globalAlpha=1;
    ctx.fillRect(x(0),top-7+j*3,x(m.width)-x(0),2);
  }
  if(threshold!==null){
    ctx.strokeStyle=threshold===.5||spec.labels?theme.bad:theme.muted;
    ctx.setLineDash([3,4]);line(left,y(threshold),right,y(threshold));ctx.setLineDash([]);
  }
  ctx.save();
  ctx.beginPath();ctx.rect(left-1,top-1,right-left+2,bottom-top+2);ctx.clip();
  for(const {color,values,dashed} of curves){
    ctx.strokeStyle=color;ctx.lineWidth=dashed?2.2:2;
    ctx.setLineDash(dashed?[6,3]:[]);
    ctx.lineJoin="round";ctx.beginPath();
    for(let j=0;j<values.length;j++){
      if(!Number.isFinite(values[j]))continue;
      ctx.lineTo(x(from+intervalMs*j),y(values[j]));
    }
    ctx.stroke();
  }
  ctx.restore();
  for(const event of spec.events??[]){
    if(event.ms<from||event.ms>to)continue;
    const xi=x(event.ms);
    ctx.strokeStyle=event.color;
    ctx.setLineDash([3,5]);line(xi,top,xi,bottom);ctx.setLineDash([]);
    ctx.fillStyle=event.color;ctx.fillRect(xi-3,top-4,6,6);
  }
  return {x,y,top,bottom,left,right};
}
export function exportChart(ctx,spec,ms,x,y,width,height){
  ctx.save();ctx.translate(x,y);ctx.scale(2,2);
  const area=base(ctx,width/2,height/2,spec);
  pointer(ctx,spec,area,ms);
  ctx.restore();
}
function pointer(ctx,spec,coords,ms){
  if(ms<spec.from||ms>spec.to)return;
  const {x,y,top,bottom}=coords;
  const xi=x(ms);
  ctx.lineWidth=1;ctx.strokeStyle=spec.theme.ink;
  ctx.beginPath();ctx.moveTo(xi,top-3);ctx.lineTo(xi,bottom+4);ctx.stroke();
  for(const {values,color} of spec.curves){
    const value=values[(ms-spec.from)/intervalMs];
    if(!Number.isFinite(value))continue;
    ctx.fillStyle=color;ctx.strokeStyle=spec.theme.panel;
    ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(xi,y(value),4.5,0,2*PI);ctx.fill();ctx.stroke();
  }
}
export function createChart(canvas,go){
  let spec,last,coords;
  const ctx=canvas.getContext("2d");
  const layer=document.createElement("canvas");
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!spec||w===0||h===0)return;
    const dpr=Math.min(2,devicePixelRatio);
    canvas.width=layer.width=Math.round(w*dpr);
    canvas.height=layer.height=Math.round(h*dpr);
    const bg=layer.getContext("2d");
    bg.scale(dpr,dpr);
    coords=base(bg,w,h,spec);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    show(last);
  }
  function show(ms){
    last=ms;
    if(!spec||!coords||!canvas.clientWidth)return;
    ctx.drawImage(layer,0,0,canvas.clientWidth,canvas.clientHeight);
    if(ms!==undefined)pointer(ctx,spec,coords,ms);
  }
  function select(e){
    if(!spec||!coords)return;
    const frac=(e.clientX-canvas.getBoundingClientRect().left-coords.left)/(coords.right-coords.left);
    go(Math.round((spec.from+Math.max(0,Math.min(1,frac))*(spec.to-spec.from))/intervalMs)*intervalMs);
  }
  canvas.addEventListener("pointerdown",e=>{
    if(e.button||!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    select(e);
  });
  canvas.addEventListener("pointermove",e=>{
    if(canvas.hasPointerCapture(e.pointerId))select(e);
  });
  new ResizeObserver(resize).observe(canvas);
  return {show,set(next){spec=next;resize();},clear(){
    coords=spec=null;ctx.clearRect(0,0,canvas.width,canvas.height);
  }};
}

export async function figure(panels,runs,view,metric,url){
  const canvas=document.createElement("canvas");
  canvas.width=1840;canvas.height=1430;
  const ctx=canvas.getContext("2d"),c=palette();
  const text=(s,x,y,size,weight,color,maxWidth)=>{
    ctx.fillStyle=color;ctx.font=weight+" "+size+"px system-ui, sans-serif";
    ctx.fillText(s,x,y,maxWidth);
  };
  ctx.fillStyle=c.page;ctx.fillRect(0,0,1840,1430);
  text("MOSSLAND  /  G1   +   MUJOCO 4.1.0",48,60,24,700,c.a,850);
  text(t("G1 balance map")+"   ·   "+view.angle+"°    "+view.j+" N·s",48,124,46,700,c.ink,1350);
  ctx.textAlign="right";
  text(t("Time from push onset")+"   "+msText(view.ms),1792,117,30,600,c.ink,530);
  ctx.textAlign="left";
  for(let i=0;i<2;i++){
    const x=48+i*884;
    const run=runs[i],row=run.summary;
    const hue=i?c.b:c.a;
    const applied=pulse(row);
    const label=(i?"B":"A")+"   ·   "+t("Gait phase")+" "+row.phaseMs+" ms   ·   "+
      Math.round(Math.hypot(applied.x,applied.y))+" N × "+row.durationMs+" ms";
    text(label,x,192,30,650,hue,843);
    panels[i].capture(ctx,x,215,860,694);
    const outcome=row.fallTime===null?t("No fall"):t("Fall")+"  "+row.fallTime.toFixed(3)+" s";
    const frame=tick(run,view.ms);
    text("t = "+(frame*.002).toFixed(3)+" s   ·   z = "+run.series.pelvisZ[frame].toFixed(3)+" m",x,956,28,550,c.ink,520);
    ctx.textAlign="right";text(outcome,x+860,956,28,650,row.fallTime===null?hue:c.bad,322);
    ctx.textAlign="left";
  }
  text(metric,48,1029,30,650,c.ink,1200);
  const spec=plotSpec(runs,view);
  exportChart(ctx,spec,view.ms,48,1053,1744,280);
  text(t("Simulation only")+"   ·   2 ms   ·   G1 / 1.00 m/s",48,1392,22,500,c.muted,960);
  ctx.textAlign="right";text(new URL(url).pathname,1792,1392,22,500,c.muted,700);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Empty image")),"image/png"));
}
