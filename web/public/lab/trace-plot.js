import {axis,relative,signals,stepSeconds} from "./timing.js";

export const edges={left:44,right:32};
export function indexAt(x,width,window){
  return Math.round(window.lo+(window.hi-window.lo)*(x-edges.left)/(width-edges.left-edges.right));
}
const font=size=>size+"px ui-monospace, 'SFMono-Regular', Menlo, monospace";
export function tracePlot(ctx,width,height,runs,time,colors,scale=1){
  const {clock,window:visible,signal,frame}=time;
  const {lo,hi}=visible;
  const {factor,limit}=signals[signal];
  const {min,max,ticks}=axis(runs,clock,visible,signal);
  const left=edges.left*scale,right=width-edges.right*scale,top=12*scale,bottom=height-26*scale;
  const x=i=>left+(right-left)*(i-lo)/(hi-lo||1);
  const y=v=>bottom-(bottom-top)*(v-min)/(max-min);
  ctx.save();
  ctx.font=font(Math.round(12*scale));
  ctx.textAlign="right";ctx.textBaseline="middle";
  ctx.fillStyle=colors.muted;
  for(const v of ticks){
    ctx.fillText(String(v),left-9*scale,y(v),left-10*scale);
    ctx.fillStyle=colors.line;
    ctx.fillRect(left,y(v),right-left,scale*.8);
    ctx.fillStyle=colors.muted;
  }
  const count=width/scale<520?2:4;
  const elapsed=clock.event==="elapsed";
  ctx.textAlign="center";
  for(let i=0;i<=count;i++){
    const k=Math.round(lo+i*(hi-lo)/count);
    const label=elapsed?Number((k*stepSeconds).toFixed(3))+" s":relative(k,clock);
    const half=ctx.measureText(label).width/2;
    ctx.fillText(label,Math.max(half,Math.min(width-half,x(k))),height-8*scale);
  }
  ctx.strokeStyle=colors.muted;
  ctx.lineWidth=scale;
  ctx.setLineDash([3*scale,4*scale]);
  ctx.beginPath();
  if(limit!==undefined){ctx.moveTo(left,y(limit));ctx.lineTo(right,y(limit));}
  if(!elapsed&&clock.anchors[0]>=lo&&clock.anchors[0]<=hi){
    const ref=x(clock.anchors[0]);
    ctx.moveTo(ref,top);ctx.lineTo(ref,bottom);
  }
  ctx.stroke();
  ctx.lineJoin="round";
  for(let side=0;side<2;side++){
    ctx.strokeStyle=side?colors.b:colors.a;
    ctx.lineWidth=(side?2:2.4)*scale;
    ctx.setLineDash(side?[7*scale,4*scale]:[]);
    ctx.beginPath();
    for(let i=lo;i<=hi;i++){
      const sample=runs[side].trace[i+side*clock.delta];
      ctx.lineTo(x(i),y(sample[signal]*factor));
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle=colors.ink;
  ctx.fillRect(x(frame)-.6*scale,top-6*scale,1.2*scale,bottom-top+12*scale);
  for(let i=0;i<2;i++){
    const sample=runs[i].trace[frame+i*clock.delta];
    ctx.save();
    ctx.translate(x(frame),y(sample[signal]*factor));
    ctx.fillStyle=i?colors.b:colors.a;
    ctx.strokeStyle=colors.field;
    ctx.lineWidth=1.5*scale;
    ctx.beginPath();
    if(i){
      ctx.rotate(Math.PI/4);
      ctx.rect(-3.8*scale,-3.8*scale,7.6*scale,7.6*scale);
    }else ctx.arc(0,0,6*scale,0,2*Math.PI);
    ctx.fill();ctx.stroke();ctx.restore();
  }
  ctx.restore();
}
export function colorsForPlot(){
  const css=getComputedStyle(document.documentElement);
  const keys=["ink","muted","a","b","line","panel","page","field"];
  return Object.fromEntries(keys.map(k=>[k,css.getPropertyValue("--"+k).trim()]));
}
