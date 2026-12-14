import {palette} from "../../ui/colors.js";
import {corners,projection,section} from "./geometry.js";
import {dwellSteps,endStep,stepSeconds} from "./physics.js";
import {timed} from "./profile.js";

function sized(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return null;
  const ratio=Math.min(devicePixelRatio,2);
  if(canvas.width!==Math.round(w*ratio))canvas.width=Math.round(w*ratio);
  if(canvas.height!==Math.round(h*ratio))canvas.height=Math.round(h*ratio);
  const ctx=canvas.getContext("2d");
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.setLineDash([]);
  ctx.globalAlpha=1;
  ctx.lineWidth=1;
  ctx.textAlign="left";
  ctx.font="12px ui-monospace, monospace";
  return {ctx,w,h};
}

export function gapSpan(runs,frame){
  return Math.max(.05,...runs.map(run=>Math.abs(run.trace[frame].margin??0)*2.8));
}
export function aperture(canvas,sample,clearance,mode,sharedSpan){
  const size=sized(canvas);
  if(!size)return;
  const {ctx,w,h}=size;
  const small=mode==="inset",half=clearance+5;
  const shape=corners(sample.center,sample.basis);
  const {hull,axis,extreme}=projection(shape);
  const close=mode==="gap"&&extreme;
  const gap=sample.margin;
  const center=[0,0];
  // In detail mode center the lens halfway between the extreme point and the
  // nearest wall. Scale X and Y equally and label the changing field of view.
  if(close){
    center[1-axis]=extreme[1-axis];
    center[axis]=(extreme[axis]+Math.sign(extreme[axis])*half)/2;
  }
  const span=close?sharedSpan:small?19:22;
  const factor=Math.min(w,h)/span;
  const x=v=>w/2+factor*(v-center[0]),y=v=>h/2+factor*(v-center[1]);
  ctx.fillStyle="#0b1a29";
  ctx.fillRect(0,0,w,h);
  const square=half=>{
    ctx.beginPath();
    ctx.rect(x(-half),y(-half),2*factor*half,2*factor*half);
  };
  ctx.fillStyle="#223d50";
  ctx.fillRect(0,0,w,h);
  square(half);
  ctx.fillStyle="#091522";
  ctx.fill();
  ctx.strokeStyle="#a3c6dc";
  ctx.lineWidth=small?1.3:2;
  ctx.stroke();
  if(!small){
    const tick=close?10**Math.floor(Math.log10(span/3)):1;
    ctx.lineWidth=1;
    ctx.strokeStyle="#86a5bd29";
    ctx.beginPath();
    for(let i=Math.floor((center[0]-w/(2*factor))/tick);i<=(center[0]+w/(2*factor))/tick;i++){
      ctx.moveTo(x(i*tick),0);ctx.lineTo(x(i*tick),h);
    }
    for(let i=Math.floor((center[1]-h/(2*factor))/tick);i<=(center[1]+h/(2*factor))/tick;i++){
      ctx.moveTo(0,y(i*tick));ctx.lineTo(w,y(i*tick));
    }
    ctx.stroke();
  }
  const polygon=points=>{
    ctx.beginPath();
    for(const p of points)ctx.lineTo(x(p[0]),y(p[1]));
    ctx.closePath();
  };
  polygon(hull);
  ctx.fillStyle=extreme?"#d79c4f88":"#d79c4f35";
  ctx.fill();
  ctx.strokeStyle="#ffce87";
  ctx.lineWidth=small?1.3:2;
  if(!extreme)ctx.setLineDash([4,4]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Red hatching is geometric overlap with the four walls.
  if(gap!==null&&gap<0){
    ctx.save();
    polygon(hull);ctx.clip();
    square(half);ctx.rect(0,0,w,h);ctx.clip("evenodd");
    ctx.fillStyle="#ff685c9c";ctx.fillRect(0,0,w,h);
    ctx.beginPath();
    for(let i=-h;i<w;i+=7){ctx.moveTo(i,0);ctx.lineTo(i+h,h);}
    ctx.strokeStyle="#ffb39f";ctx.lineWidth=1;ctx.stroke();
    ctx.restore();
  }
  if(!small&&!close){
    const rim=section(shape);
    if(rim.length){
      polygon(rim);
      ctx.setLineDash([3,3]);ctx.lineWidth=1;
      ctx.strokeStyle="#fff1d1";ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle="#dbe8f4";
    ctx.fillText("+X",w-28,h/2-7);
    ctx.fillText("+Y",w/2+6,h-10);
  }
  ctx.fillStyle="#cbe5f6";
  ctx.fillRect(x(0)-6,y(0)-.5,12,1);
  ctx.fillRect(x(0)-.5,y(0)-6,1,12);
  if(extreme){
    const wall=extreme.slice();
    wall[axis]=Math.sign(extreme[axis])*half;
    const color=gap>=0?"#70f4cc":"#ff8676";
    ctx.beginPath();
    ctx.moveTo(x(wall[0]),y(wall[1]));
    ctx.lineTo(x(extreme[0]),y(extreme[1]));
    ctx.strokeStyle=color;
    ctx.lineWidth=small?1:2;ctx.stroke();
    ctx.beginPath();ctx.arc(x(extreme[0]),y(extreme[1]),small?2.5:4,0,2*Math.PI);
    ctx.fillStyle=color;ctx.fill();
    if(close){
      const [wx,wy]=[x(wall[0]),y(wall[1])];
      ctx.fillStyle="#e3f5ff";
      if(axis)ctx.fillRect(wx-8,wy-1,16,2);
      else ctx.fillRect(wx-1,wy-8,2,16);
    }
  }
  if(!small){
    const distance=close?10**Math.floor(Math.log10(span/3)):2;
    ctx.fillStyle="#dbe8f4";
    ctx.fillRect(12,h-13,distance*factor,2);
    const label=distance<1?(1000*distance).toFixed(0)+" µm":distance+" mm";
    ctx.fillText(label,12,h-19);
  }
}

export const channels=["|F|","Fx","Fy","Fz","Tx","Ty","Tz"];
if(timed)for(const symbol of ["Δq","ω"])for(let j=1;j<=7;j++)channels.push(symbol+j);
export const unit=i=>i<4?"N":i<7?"N·mm":i<14?"mrad":"rad/s";
export const precision=i=>i<7?2:4;
export function reading(sample,channel){
  return channel===0?sample.forceN:channel<7?sample.wrench[channel-1]:sample.joints[channel-7];
}
export function spanFor(runs,zoom){
  const times=runs.map(r=>r.summary.triggerTime).filter(v=>v!==null);
  if(!times.length||!zoom)return [0,endStep];
  const step=Math.round(Math.min(...times)/stepSeconds);
  return [Math.max(0,step-20),Math.min(endStep,step+dwellSteps+20)];
}
export function graph(canvas,runs,channel,span,frame){
  const size=sized(canvas);
  if(!size)return;
  const {w,h,ctx}=size;
  const [lo,hi]=span;
  const x=i=>47+(w-78)*(i-lo)/(hi-lo);
  let low=0,high=0;
  for(const run of runs)for(let i=lo;i<=hi;i++){
    const value=reading(run.trace[i],channel);
    low=Math.min(value,low);high=Math.max(value,high);
  }
  const range=high-low;
  const minimum=channel<7 ? .1 : .0001;
  const step=Math.max(minimum,10**Math.floor(Math.log10(Math.max(range,minimum)))/2);
  high=Math.max(step,Math.ceil(high/step)*step);
  low=Math.floor(low/step)*step;
  const y=value=>h-24-(h-43)*(value-low)/(high-low);
  const trigger=runs.find(run=>run.summary.triggerTime!==null)?.summary.triggerTime;
  if(trigger!==undefined){
    const start=Math.round(trigger/stepSeconds);
    const finish=Math.min(hi,start+dwellSteps);
    ctx.fillStyle=palette.a;
    ctx.globalAlpha=.12;ctx.fillRect(x(start),5,x(finish)-x(start),h-29);ctx.globalAlpha=1;
    for(let i=start;i<=finish;i+=5)ctx.fillRect(x(i)-.5,5,1,4);
  }
  ctx.font="12px ui-monospace, monospace";
  ctx.textAlign="right";
  ctx.fillStyle=palette.muted;
  for(const level of new Set([low,high,low===0?high/2:0])){
    if(level===0&&low<0&&Math.min(Math.abs(y(0)-y(low)),Math.abs(y(0)-y(high)))<12)continue;
    ctx.fillText(Number(level.toFixed(precision(channel))),40,y(level)+4,40);
    ctx.fillRect(x(lo),y(level),w-78,.5);
  }
  ctx.textAlign="center";
  for(let i=0;i<=4;i++){
    const at=lo+i*(hi-lo)/4;
    ctx.fillText((at*stepSeconds).toFixed(hi-lo<=200?3:0)+" s",x(at),h-4);
  }
  for(let side=0;side<2;side++){
    const run=runs[side];
    const color=side?palette.b:palette.a;
    ctx.strokeStyle=color;
    ctx.lineWidth=2;
    ctx.setLineDash(side?[6,3]:[]);
    ctx.beginPath();
    for(let i=lo;i<=hi;i++)ctx.lineTo(x(i),y(reading(run.trace[i],channel)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if(frame>=lo&&frame<=hi){
    ctx.fillStyle=palette.ink;
    ctx.fillRect(x(frame)-.5,3,1,h-25);
    runs.forEach((run,side)=>{
      ctx.beginPath();
      ctx.arc(x(frame),y(reading(run.trace[frame],channel)),side?3:4.5,0,2*Math.PI);
      ctx.fillStyle=side?palette.b:palette.a;
      ctx.fill();
    });
  }
}
