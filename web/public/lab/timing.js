// The two simulations each have 2,001 samples. The cursor uses A's absolute
// frame number. Aligning an event translates the B indices without resampling.
export const stepSeconds=.002;
export const last=2000;
export const events=["elapsed","contact","peak","retry"];
export const signals={
  load:{label:"Normal load",unit:"N",factor:1,digits:1},
  depth:{label:"Tip depth",unit:"mm",factor:1000,digits:2,limit:24},
  lateral:{label:"Lateral error",unit:"mm",factor:1000,digits:3,limit:2},
};
export const spans=[0,200,40];
export const speeds=[1,.5,.25,.1];
export const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
export function eventFrame(run,event){
  if(event==="elapsed")return 0;
  if(event==="retry"){
    const at=run.trace.findIndex(s=>s.attempt>0);
    return at<0?null:at;
  }
  const seconds=run.summary[event==="contact"?"contactTime":"peakTime"];
  return Number.isFinite(seconds)?Math.round(seconds/stepSeconds):null;
}
export function align(runs,event){
  if(!events.includes(event))return null;
  const anchors=runs.map(run=>eventFrame(run,event));
  if(anchors.some(v=>v===null))return null;
  const delta=anchors[1]-anchors[0];
  return {event,anchors,delta,start:Math.max(0,-delta),end:Math.min(last,last-delta)};
}
export function windowFor(clock,spanMs,center){
  const {start,end}=clock;
  if(!spans.includes(spanMs)||spanMs===0)return {lo:start,hi:end};
  const radius=Math.round(spanMs/(1000*stepSeconds));
  const midpoint=clamp(Math.round(center),start,end);
  return {lo:Math.max(start,midpoint-radius),hi:Math.min(end,midpoint+radius)};
}
export function settingsFrom(query){
  const one=(options,value)=>options.includes(value)?value:options[0];
  const integer=(field,fallback)=>{
    const value=query.get(field);
    return /^\d+$/.test(value)&&Number(value)<=last?Number(value):fallback;
  };
  const frame=integer("frame",last);
  return {event:one(events,query.get("sync")),signal:one(Object.keys(signals),query.get("signal")),
    spanMs:one(spans,Number(query.get("span"))),speed:one(speeds,Number(query.get("speed"))),
    frame,center:integer("center",frame)};
}
export function relative(index,clock){
  const ms=2*(index-clock.anchors[0]);
  return (ms>0?"+":"")+ms+" ms";
}
// Stable axis limits within the visible time window. Never crop a spike.
export function axis(runs,clock,{lo,hi},signal){
  const {factor,limit}=signals[signal];
  let low=0,high=limit??0;
  for(let i=0;i<2;i++){
    const offset=i*clock.delta;
    for(let j=lo;j<=hi;j++){
      const v=runs[i].trace[j+offset][signal]*factor;
      low=Math.min(low,v);
      high=Math.max(high,v);
    }
  }
  const raw=Math.max(.02,(high-low)/4);
  const decade=10**Math.floor(Math.log10(raw));
  const tick=decade*[1,2,2.5,5,10].find(m=>m*decade>=raw);
  const bottom=Math.floor(low/tick),top=Math.max(1,Math.ceil(high/tick));
  const ticks=Array.from({length:top-bottom+1},(_,i)=>Number(((bottom+i)*tick).toFixed(3)));
  return {min:ticks[0],max:ticks.at(-1),ticks};
}
