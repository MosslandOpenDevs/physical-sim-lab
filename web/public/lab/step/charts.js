import {bounds,channels,clock,fix,signed} from "./selection.js";
import {pairCode} from "./analysis.js";
import {corners,projection,section} from "../probe/geometry.js";

export const tr=value=>window.MossI18n?.t(value)??value;
export const light=()=>document.documentElement.dataset.theme==="light";
export function palette(){
  const styles=getComputedStyle(document.documentElement);
  const read=k=>styles.getPropertyValue("--"+k).trim();
  const colors=Object.fromEntries(["a","b","panel","page","ink","line","muted","field","blue","danger"].map(k=>[k,read(k)]));
  return {...colors,side:[colors.a,colors.b],cells:[light()?"#99acb9":"#475f72",colors.a,colors.b,colors.blue]};
}
export function surface(canvas,ratio=Math.min(2,devicePixelRatio||1)){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  const c=canvas.getContext("2d");
  c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
  c.font="500 12px -apple-system,BlinkMacSystemFont,system-ui,sans-serif";
  c.lineCap="round";c.lineJoin="round";c.textBaseline="middle";
  return {c,w,h};
}
function label(c,text,x,y,color,align="center"){
  c.fillStyle=color;c.textAlign=align;c.fillText(text,x,y);
}
function dot(c,x,y,color,r=3,edge=null){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  c.fillStyle=color;c.fill();
  if(edge){c.lineWidth=1.6;c.strokeStyle=edge;c.stroke();}
}
function line(c,points,color,width=1,dash=[],close=false,fill=null){
  c.beginPath();
  let moving=true;
  for(const v of points)if(!v)moving=true;
  else{
    if(moving)c.moveTo(...v);
    else c.lineTo(...v);
    moving=false;
  }
  if(close)c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  c.lineWidth=width;c.strokeStyle=color;c.setLineDash(dash);c.stroke();c.setLineDash([]);
}
const marks=["","A","B","+"];
const mapDimensions=w=>({l:29,t:6,k:(w-37)/16});
export function tileAt(event,v){
  const box=event.currentTarget.getBoundingClientRect(),{l,t,k}=mapDimensions(box.width);
  const x=Math.floor((event.clientX-box.left-l)/k),y=15-Math.floor((event.clientY-box.top-t)/k);
  return x>=0&&y>=0&&x<16&&y<16?v.index-v.index%256+16*y+x:null;
}
export function map(canvas,v,[a,b],p,hover){
  const size=surface(canvas);
  if(!size)return;
  const {c,w}=size,{l,t,k}=mapDimensions(w),start=v.index-v.index%256;
  const box=i=>[l+(i%16)*k,t+(15-Math.floor(i%256/16))*k];
  c.font="650 "+Math.max(8,Math.min(12,k*.58))+"px system-ui,sans-serif";
  for(let i=start;i<start+256;i++){
    const n=pairCode(a.codes[i],b.codes[i]),[x,y]=box(i);
    c.fillStyle=p.cells[n];
    c.beginPath();c.roundRect(x+.8,y+.8,k-1.6,k-1.6,Math.max(1,k/6));c.fill();
    if(n)label(c,marks[n],x+k/2,y+k/2+.25,p.page);
    else dot(c,x+k/2,y+k/2,p.page,1);
  }
  c.font="500 11px system-ui,sans-serif";
  for(const [i,s] of [[0,"−3.6"],[7.5,"0"],[15,"+3.6"]]){
    label(c,s,l+(i+.5)*k,w-16,p.muted);
    label(c,s,l-4,t+(15.5-i)*k,p.muted,"right");
  }
  label(c,"X",l+11*k,w-16,p.ink);
  label(c,"Y",15,t+4*k,p.ink);
  for(const index of [hover,v.index])if(index!=null){
    const [x,y]=box(index);
    c.beginPath();c.roundRect(x-.5,y-.5,k+1,k+1,3);
    c.lineWidth=index===v.index?5:2;c.strokeStyle=p.page;c.stroke();
    c.lineWidth=index===v.index?2.6:1.5;c.strokeStyle=p.ink;c.stroke();
    if(index===v.index){
      line(c,[[x+k/2,t-4],[x+k/2,t-2]],p.ink,3);
      line(c,[[w-6,y+k/2],[w-3,y+k/2]],p.ink,3);
    }
  }
}
function grid(c,x0,y0,z,step,r,p){
  for(let i=-r;i<=r;i+=step){
    const color=i===0?p.muted:p.line;
    line(c,[[x0+i*z,y0+r*z],[x0+i*z,y0-r*z]],color);
    line(c,[[x0-r*z,y0+i*z],[x0+r*z,y0+i*z]],color);
  }
}
export function top(canvas,s,clearance,color,p){
  const size=surface(canvas);
  if(!size)return;
  const {c,w,h}=size,x=w/2,y=h/2+6,z=Math.min(w,h-18)/19;
  const xy=([a,b])=>[x+a*z,y-b*z];
  const points=corners(s.center,s.basis),{hull,extreme,axis}=projection(points);
  const d=(clearance+5)*z;
  c.save();c.globalAlpha=.47;grid(c,x,y,z,1,9,p);c.restore();
  c.strokeStyle=p.ink;c.lineWidth=1;c.strokeRect(x-d,y-d,2*d,2*d);
  c.strokeStyle=p.muted;c.lineWidth=z*.7;c.strokeRect(x-d-z*.5,y-d-z*.5,2*d+z,2*d+z);
  line(c,hull.map(xy),color,1.7,extreme?[]:[4,3],true,color+"30");
  const rim=section(points);
  if(rim.length>2)line(c,rim.map(xy),color,1.2,[4,3],true);
  if(extreme){
    const wall=extreme.slice();wall[axis]=Math.sign(wall[axis])*(5+clearance);
    const ink=s.margin<0?p.danger:p.ink;
    line(c,[xy(extreme),xy(wall)],ink,3);
    dot(c,...xy(extreme),ink,3,p.page);
  }
  dot(c,...xy(s.tip),color,3,p.panel);
  label(c,"+X",w-12,y,p.ink);
  label(c,"+Y",x,Math.max(18,y-z*8.6),p.ink);
  if(!extreme)label(c,tr("Above rim"),x,h-12,p.ink);
}
function verticals(c,[bottom,top],w,h,low,high,p,places=1){
  const y=v=>bottom-(bottom-top)*(v-low)/(high-low);
  for(let i=0;i<=2;i++){
    const v=low+i*(high-low)/2;
    line(c,[[45,y(v)],[w-20,y(v)]],p.line);
    label(c,Number(v.toFixed(places)).toString(),38,y(v),p.muted,"right");
  }
  return y;
}
export function cursorAt(event,lo,hi){
  const box=event.currentTarget.getBoundingClientRect();
  const at=(event.clientX-box.left-45)/(box.width-65);
  return Math.max(lo,Math.min(hi,Math.round(lo+(hi-lo)*at)));
}
function domain(values,ref=0){
  const nums=values.filter(Number.isFinite);
  const low=Math.min(ref,...nums),high=Math.max(ref,...nums),range=high-low||1;
  return [low-.06*range,high+.06*range];
}
function cursor(c,p,x,y0,y1){
  line(c,[[x,y0],[x,y1]],p.ink,1.2);
}
export function history(canvas,v,runs,p){
  const size=surface(canvas);
  if(size)historyPlot(size,v,runs,p);
}
export function historyPlot({c,w,h},v,runs,p){
  const [lo,hi]=bounds(v);
  const ref=v.metric==="depth"?24:0;
  const values=runs.map(r=>r.trace.slice(lo,hi+1).map(s=>s[v.metric]));
  const x=i=>45+(w-65)*(i-lo)/(hi-lo);
  const top=10,bottom=h-26;
  const [min,max]=domain(values.flat(),ref);
  const y=verticals(c,[bottom,top],w,h,min,max,p,v.metric==="margin"?2:1);
  for(const [a,b,tint] of [[940,1060,p.blue],[1900,2000,p.a]]){
    if(b>=lo&&a<=hi){
      c.fillStyle=tint+"23";c.fillRect(x(Math.max(lo,a)),top,x(Math.min(hi,b))-x(Math.max(lo,a)),bottom-top);
    }
  }
  if(v.metric!=="forceN")line(c,[[x(lo),y(ref)],[x(hi),y(ref)]],p.muted,1,[2,5]);
  const steps=v.zoom?4:w>485?8:4;
  for(let i=0;i<=steps;i++){
    const j=Math.round(lo+(hi-lo)*i/steps);
    label(c,(j*.002).toFixed(v.zoom?3:1)+(i===steps?" s":""),x(j),h-10,p.muted);
  }
  values.forEach((row,i)=>{
    line(c,row.map((f,j)=>Number.isFinite(f)?[x(j+lo),y(f)]:null),p.side[i],2,i?[7,4]:[]);
  });
  cursor(c,p,x(v.frame),top,bottom);
  values.forEach((row,i)=>{
    const value=row[v.frame-lo];
    if(Number.isFinite(value))dot(c,x(v.frame),y(value),p.side[i],4,p.panel);
  });
}
export const sampleAt=v=>Math.min(24,Math.max(0,Math.round((v.frame-940)/5)));
export function channelAt(run,i,j){
  return run.values?run.values[i*6+j]:null;
}
export function packets(canvas,v,runs,p){
  const size=surface(canvas);
  if(!size)return;
  const {c,w,h}=size;
  const times=Array.from({length:25},(_,i)=>i),at=sampleAt(v);
  const x=i=>45+(w-65)*i/24;
  const top=30,bottom=h-27;
  const measures=runs.map(r=>r.window.map(s=>s[v.channel]));
  const [lo,hi]=domain(measures.flat(),measures[0][0]);
  const y=verticals(c,[bottom,top],w,h,lo,hi,p);
  for(const i of [0,6,12,18,24])label(c,(1.88+.01*i).toFixed(2)+(i===24?" s":""),x(i),h-10,p.muted);
  label(c,channels[v.channel]+" · "+(v.channel<3?"N":"N·mm"),45,9,p.ink,"left");
  if([v.ra,v.rb].includes("frozen")){
    c.fillStyle=p.danger+"18";c.fillRect(x(19),top,x(24)-x(19),bottom-top);
    label(c,"50 ms",x(21.5),9,p.danger);
  }
  for(const m of measures)line(c,m.map((f,j)=>[x(j),y(f)]),p.muted,2.4,[1,4]);
  cursor(c,p,x(at),top,bottom);
  runs.forEach((r,i)=>{
    if(!r.values)return;
    const pts=times.map(j=>[x(j),y(channelAt(r,j,v.channel))]);
    line(c,pts,p.side[i],i?1.6:2.6,i?[6,4]:[]);
    pts.forEach((a,j)=>dot(c,...a,p.side[i],(i?2:3)+(at===j?2:0),at===j?p.panel:null));
  });
}
export const actionSteps=run=>run.path.length?run.path:[[0,0],[run.summary.shiftX,run.summary.shiftY]];
export const correctionAt=(run,v)=>actionSteps(run)[Math.min(v.iteration,actionSteps(run).length-1)];
function axes(c,w,h,p,points){
  const x=points.map(v=>v[0]),y=points.map(v=>v[1]);
  const loX=Math.min(0,...x),hiX=Math.max(0,...x);
  const loY=Math.min(0,...y),hiY=Math.max(0,...y);
  const left=38,right=w-26,top=23,bottom=h-27;
  // Both axes use the same pixels per mm, including a narrow phone view.
  const z=Math.min((right-left)/Math.max(.75,(hiX-loX)*1.2),
    (bottom-top)/Math.max(.75,(hiY-loY)*1.25));
  const ox=(left+right-z*(loX+hiX))/2,oy=(top+bottom+z*(loY+hiY))/2;
  const tick=[.05,.1,.2,.25,.5,1,2,5,10,20].find(k=>k*z>=45)??50;
  const project=([a,b])=>[ox+z*a,oy-z*b];
  for(let i=Math.ceil((left-ox)/z/tick);i<=(right-ox)/z/tick;i++){
    const v=Number((i*tick).toFixed(2)),[at]=project([v,0]);
    line(c,[[at,top],[at,bottom]],v===0?p.muted:p.line);
    label(c,v,at,bottom+14,p.muted);
  }
  for(let i=Math.ceil((oy-bottom)/z/tick);i<=(oy-top)/z/tick;i++){
    const v=Number((i*tick).toFixed(2)),at=project([0,v])[1];
    line(c,[[left,at],[right,at]],v===0?p.muted:p.line);
    label(c,v,left-6,at,p.muted,"right");
  }
  label(c,"+X",right+13,oy,p.ink);
  label(c,"+Y",ox,9,p.ink);
  label(c,"mm",w-4,9,p.muted,"right");
  return project;
}
export function motion(canvas,v,runs,p){
  const size=surface(canvas);
  if(!size)return;
  const {c,w,h}=size;
  const goal=v.align==="goal",f=fix(v);
  const target=goal?[-f.dxMm,-f.dyMm]:[0,0];
  const lines=runs.map(run=>goal?actionSteps(run):run.trace.slice(1150).map(s=>s.tip.slice(0,2)));
  const project=axes(c,w,h,p,[...lines.flat(),target]);
  const diamond=([a,b],d)=>[[a,b-d],[a+d,b],[a,b+d],[a-d,b]];
  const center=project(target);
  line(c,diamond(center,8),p.ink,1.7,[],true,p.panel);
  dot(c,...center,p.ink,1.5);
  lines.forEach((path,i)=>{
    const u=p.side[i],run=runs[i],pts=path.map(project);
    const n=Math.min(path.length-1,goal?v.iteration:v.frame-1150);
    line(c,pts,u+"46",1.8,i?[5,3]:[]);
    if(n<0)return;
    line(c,pts.slice(0,n+1),u,2.2,i?[6,3]:[]);
    if(goal){
      for(let j=1;j<n;j++)dot(c,...pts[j],u,2.4,p.panel);
      if(n===path.length-1){
        const cmd=project([run.summary.shiftX,run.summary.shiftY]);
        line(c,[pts[n],cmd],u,1.6,[3,3]);
        line(c,[cmd,center],u,1,[2,3]);
        dot(c,...cmd,u,4.6,p.panel);
      }
    }
    dot(c,...pts[n],u,i?3.8:5,p.panel);
  });
}
export const crossCases=row=>[row.wasmReplay.wasm,row.wasmReplay.native,row.nativeReplay.wasm,row.nativeReplay.native];
export function agreement(canvas,row,at,p){
  const size=surface(canvas);
  if(!size)return;
  const {c,w,h}=size;
  const left=w>610?190:96,right=15,step=(w-left-right)/101,dy=(h-33)/4;
  const lines=crossCases(row);
  for(const [i,r] of lines.entries()){
    const y=i*dy+10;
    const impl=i<2?"WASM":"Python",command=i%2?"Python":"WASM";
    const title=w>610?impl+"  /  "+command:(i<2?"W":"P")+"  /  "+(i%2?"P":"W");
    label(c,title,6,y+dy*.38,p.ink,"left");
    line(c,[[left,y+dy*.38],[w-right,y+dy*.38]],p.line,1);
    for(let j=0;j<=100;j++){
      const fit=r.seated[j]==="1";
      c.fillStyle=fit?p.a:p.danger;
      c.fillRect(left+step*j,fit?y+dy*.2:y,Math.max(1,step-.5),dy*(fit?.38:.77));
    }
  }
  const x=left+step*(at+.5);
  line(c,[[x,4],[x,h-28]],p.ink,2);
  for(const i of [0,25,50,75,100])label(c,clock(1900+i).slice(0,-2),left+(i+.5)*step,h-11,p.muted);
}
