import {summary,sitesOf} from "./protocol.js";
import {value} from "./state.js";
export const tr=s=>window.MossI18n?.t(s)??s;
export const pretty=n=>n.toLocaleString("en-US");
export const percent=n=>(100*n).toFixed(1)+"%";
export const dot=(...items)=>items.join(" · ");
export const mm=x=>Math.round(1000*x);
export const locationText=p=>"#"+p.index+"    "+mm(p.x)+", "+mm(p.y)+" mm";
export const light=()=>document.documentElement.dataset.theme==="light";
export function palette(){
  const source=getComputedStyle(document.documentElement),get=name=>source.getPropertyValue("--"+name).trim();
  return {ink:get("ink"),muted:get("muted"),a:get("a"),b:get("b"),line:get("line"),bad:get("bad"),aux:get("aux"),
    panel:get("panel"),surface:get("surface"),page:get("page"),side:[get("a"),get("b")],light:light()};
}
export function prepare(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(2,window.devicePixelRatio||1);
  if(!w||!h)return null;
  if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){
    canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);
  }
  const c=canvas.getContext("2d");
  c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h);
  return {c,w,h};
}
export const text=(c,s,x,y,color,size=12,align="left",weight=550,max=400)=>{
  c.fillStyle=color;c.font=weight+" "+size+"px system-ui, sans-serif";c.textAlign=align;c.textBaseline="middle";
  c.fillText(s,x,y,max);
};
export function path(c,points,color,width=1,fill="",dash=[]){
  if(!points.length)return;
  c.beginPath();
  for(const [i,[x,y]] of points.entries())if(i)c.lineTo(x,y);else c.moveTo(x,y);
  if(fill){c.fillStyle=fill;c.fill();}
  if(color){c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();c.setLineDash([]);}
}
function disk(c,x,y,r,fill,stroke="",width=1){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);
  c.fillStyle=fill;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
