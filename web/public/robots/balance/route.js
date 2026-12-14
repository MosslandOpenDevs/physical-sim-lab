import {onset,lastStep,settings} from "./protocol.js";
import {intervalMs,limits,msText,tick} from "./selection.js";
import {palette} from "./plot.js";

// Both horizontal axes use the same number of pixels per metre.
export function groundFrame(paths,width,height){
  let minX=0,minY=0,maxX=1,maxY=0;
  for(const {series:s} of paths){
    for(let i=0;i<=lastStep;i++){
      const x=s.pelvisX[i]-s.pelvisX[0],y=s.pelvisY[i]-s.pelvisY[0];
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
  }
  const scale=Math.min((width-46)/(maxX-minX),(height-50)/Math.max(1,maxY-minY));
  const cx=width/2-(minX+maxX)/2*scale;
  const cy=height/2+(minY+maxY)/2*scale;
  return {scale,cx,cy,project:(s,i)=>[cx+(s.pelvisX[i]-s.pelvisX[0])*scale,
    cy-(s.pelvisY[i]-s.pelvisY[0])*scale]};
}

function line(c,x,y,u,v){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function dot(c,x,y,r,tone,rim){
  c.lineWidth=1.7;c.fillStyle=tone;c.strokeStyle=rim;
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();
}
function base(canvas,color){
  const {width:w,height:h}=canvas.getBoundingClientRect();
  const d=Math.min(devicePixelRatio,2);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  const copy=document.createElement("canvas");
  copy.width=canvas.width;copy.height=canvas.height;
  const c=copy.getContext("2d");
  c.scale(d,d);
  c.fillStyle=color.field;c.fillRect(0,0,w,h);
  c.font="11px ui-monospace,monospace";
  return {c,w,h,draw(){
    const ctx=canvas.getContext("2d");
    ctx.resetTransform();ctx.drawImage(copy,0,0);ctx.scale(d,d);
    return ctx;
  }};
}
function stance(view,reference,theme){
  const {c,w,h,draw}=base(document.getElementById("stance"),theme);
  const a=onset(0)-1,b=onset(settings.periodMs)-1;
  const s=reference.series;
  const maximum=Math.ceil(Math.max(...s.leftN.subarray(a,b+1),...s.rightN.subarray(a,b+1))/100)*100;
  const x=phase=>39+(w-67)*phase/settings.periodMs;
  const y=load=>h-27-(h-64)*Math.max(0,load)/maximum;
  c.fillStyle=theme.muted;c.strokeStyle=theme.line;c.textAlign="right";
  for(const v of [0,maximum/2,maximum]){
    c.fillText(v+(v===maximum?" N":""),34,y(v)+4);
    line(c,x(0),y(v),x(800),y(v));
  }
  c.textAlign="center";
  for(let phase=0;phase<=800;phase+=w<450?200:100){
    c.fillText(phase+(phase===800?" ms":""),x(phase),h-9);
    line(c,x(phase),y(maximum),x(phase),y(0));
  }
  for(const name of ["rightN","leftN"]){
    c.strokeStyle=theme.ink;c.lineWidth=1.8;
    c.setLineDash(name==="rightN"?[]:[5,4]);
    c.beginPath();
    for(let i=a;i<=b;i++)c.lineTo(x((i-a)*intervalMs),y(s[name][i]));
    c.stroke();
  }
  c.setLineDash([]);
  const phases=[view.a,view.mode==="timing"?view.b:view.a];
  for(const [j,phase] of phases.entries()){
    const together=phases[0]===phases[1];
    const tone=j?theme.b:theme.a;
    c.strokeStyle=tone;c.lineWidth=1.25;
    line(c,x(phase),27,x(phase),y(0));
    c.fillStyle=tone;c.font="bold 13px system-ui,sans-serif";
    c.fillText(j?"B":"A",x(phase)+(together?(j?10:-10):0),19);
    for(const name of ["rightN","leftN"])
      dot(c,x(phase),y(s[name][a+phase/intervalMs]),together&&!j?7:4.5,tone,theme.page);
  }
  draw();
}
function route(runs,reference,theme){
  const target=document.getElementById("route");
  const {c,w,h,draw}=base(target,theme);
  const {cx,cy,scale,project}=groundFrame([...runs,reference],w,h);
  const step=scale<25?2:1;
  for(let i=-12;i<=12;i+=step){
    c.strokeStyle=i?theme.line:theme.muted;c.lineWidth=i ? .65 : 1;
    line(c,cx+i*scale,0,cx+i*scale,h);line(c,0,cy+i*scale,w,cy+i*scale);
  }
  c.strokeStyle=theme.ink;c.lineWidth=1.6;c.fillStyle=theme.ink;
  line(c,12,h-10,12+step*scale,h-10);
  line(c,12,h-14,12,h-6);line(c,12+step*scale,h-14,12+step*scale,h-6);
  c.fillText(step+" m",20+step*scale,h-7);
  c.fillText("+Y ↑",12,16);c.fillText("+X →",w-40,h-9);
  const picks=[],falls=[];
  for(const [j,row] of [reference,...runs].entries()){
    const {series:s,summary}=row;
    const color=[theme.muted,theme.a,theme.b][j];
    c.strokeStyle=color;c.lineWidth=j?2.25:1.9;
    c.setLineDash(j?[]:[5,4]);
    c.beginPath();
    for(let i=0;i<=lastStep;i++){
      const [x,y]=project(s,i);
      c.lineTo(x,y);
      if(j)picks.push([x,y,(i-onset(summary.phaseMs))*intervalMs]);
    }
    c.stroke();c.setLineDash([]);
    const [x,y]=project(s,lastStep);
    c.fillStyle=color;c.fillRect(x-4,y-4,8,8);
    if(summary.fallTime!==null)falls.push(project(s,Math.round(summary.fallTime/settings.step)));
  }
  return {
    picks,
    show(ms){
      const g=draw();
      for(const [j,r] of runs.entries()){
        const [x,y]=project(r.series,tick(r,ms));
        dot(g,x,y,j?4:6,j?theme.b:theme.a,theme.page);
      }
      for(const [u,v] of falls){
        for(const [color,width] of [[theme.page,4.5],[theme.bad,2.5]]){
          g.strokeStyle=color;g.lineWidth=width;
          line(g,u-6,v-6,u+6,v+6);line(g,u-6,v+6,u+6,v-6);
        }
      }
    },
  };
}
export function createRoute(move){
  const $=id=>document.getElementById(id);
  const canvas=$("route"),slider=$("route-scrub"),root=$("kinetics");
  let state=null,renderer=null;
  function show(ms){
    if(!renderer)return;
    slider.value=ms;
    $("route-clock").textContent=msText(ms);
    slider.setAttribute("aria-valuetext",msText(ms));
    renderer.show(ms);
  }
  function draw(){
    if(!state||!canvas.clientWidth)return;
    const {view,runs,reference}=state,theme=palette();
    stance(view,reference,theme);
    renderer=route(runs,reference,theme);
    show(view.ms);
  }
  canvas.onclick=e=>{
    if(!renderer)return;
    const {left,top}=canvas.getBoundingClientRect();
    const u=e.clientX-left,v=e.clientY-top;
    let best=Infinity,time;
    for(const [x,y,ms] of renderer.picks){
      if(ms<Number(slider.min)||ms>Number(slider.max))continue;
      const d=(x-u)**2+(y-v)**2;
      if(d<best){best=d;time=ms;}
    }
    if(time!==undefined)move(time,true);
  };
  slider.oninput=()=>move(Number(slider.value),true);
  new ResizeObserver(draw).observe(canvas);
  return {
    clear(){renderer=null;state=null;root.hidden=true;},
    set(runs,reference,view){
      state={runs,reference,view};
      const [lo,hi]=limits({...view,window:"all"});
      slider.min=lo;slider.max=hi;
      root.hidden=false;draw();
    },show,
  };
}
