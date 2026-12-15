import {samples,stepMs} from "../protocol.js";
import {el,dark,t} from "../elements.js";
import {margins} from "./conditions.js";

// The cursor follows the paired 3D scrubber. Clicks select solver samples only.
export function plot(seek){
  const canvas=el("gaps");
  const controls=document.querySelectorAll("[data-window]");
  let span=40,chart,settings,data;
  for(const b of controls)b.onclick=()=>{
    span=+b.dataset.window;
    for(const j of controls)j.setAttribute("aria-pressed",b===j);
    paint();
  };
  const point=e=>{
    if(!chart)return;
    const {first,last,x0,x1}=chart;
    const u=Math.max(0,Math.min(1,(e.offsetX-x0)/(x1-x0)));
    return Math.round(first+u*(last-first));
  };
  canvas.onclick=e=>{if(chart)seek(point(e)*stepMs);};
  canvas.onpointermove=e=>{
    if(!chart)return;
    const i=point(e),[a,b]=data.pair.map(side=>side.trace.gap[i].toFixed(6));
    canvas.title=i*stepMs+" ms · "+a+" / "+b+" mm";
  };
  function paint(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||!data||!settings)return;
    const dpr=Math.min(devicePixelRatio||1,3);
    const {pair}=data;
    const threshold=margins[settings.mode],index=settings.ms/stepMs;
    const length=span/stepMs,first=Math.min(samples-1-length,Math.max(0,index-length/2));
    const last=first+length;
    const values=pair.flatMap(p=>Array.from(p.trace.gap.subarray(first,last+1)));
    const lo=Math.min(...values),hi=Math.max(...values);
    const delta=Math.max(.0005,(hi-lo)*.1);
    const pole=threshold>=lo-4*delta&&threshold<=hi+4*delta;
    const low=(pole?Math.min(lo,threshold):lo)-delta,high=(pole?Math.max(hi,threshold):hi)+delta;
    const places=Math.min(6,Math.max(0,Math.ceil(-Math.log10(high-low))+2));
    const x0=places>3?67:56,x1=w-12,top=17,bottom=h-26;
    chart={first,last,x0,x1};
    const x=i=>x0+(x1-x0)*(i-first)/length;
    const y=g=>bottom-(bottom-top)*(g-low)/(high-low);
    const style=getComputedStyle(document.documentElement);
    const color=name=>style.getPropertyValue("--"+name).trim();
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const c=canvas.getContext("2d");
    c.scale(dpr,dpr);c.font="11.5px system-ui";c.textBaseline="middle";
    function line(a,b,u,v,stroke,width=1){
      c.beginPath();c.moveTo(a,b);c.lineTo(u,v);c.strokeStyle=stroke;c.lineWidth=width;c.stroke();
    }
    c.textAlign="right";
    c.fillStyle=color("muted");c.fillText("mm",x0-9,6);
    for(let j=0;j<=4;j++){
      const g=low+j*(high-low)/4;
      line(x0,y(g),x1,y(g),color("line"));
      c.fillText(g.toFixed(places),x0-8,y(g));
    }
    c.fillText("ms",x0-8,h-9);
    const n=w<345?2:4;
    for(let j=0;j<=n;j++){
      const i=first+Math.round(j*length/n);
      c.textAlign=j===0?"left":j===n?"right":"center";
      c.fillText(String(i*stepMs),x(i),h-9);
    }
    if(pole){
      const v=y(threshold);
      c.fillStyle=dark()?"#ffb57911":"#a5461210";c.fillRect(x0,v,x1-x0,bottom-v);
      c.setLineDash([5,4]);line(x0,v,x1,v,color("bad"),1.6);c.setLineDash([]);
    }else{
      c.textAlign="right";c.fillStyle=color("bad");
      c.fillText((threshold<lo?"↓ ":"↑ ")+threshold+" mm",x1,6);
    }
    line(x(index),top,x(index),bottom,color("muted"));
    for(const [j,{trace}] of pair.entries()){
      const ink=color(j===0?"a":"b");
      c.beginPath();
      for(let i=first;i<=last;i++){
        const v=y(trace.gap[i]);
        if(i===first)c.moveTo(x(i),v);else c.lineTo(x(i),v);
      }
      c.strokeStyle=ink;c.lineWidth=j?2:3.6;c.stroke();
      for(let i=first;i<=last;i++){
        if(i!==index&&length>30)continue;
        const r=i===index?(j?3.6:6.4):(j?1.9:3.1);
        c.beginPath();c.arc(x(i),y(trace.gap[i]),r,0,Math.PI*2);
        c.fillStyle=ink;c.fill();
        if(i===index){c.lineWidth=1.3;c.strokeStyle=color("panel");c.stroke();}
      }
    }
    const gaps=pair.map(p=>p.trace.gap[index].toFixed(6)+" mm");
    canvas.setAttribute("aria-label",t("Gap to the floor")+" · "+settings.ms+" ms · "+gaps.join(" / "));
  }
  const observer=new ResizeObserver(paint);observer.observe(canvas);
  return (d,s)=>{data=d;settings=s;paint();};
}