const bound=(a,x,b)=>Math.max(a,Math.min(b,x));
const mix=(s,t,u)=>"rgb("+s.map((x,j)=>Math.round(x+(t[j]-x)*u)).join(",")+")";
const steps=[[89,39,73],[131,81,124],[84,91,148],[49,127,155],[62,180,162],[155,243,197]];
export function heat(rate){
  const q=bound(0,rate,1)*5,i=Math.min(4,Math.floor(q));
  return mix(steps[i],steps[i+1],q-i);
}
export function heatInk(rate){
  const [r,g,b]=heat(rate).match(/\d+/g).map(n=>n/255)
    .map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
  return .2126*r+.7152*g+.0722*b>.179?"#000000":"#ffffff";
}
export function history(target,v,runs,p){
  if(!target||!runs)return;
  const {c,w,h}=target;
  const data=runs.map(run=>run.trace.map(value[v.metric]));
  const max=Math.max(.1,...data.flat()),min=Math.min(0,...data.flat());
  const hi=max+.05*(max-min),lo=min-.03*(max-min);
  const x0=w<350?40:50,x1=w-15,y0=9,y1=h-21;
  const X=t=>x0+t*(x1-x0)/.6,Y=f=>y1-(y1-y0)*(f-lo)/(hi-lo);
  const format=n=>Math.abs(n)>9999?(n/1000).toFixed(1)+"k":Math.abs(n)>100?Math.round(n).toString():n.toFixed(1);
  for(const y of [min,(min+max)/2,max]){
    path(c,[[x0,Y(y)],[x1,Y(y)]],p.line);
    text(c,format(y),x0-6,Y(y),p.muted,11,"right",600,x0-7);
  }
  for(let ms=0;ms<=600;ms+=w<410?150:100){
    const x=X(ms/1000);
    text(c,String(ms),x,y1+12,p.muted,11,"center");
  }
  const cursor=X(v.ms/1000);
  path(c,[[cursor,y0],[cursor,y1]],p.ink,1);
  const latest=[];
  runs.forEach(({trace,summary},i)=>{
    const points=trace.map((f,j)=>[X(f.time),Y(data[i][j])]);
    if(summary.firstS>=0){
      const x=X(summary.firstS);
      path(c,[[x,y0],[x,y1]],p.side[i],1,"",[2,4]);
    }
    path(c,points,p.side[i],2.15,"",i?[6,3]:[]);
    latest.push(points[Math.round(v.ms*(trace.length-1)/600)]);
  });
  latest.forEach(([x,y],i)=>disk(c,x,y,i?3.6:5.5,p.side[i],p.panel,1));
}
export const timeAt=(w,x)=>{
  const first=w<350?40:50;
  return bound(0,(x-first)/(w-15-first),1)*600;
};
function pose(p,scale,u,v){
  const angle=p.yaw*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
  return (x,y)=>[u+scale*((x-p.x)*co+(y-p.y)*si),v+scale*((x-p.x)*si-(y-p.y)*co)];
}
function surface(target,g,xy,p){
  const {c,w,h}=target;
  const shade=z=>p.light?mix([195,212,222],[230,244,239],bound(0,(z+.38)/.38,1)):
    mix([19,35,52],[43,73,83],bound(0,(z+.38)/.38,1));
  if(g.slope){
    const a=xy(-.12,0),b=xy(.12,0);
    const gradient=c.createLinearGradient(...a,...b);
    gradient.addColorStop(0,p.light?"#d4d2ef":"#323951");
    gradient.addColorStop(1,p.light?"#a1e4db":"#307a73");
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
  }else{
    c.fillStyle=shade(-.50);c.fillRect(0,0,w,h);
    for(const [a,b,u,v,z] of g.boxes.slice().sort((r,t)=>r[4]-t[4])){
      path(c,[xy(a,u),xy(a,v),xy(b,v),xy(b,u),xy(a,u)],p.muted,1.15,shade(z));
    }
  }
}
const corners=[[-.09,-.035],[.09,-.035],[.09,.035],[-.09,.035],[-.09,-.035]];
export function scanPlot(target,details,i,p){
  if(!target)return;
  const {c,w,h}=target,{scans,g}=details;
  const {points}=scans[i],other=scans[1-i].values;
  const loc=details.positions[i];
  const scale=Math.min((w-34)/.24,(h-22)/.12);
  const xy=pose(loc,scale,w/2,h/2);
  const r=bound(1.3,scale*scans[i].pitch/3300,6.4);
  surface(target,g,xy,p);
  const sole=corners.map(([x,y])=>[w/2+x*scale,h/2-y*scale]);
  path(c,sole,p.side[i],2,p.side[i]+"16",[7,4]);
  const tip=sole[1][0],size=scale*.009;
  path(c,[[tip-size,h/2-size],[tip,h/2],[tip-size,h/2+size]],p.side[i],2);
  for(const [j,[x,y,z]] of points.entries()){
    const [u,v]=xy(x,y);
    const color=z<-.18?(p.light?"#52617e":"#a0afd0"):z<-.03?p.aux:(p.light?"#11645c":"#96f9dd");
    if(Math.abs(z-other[j])>1e-9){
      const h=r+1.1;
      c.fillStyle=color;c.fillRect(u-h,v-h,2*h,2*h);
      c.lineWidth=1.3;c.strokeStyle=p.bad;c.strokeRect(u-h-.8,v-h-.8,2*h+1.6,2*h+1.6);
    }else disk(c,u,v,r,color,p.surface,1);
  }
  if(w>280){
    text(c,"−120",5,h/2,p.ink,10,"left",600,Math.max(13,(w-.24*scale)/2-10));
    text(c,"+120",w-5,h/2,p.ink,10,"right",600,Math.max(13,(w-.24*scale)/2-10));
  }
}
export function triangle(points){
  let area=0,vertices=[];
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)for(let k=j+1;k<points.length;k++){
    const [a,b,c]=[points[i],points[j],points[k]];
    const s=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*.5;
    if(s>area){area=s;vertices=[a,b,c];}
  }
  return {area,vertices};
}
function contactMarks(c,xy,points,p,color,r){
  const {vertices}=triangle(points);
  if(vertices.length)path(c,[...vertices,vertices[0]].map(pt=>xy(...pt)),color,2,color+"3f");
  for(const pt of points)disk(c,...xy(...pt),r,p.bad,p.surface,1.4);
}
export function footprint(frame){
  const [w,x,y,z]=frame.quat.slice(8);
  return corners.map(([a,b])=>[frame.center[0]+a*(1-2*(y*y+z*z))+b*2*(x*y-w*z),
    frame.center[1]+a*2*(x*y+w*z)+b*(1-2*(x*x+z*z))]);
}
export function contactPlot(target,details,i,trace,index,p){
  if(!target)return;
  const {c,w,h}=target;
  const f=trace[index],start=trace[0];
  const pad=Math.max(.235,2.15*Math.max(Math.abs(start.center[0]-f.center[0]),Math.abs(start.center[1]-f.center[1]))+.2);
  const scale=Math.min(w/pad,(h-58)/(pad*.85));
  const xy=pose({...details.positions[i],x:start.center[0],y:start.center[1]},scale,w/2,h/2);
  surface(target,details.g,xy,p);
  path(c,footprint(start).map(t=>xy(...t)),p.muted,1.5,"",[4,3]);
  path(c,footprint(f).map(t=>xy(...t)),p.side[i],2,p.side[i]+"15");
  path(c,trace.slice(0,index+1).map(r=>xy(...r.center)),p.side[i],1.5);
  disk(c,...xy(...f.center),2.7,p.ink);
  contactMarks(c,xy,f.points,p,p.side[i],w<250?3.5:5);
}
export function auditPlot(target,points,frame,p){
  if(!target)return;
  const {c,w,h}=target;
  const ratio=Math.min((w-14)/.18,(h-16)/.07);
  const xy=(x,y)=>[w/2+(x-frame.center[0])*ratio,h/2-(y-frame.center[1])*ratio];
  path(c,footprint(frame).map(t=>xy(...t)),p.muted,1.3,p.panel,[5,3]);
  contactMarks(c,xy,points,p,p.a,w<200?3.5:5);
}

