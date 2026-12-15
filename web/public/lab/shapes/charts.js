import {clipBox,hull,limitingFace} from "./geometry.js";

const NS="http://www.w3.org/2000/svg";
const path=pts=>pts.map(([x,y],i)=>(i?"L":"M")+x+","+y).join("")+"Z";
export function shapeIcon(container,shape){
  const svg=document.createElementNS(NS,"svg");
  svg.setAttribute("aria-hidden","true");svg.setAttribute("viewBox","-14 -14 28 28");
  const outline=document.createElementNS(NS,"path");
  outline.setAttribute("d",path(shape.polygon));svg.append(outline);
  container.replaceChildren(svg);
}
export function inset(svg,shape){
  svg.innerHTML=`<g fill="none" stroke="currentColor" stroke-width=".14" opacity=".45">
    <path d="M-12 0H12M0-12V12" stroke-dasharray=".7 .6"/>
    <circle r="11.8" stroke-dasharray=".16 .5"/></g>
    <path fill="none" stroke="var(--ink)" stroke-width=".28"/>
    <path stroke="currentColor" stroke-width=".22" fill="currentColor" fill-opacity=".27"/>
    <path stroke="var(--fail)" stroke-width=".38"/>
    <circle r=".59" stroke="var(--canvas)" stroke-width=".18"/>`;
  const [,boundary,area,distance,spot]=svg.children;
  boundary.setAttribute("d",path(shape.polygon));
  return sample=>{
    const points=clipBox(sample.center,sample.basis);
    const {point,normal,gap}=limitingFace(points,shape);
    area.setAttribute("d",points.length?path(hull(points)):"");
    if(point){
      distance.setAttribute("d","M"+point[0]+","+point[1]+"l"+normal[0]*gap+","+normal[1]*gap);
      const p=sample.point||point;
      spot.setAttribute("cx",p[0]);spot.setAttribute("cy",p[1]);
      spot.setAttribute("fill",gap<0||sample.active?"#ff7866":"currentColor");
      spot.style.display="";
    }else{
      distance.setAttribute("d","");spot.style.display="none";
    }
  };
}

const style=(key)=>getComputedStyle(document.documentElement).getPropertyValue("--"+key).trim();
function surface(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,window.devicePixelRatio||1);
  if(!w||!h)return null;
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  const ctx=canvas.getContext("2d");
  ctx.scale(ratio,ratio);ctx.font="11px "+style("mono");
  return {ctx,w,h};
}

function graph(canvas,data,options){
  const context=surface(canvas);
  if(!context||!data.length)return;
  const {ctx,w,h}=context;
  const {bands,styleLines,steps,unit,offset,sensor=false}=options;
  const left=sensor?59:62,right=sensor?28:10,top=9,bottom=h-22;
  const width=w-left-right;
  const values=data.flat().filter(Number.isFinite);
  const peak=Math.max(...values,1),low=Math.min(...values,0);
  const gap=peak-low;
  const step=gap>100?25:gap>50?10:gap>10?5:gap>2?1:.25;
  const ymax=step*Math.ceil(peak/step),ymin=step*Math.floor(low/step);
  const Y=v=>bottom-(v-ymin)/(ymax-ymin)*(bottom-top);
  const X=t=>left+t/(data[0].length-1)*width;
  for(const [start,end,color] of bands){
    ctx.fillStyle=color;ctx.fillRect(X(start),top,X(end)-X(start),bottom-top);
  }
  ctx.textBaseline="middle";ctx.textAlign="right";
  for(const value of [...new Set([ymax,0,ymin])]){
    const y=Y(value);
    ctx.fillStyle=style("muted");
    if(!value||Math.abs(y-Y(0))>14)ctx.fillText(value+(value===ymax?" "+unit:""),left-8,y,left-12);
    ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);
    ctx.strokeStyle=style("line");ctx.lineWidth=value===0?1.4:1;ctx.stroke();
  }
  const tickCount=w<510?4:8;
  for(let j=0;j<=tickCount;j++){
    const p=j/tickCount,x=left+p*width;
    ctx.fillStyle=style("muted");
    const stamp=offset+steps*p;
    ctx.textAlign="center";
    ctx.fillText(sensor?stamp.toFixed(3):stamp+"s",x,bottom+14);
    ctx.strokeStyle=style("line");ctx.lineWidth=.8;
    ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();
  }
  for(let index=data.length-1;index>=0;index--){
    const {color,dash}=styleLines[index];
    ctx.strokeStyle=style(color);ctx.lineWidth=1.75;ctx.setLineDash(dash);
    ctx.beginPath();
    let continuing=false;
    for(const [i,v] of data[index].entries()){
      if(!Number.isFinite(v)){continuing=false;continue;}
      if(!continuing)ctx.moveTo(X(i),Y(v));
      else ctx.lineTo(X(i),Y(v));
      continuing=true;
    }
    ctx.stroke();ctx.setLineDash([]);
    if(sensor){
      for(const [i,v] of data[index].entries()){
        if(!Number.isFinite(v))continue;
        ctx.beginPath();ctx.arc(X(i),Y(v),2.4,0,Math.PI*2);
        ctx.fillStyle=style(color);ctx.fill();
      }
    }
  }
}

export function traces(canvas,runs,metric,freeze){
  if(!runs)return;
  const data=runs.map(run=>run.trace.map(p=>p[metric]));
  const bands=[[940,1060,"#629aea38"],[1900,2000,"#32af9145"]];
  if(freeze)bands.push([1035,1060,"#ed974a70"]);
  graph(canvas,data,{bands,steps:4,offset:0,unit:["load","wrist"].includes(metric)?"N":"mm",
    styleLines:[{color:"a",dash:[5,3]},{color:"b",dash:[]}]});
}
export function sensor(canvas,packet,channel,freeze){
  if(!packet)return;
  const x=Array.from({length:25},(_,i)=>packet[i*20+channel]);
  const series=freeze?[x.map((v,i)=>i<19?null:x[19]),x]:[x];
  const seen={color:"b",dash:[4,3]},raw={color:"muted",dash:[]};
  graph(canvas,series,{sensor:true,steps:.24,offset:1.88,unit:channel<3?"N":"N·mm",
    bands:freeze?[[19,24,"#ee954128"]]:[],styleLines:freeze?[seen,raw]:[raw]});
}
