import {surface,tr} from "../step/charts.js";
import {channels} from "../step/selection.js";
import {signals,stale} from "./protocol.js";

const origin=33;
const span=w=>w-(w<395?99:114);
const round=(value,decimals=2)=>value.toFixed(decimals);

export function readingAt(e){
  const r=e.currentTarget.getBoundingClientRect();
  return Math.max(0,Math.min(24,Math.round((e.clientX-r.left-origin)*24/span(r.width))));
}
export function plot({c,w,h},v,runs,p){
  const right=origin+span(w),step=span(w)/24;
  const x=i=>origin+step*i;
  const pool=runs.some(r=>r.pooling);
  const inset=13,panel=h-inset-23;
  const band=panel/(pool?8.5:6);
  const raw=runs[0].window,input=runs[v.pair?1:0].input;
  const label=(name,left,top,color,align="left",weight=560,maxWidth=135)=>{
    c.font=weight+" 12px -apple-system,system-ui,sans-serif";
    c.fillStyle=color;c.textAlign=align;c.fillText(name,left,top,maxWidth);
  };
  const fill=(left,top,width,height,color)=>{
    c.fillStyle=color;c.fillRect(left,top,width,height);
  };
  const line=(a,b,color,weight=1,dashes=[])=>{
    c.lineWidth=weight;c.strokeStyle=color;c.setLineDash(dashes);
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();c.setLineDash([]);
  };
  const dot=(a,b,color,radius)=>{
    c.fillStyle=color;c.beginPath();c.arc(a,b,radius,0,2*Math.PI);c.fill();
  };
  c.textBaseline="middle";c.lineCap="round";c.lineJoin="round";
  const {start,length}=signals[v.s];
  // Each axis is independently scaled, with the raw and received values
  // sharing the same vertical range. The value on the right has physical units.
  for(let j=0;j<25;j++){
    const lost=stale(v.s,j)&&v.restore!==j;
    fill(x(j)-step*.5,inset,step,panel,lost?p.danger+"19":j===v.restore?p.a+"2d":p.field+"72");
    if(!(j%4))line([x(j),inset],[x(j),inset+panel],p.line,1,[2,3]);
    if(lost||v.restore===j)fill(x(j)-step*.44,4,step*.88,4,lost?p.danger:p.a);
  }
  if(length&&v.restore!==start)line([x(start-.5),inset],[x(start-.5),inset+panel],p.danger,1,[3,4]);
  fill(x(v.at)-step*.38,inset,step*.76,panel,p.ink+"18");
  line([x(v.at),inset],[x(v.at),inset+panel],p.ink+"88");
  for(let k=0;k<6;k++){
    const values=raw.map(s=>Math.fround(s[k]));
    const min=Math.min(...values),max=Math.max(...values);
    const middle=inset+(k+.5)*band;
    const y=z=>middle-((z-min)/Math.max(max-min,1e-7)-.5)*.73*band;
    if(k)line([x(-.5),middle-band/2],[x(24.5),middle-band/2],p.line);
    label(channels[k],0,middle,p.ink,"left",670);
    for(let j=0;j<25;j++){
      if(j)line([x(j-1),y(values[j-1])],[x(j),y(values[j])],p.muted,1.4,[2,3]);
      const lost=stale(v.s,j)&&j!==v.restore;
      const color=lost?p.danger:p.a;
      const py=y(input[6*j+k]);
      if(v.pair&&j===v.restore){
        const before=y(runs[0].input[6*j+k]);
        line([x(j),before],[x(j),py],p.danger,1.2,[2,2]);
        dot(x(j),before,p.danger,3.3);
      }
      if(j)line([x(j-1),y(input[6*(j-1)+k])],[x(j),py],color,1.6,lost?[4,3]:[]);
      dot(x(j),py,color,v.at===j?3.8:1.55);
      if(v.at===j)dot(x(j),py,p.panel,1.4);
    }
    const val=input[6*v.at+k],unit=k<3?"N":"N·mm";
    label(round(val,Math.abs(val)>=100?1:2),w-2,middle-6,p.ink,"right",660,w-right-8);
    label(unit,w-2,middle+8,p.muted,"right",500);
  }
  if(pool){
    const y0=inset+band*6;
    label(tr("Pooling weight"),0,y0+band*.29,p.muted,"left",610,Math.min(145,w*.43));
    const max=Math.max(.000001,...runs.flatMap(r=>r.pooling??[]));
    label(tr("Shared scale")+" · 0–"+Math.ceil(max*100)+"%",w-1,y0+band*.29,p.muted,"right",500,w*.53);
    for(const [i,r] of runs.entries()){
      const y=y0+(1.42+i)*band;
      label(i?"B":"A",5,y-.36*band,p.side[i],"left",720);
      line([x(-.5),y],[x(24.5),y],p.line);
      if(!r.pooling){label("—",x(12),y-.4*band,p.muted);continue;}
      r.pooling.forEach((value,j)=>{
        const height=Math.max(1,value/max*band*.76);
        fill(x(j)-step*.33,y-height,.66*step,height,p.side[i]+(v.at===j?"ff":"bf"));
      });
      label(round(r.pooling[v.at]*100,1)+"%",w-1,y-.38*band,p.side[i],"right",670);
    }
  }
  for(const j of w<360?[0,8,16,24]:[0,6,12,18,24])
    label((1.88+.01*j).toFixed(2)+(j===24?" s":""),x(j),h-9,p.muted,"center",500);
}
export function wave(canvas,v,runs,p){
  const size=surface(canvas);
  if(size)plot(size,v,runs,p);
}
