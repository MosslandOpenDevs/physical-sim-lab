import {path,footprint,triangle,text,tr,dot} from "../plots.js";
import {code,outcomes,terrainName} from "../protocol.js";
import {download} from "../record.js";
import {periods,metrics,measures,setting,study,spans} from "./study.js";

// Rotate the horizontal projection by the launch yaw. Keep the projected
// area unchanged and center the inset on the moving sole, even during a fall.
export function inset(target,frame,angle,tint,p){
  if(!target)return;
  const {c,w,h}=target;
  const cos=Math.cos(angle*Math.PI/180),sin=Math.sin(angle*Math.PI/180);
  const project=pt=>{
    const x=pt[0]-frame.center[0],y=pt[1]-frame.center[1];
    return [x*cos+y*sin,y*cos-x*sin];
  };
  const corners=footprint(frame).map(project),contacts=frame.points.map(project);
  const all=[...corners,...contacts];
  const scale=Math.min((w-10)/(2*Math.max(.09,...all.map(a=>Math.abs(a[0])))),
    (h-10)/(2*Math.max(.035,...all.map(a=>Math.abs(a[1])))));
  const xy=([x,y])=>[w/2+x*scale,h/2-y*scale];
  path(c,[[w*.06,h/2],[w*.94,h/2]],p.line,1,"",[3,3]);
  path(c,[[w/2,h*.08],[w/2,h*.92]],p.line,1,"",[3,3]);
  path(c,corners.map(xy),p.muted,1.35,p.surface+"70");
  const {vertices}=triangle(frame.points);
  if(vertices.length)path(c,[...vertices,vertices[0]].map(project).map(xy),tint,1.65,tint+"66");
  for(const point of contacts){
    c.beginPath();c.arc(...xy(point),Math.min(4,w*.03),0,2*Math.PI);
    c.fillStyle=p.bad;c.fill();
    c.strokeStyle=p.page;c.lineWidth=1;c.stroke();
  }
}
export function bounds(span,runs){
  if(span==="tail")return [560,600];
  if(span==="touch"&&runs){
    const first=Math.min(...runs.map(r=>r.summary.firstS).filter(s=>s>=0));
    const t=Number.isFinite(first)?Math.max(0,Math.min(560,2*Math.floor(first*500)-8)):0;
    return [t,t+40];
  }
  return [0,600];
}
const axes=w=>[w<380?41:52,w-19];
export function toTime(w,px,[start,end]){
  const [a,b]=axes(w);
  return start+Math.max(0,Math.min(1,(px-a)/(b-a)))*(end-start);
}
const fmt=n=>Math.abs(n)>=10000?(n/1000).toFixed(1)+"k":String(+n.toFixed(Math.abs(n)>=10?1:3));
export function graph(target,v,runs,p){
  if(!target||!runs)return;
  const {c,w,h}=target;
  const [start,end]=bounds(v.span,runs);
  const [left,right]=axes(w),top=10,bottom=h-23;
  const held=v.metric==="command"||v.metric==="rollCommand";
  const series=runs.map((run,i)=>{
    const [us,feedback]=periods[i?v.b:v.a];
    const points=[];
    for(let j=start*1000/us;j<=end*1000/us;j++){
      const f=run.trace[j];
      points.push([j*us/1000,measures[v.metric](f),j%(feedback/us)===0]);
    }
    return points;
  });
  const values=series.flat().map(row=>row[1]);
  const min=Math.min(...values),max=Math.max(...values);
  const range=Math.max(1e-6,max-min),pad=max===min?Math.max(.01,Math.abs(min)/10):.08*range;
  const lo=["normal","support","maximum","travel","tilt"].includes(v.metric)?Math.max(0,min-pad):min-pad;
  const hi=max+pad;
  const X=t=>left+(t-start)*(right-left)/(end-start);
  const Y=value=>bottom-(value-lo)*(bottom-top)/(hi-lo);
  const n=end-start===40?(w<530?4:8):(w<390?4:6);
  for(let j=0;j<=n;j++){
    const t=start+(end-start)*j/n;
    path(c,[[X(t),top],[X(t),bottom]],p.line,.65);
    text(c,String(+t.toFixed(1)),X(t),bottom+13,p.muted,11,"center",540,43);
  }
  for(let j=0;j<=3;j++){
    const y=hi-(hi-lo)*j/3;
    path(c,[[left,Y(y)],[right,Y(y)]],p.line,.65);
    text(c,fmt(y),left-6,Y(y),p.muted,11,"right",540,left-8);
  }
  if(v.metric==="maximum"&&lo<40&&hi>40)path(c,[[left,Y(40)],[right,Y(40)]],p.bad,1.3,"",[4,3]);
  if(v.rule==="time"&&v.value>=start&&v.value<=end){
    path(c,[[X(v.value),top],[X(v.value),bottom]],p.aux,2,"",[3,3]);
  }
  // Draw the command as a zero-order hold. For measurements each vertex is an
  // actual solver sample. The cursor can only select states present in both.
  for(const [i,rows] of series.entries()){
    const xy=[];
    for(let j=0;j<rows.length;j++){
      const [t,value]=rows[j];
      if(held&&j)xy.push([X(t),Y(rows[j-1][1])]);
      xy.push([X(t),Y(value)]);
    }
    path(c,xy,p.side[i],i?1.85:2.55,"",i&&!held?[5,3]:[]);
    if(held&&rows.length<210)for(const [t,value,update] of rows)if(update){
      c.fillStyle=p.side[i];c.fillRect(X(t)-1.6,Y(value)-1.6,3.2,3.2);
    }
  }
  path(c,[[X(v.ms),top-2],[X(v.ms),bottom+1]],p.ink,1.2);
  for(const [i,rows] of series.entries()){
    const point=rows[(v.ms-start)*1000/periods[i?v.b:v.a][0]];
    if(!point)continue;
    c.beginPath();c.arc(X(v.ms),Y(point[1]),i?3.2:5.2,0,2*Math.PI);
    c.fillStyle=p.side[i];c.fill();c.lineWidth=1;c.strokeStyle=p.page;c.stroke();
  }
}
export function poster(v,p,images,record){
  const canvas=document.createElement("canvas");
  canvas.width=2048;canvas.height=1512;
  const c=canvas.getContext("2d");
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const pos=record.entries[0].position;
  rect(0,0,2048,1512,p.page);
  text(c,"MOSSLAND   /   "+study,48,51,p.a,24,"left",730,1080);
  text(c,tr("Does the last instant decide?"),46,116,p.ink,53,"left",700,1220);
  text(c,dot(tr(terrainName[pos.terrain]),"#"+v.site,tr("Draw")+" "+v.d,v.ms+" ms"),1998,53,p.ink,29,"right",690,753);
  text(c,dot(tr("Step / control"),tr("Time range"),tr(spans[v.span])),1998,111,p.muted,24,"right",590,727);
  for(const [i,entry] of record.entries.entries()){
    const x=46+i*990,tint=p.side[i];
    rect(x,175,965,811,p.panel);
    const f=entry.trace[v.ms*1000/entry.stepUs];
    text(c,dot(entry.side,setting(entry.mode)),x+25,224,tint,36,"left",730,510);
    const result=entry.native[20];
    text(c,dot("600 ms",tr(outcomes[code(result)])),x+940,224,result?p.bad:p.a,30,"right",700,440);
    const img=images[i],scale=Math.min(915/img.width,420/img.height);
    rect(x+25,267,915,420,p.surface);
    c.drawImage(img,x+482.5-img.width*scale/2,477-img.height*scale/2,img.width*scale,img.height*scale);
    c.save();c.translate(x+38,552);rect(0,0,262,120,p.page);
    inset({c,w:262,h:120},f,pos.yaw,tint,p);c.restore();
    const values=[["Support triangle",(f.area*1e6).toFixed(2)+" mm²"],["Normal force",f.normalN.toFixed(1)+" N"],
      ["Maximum travel",(f.slideM*1000).toFixed(2)+" mm"],["Pitch command",f.command[0].toFixed(2)+" N·m"]];
    values.forEach(([name,value],j)=>{
      text(c,tr(name),x+27+230*j,728,p.muted,23,"left",560,216);
      text(c,value,x+27+230*j,770,p.ink,30,"left",680,216);
    });
    text(c,dot("560 – 600 ms",tr("Supported"),entry.native.filter(f=>!f).length+" / 21"),x+25,843,p.muted,25,"left",620,908);
    entry.native.forEach((f,j)=>{
      const dx=x+27+j*43.6;
      rect(dx,886,37,49,f?p.line:tint);
      text(c,f?"×":"✓",dx+18.5,910,f?p.ink:p.page,26,"center",640);
      if(560+2*j===v.ms)rect(dx,940,37,5,p.ink);
    });
  }
  text(c,tr(metrics[v.metric]),48,1040,p.ink,29,"left",660,1100);
  text(c,dot(tr("Time"),"ms",record.engine),1995,1040,p.muted,24,"right",550,850);
  c.save();c.translate(48,1083);c.scale(2,2);
  graph({c,w:976,h:165},v,record.entries,p);c.restore();
  text(c,"mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?site="+v.site+"&d="+v.d+"&a="+v.a+"&b="+v.b,
    48,1463,p.muted,23,"left",550,1500);
  text(c,record.entries.every(e=>e.matched)?tr("42 checks matched"):tr("Replay differs"),1995,1463,p.a,25,"right",660,426);
  canvas.toBlob(blob=>{if(blob)download("g1-clocks-"+v.site+"-"+v.d+".png",blob,"image/png");});
}