const box=(w,h,g)=>{
  const {x,y}=g,n=x.length,m=y.length;
  const start=w<320?30:40,right=12,bottom=25,top=16;
  const cw=(w-start-right)/n,ch=(h-top-bottom)/m;
  return {start,cw,ch,top,n,m};
};
export function cellAt(target,g,px,py){
  const {start,cw,ch,top,n,m}=box(target.clientWidth,target.clientHeight,g);
  const ix=Math.floor((px-start)/cw),iy=m-1-Math.floor((py-top)/ch);
  return ix<0||ix>=n||iy<0||iy>=m?null:{ix,iy};
}
export function mapPlot(target,data,v,details,i,p,hover=null){
  if(!target)return;
  const {c,w,h}=target,{pair,g}=details;
  const {start,cw,ch,top,n,m}=box(w,h,g);
  const cfg=pair[i],forecast=i===1&&v.mode==="sites";
  const label=(n,k)=>n===1||k===0||k===n-1||(k%Math.ceil(n/5)===0&&k<n-2);
  for(const t of sitesOf(data,cfg.site)){
    const x=start+cw*t.ix,y=top+ch*(m-1-t.iy);
    const probability=data.predictions[details.method][t.index];
    const rate=forecast?probability:summary(data,cfg.us,cfg.k,t.index)[0]/48;
    const gap=Math.min(1.7,Math.min(cw,ch)*.09);
    c.fillStyle=heat(rate);
    c.fillRect(x+gap/2,y+gap/2,cw-gap,ch-gap);
    if(t.iy===0&&label(n,t.ix))text(c,mm(t.x),x+cw/2,h-10,p.muted,11,"center");
    if(t.ix===0&&label(m,t.iy))text(c,mm(t.y),start-6,y+ch/2,p.muted,11,"right");
    if(cw>40&&ch>21){
      text(c,forecast?percent(rate):Math.round(rate*48)+"/48",x+cw/2,y+ch/2,rate<.65?"#f8fcff":"#0d232e",12,"center",680,cw-8);
    }
    if(t.index===hover){
      c.strokeStyle=p.ink;c.lineWidth=1.5;c.strokeRect(x,y,cw,ch);
    }
  }
  for(const [j,cfg] of pair.entries()){
    const t=data.positions[cfg.site];
    if(v.mode!=="sites"&&j!==i)continue;
    const x=start+cw*t.ix,y=top+ch*(m-1-t.iy);
    const same=pair[0].site===pair[1].site&&v.mode==="sites";
    if(same&&j===0)continue;
    c.strokeStyle="#0a1826";c.lineWidth=3;c.strokeRect(x,y,cw,ch);
    c.strokeStyle="#fff";c.lineWidth=1.5;c.strokeRect(x,y,cw,ch);
    const xpos=bound(start+6,x+cw/2,w-10),ypos=ch>50?y+ch/2-18:ch<18?y-6:y+ch/2;
    const r=Math.min(10,Math.max(7.5,cw*.4));
    disk(c,xpos,ypos,r,"#091624","#ffffff",1);
    text(c,same?"AB":j?"B":"A",xpos,ypos+.4,j?"#ffc28b":"#86fadb",same?9:11,"center",750,r*1.8);
  }
  text(c,"Y",start-5,7,p.muted,10,"right");
  text(c,"X",w-3,h-10,p.muted,10,"right");
}
export function calibration(target,stats,p){
  if(!target)return;
  const {c,w,h}=target;
  const l=38,r=w-19,b=h-31,t=24;
  const X=x=>l+x*(r-l),Y=y=>b-y*(b-t);
  for(let j=0;j<=4;j++){
    const x=j/4;
    path(c,[[l,Y(x)],[r,Y(x)]],p.line);
    path(c,[[X(x),b],[X(x),t]],p.line);
    text(c,j*25+"%",l-6,Y(x),p.muted,11,"right");
    text(c,j*25+"%",X(x),b+12,p.muted,11,"center");
  }
  text(c,tr("Observed"),l,9,p.muted,11);
  text(c,tr("Predicted"),(l+r)/2,h-5,p.muted,11,"center");
  path(c,[[l,b],[r,t]],p.muted,1.3,"",[5,4]);
  const active=stats.bins.filter(row=>row[0]);
  const biggest=Math.max(1,...active.map(row=>row[0]));
  path(c,active.map(([,prob,avg])=>[X(prob),Y(avg)]),p.a,2.3);
  for(const [n,prob,avg] of active){
    path(c,[[X(prob),Y(prob)],[X(prob),Y(avg)]],p.b,1.75);
    disk(c,X(prob),Y(avg),3.65+Math.sqrt(n/biggest)*7,p.a,p.surface,1.5);
  }
}
export function shiftPlot(target,g,loc,patch,i,p){
  if(!target)return;
  const {c,w,h}=target,scale=Math.min((w-22)/.28,(h-20)/.16);
  const xy=pose(loc,scale,w/2,h/2);
  surface(target,g,xy,p);
  const rect=(x,y)=>[[x,y],[-x,y],[-x,-y],[x,-y],[x,y]].map(([a,b])=>[w/2+a*scale,h/2-b*scale]);
  path(c,rect(.12,.06),p.muted,1.2,"",[4,4]);
  path(c,rect(.09,.035),p.side[i],2,p.side[i]+"18");
  const r=bound(1.4,scale*patch.pitch/3400,5);
  for(const [x,y,z] of patch.points){
    const color=z<-.18?(p.light?"#52617e":"#a0afd0"):z<-.03?p.aux:(p.light?"#11645c":"#96f9dd");
    disk(c,...xy(x,y),r,color,p.surface,1);
  }
  const a=xy(...patch.points[0]),b=xy(...patch.points.at(-1));
  path(c,[a,[a[0],b[1]],b,[b[0],a[1]],a],p.side[i],1.2);
}
