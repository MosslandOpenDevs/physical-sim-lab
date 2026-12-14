import {stepSeconds,last} from "./timing.js";
import {summarizeTrace} from "./stress/metrics.js";

export const schema="mossland.fr3-comparison.v2";
export const units={
  time:"s",contactTime:"s",peakTime:"s",stableFrom:"s",timeMs:"ms",offset:"mm",bias:"mm",
  depth:"m",lateral:"m",side:"m",load:"N",loadN:"N",peak:"N",q:"rad",impulseNs:"N s",
  centroidMm:"mm",correction:"mm",tiltDeg:"degrees",friction:"1",point:"m, world coordinates",
};
export const criteria={
  durationSeconds:last*stepSeconds,firstContactAboveN:.05,triggerAboveN:5,
  depthAtLeastM:.024,lateralAtMostM:.002,holdFromSeconds:3.8,holdThroughSeconds:4,
  loadDefinition:"sum of positive plug contact normals",
  pointDefinition:"strongest positive plug contact in world coordinates",
  timeBasis:"step end for loads, post-step state for poses, index zero for initialization",
};
export function filesFor(settings){
  const {controller,friction,bias}=settings;
  const trial=friction!=null?"stress/sweep-"+Math.round(100*friction)+".csv":
    bias!=null?(bias?"feedback/bias.csv":"feedback/test.csv"):
    controller==="Continuous"?"feedback/continuous.csv":"study.json";
  const seed=Number(controller.match(/^Flow (\d+)$/)?.[1]??1731);
  const stem="seeds/flow-"+seed;
  return {
    trial:seed===1731?trial:stem+".csv",
    weights:controller==="Affine"||controller.startsWith("Flow")?
      seed===1731?"feedback/weights.json":stem+".json":null,
  };
}
export function makeBundle({report,panels,files,study,time,view,display,replayUrl,verified}){
  const {clock,window,frame,signal,speed,spanMs,center}=time;
  const runs=panels.map(({letter,selection,run,state})=>{
    const {trial,weights}=filesFor(selection);
    return {case:letter,settings:{...selection},state,trial:files.get(trial),weights:weights?files.get(weights):null,
      summary:run.summary,feedback:run.feedback,stability:summarizeTrace(run.trace),trace:run.trace};
  });
  return {schema,study,engine:report.engine,modelSha256:report.modelSha256,modelVerified:verified,
    stepSeconds,view,replayUrl,display,units,criteria,
    timeline:{event:clock.event,anchors:clock.anchors,frames:[frame,frame+clock.delta],
      windows:[window,{lo:window.lo+clock.delta,hi:window.hi+clock.delta}],signal,spanMs,center:spanMs?center:frame,speed},
    runs};
}
export function tracesCsv({runs,timeline,modelSha256}){
  // Use unrounded SI values from the JSON. Blank cells indicate missing events
  // or measurements. The entire trial is included independent of the viewport.
  const rows=["case,controller,offsetMm,timeMs,biasMm,tiltDeg,friction,frame,timeS,alignment,relativeMs,inView,cursor,"+
    "depthM,lateralM,sideM,loadN,attempt,seatedNow,finalState,contactXM,contactYM,contactZM,"+
    "q1Rad,q2Rad,q3Rad,q4Rad,q5Rad,q6Rad,q7Rad,modelSha256,weightsSha256"];
  for(const [i,run] of runs.entries()){
    const {controller,offset,timeMs,bias,tiltDeg,friction}=run.settings;
    const {lo,hi}=timeline.windows[i];
    for(const [frame,sample] of run.trace.entries()){
      const {time,depth,lateral,side,load,attempt,point,q}=sample;
      if(q.length!==7)throw new Error("Missing joint positions");
      rows.push([run.case,controller,offset,timeMs,bias,tiltDeg,friction,frame,time,timeline.event,
        (frame-timeline.anchors[i])*2,frame>=lo&&frame<=hi,timeline.frames[i]===frame,depth,lateral,side,load,attempt,
        depth>=criteria.depthAtLeastM&&lateral<=criteria.lateralAtMostM,run.state,
        ...(point??[null,null,null]),...q,modelSha256,run.weights?.sha256].join(","));
    }
  }
  return rows.join("\r\n")+"\r\n";
}

// Local comparisons inspect the file's fields only. No URL in a saved file is
// opened and no code, model, or controller is accepted from an import.
export function compareSaved(saved,current){
  if(saved?.schema!==schema||!Array.isArray(saved.runs)||saved.runs.length!==2)return "format";
  if(saved.modelSha256!==current.modelSha256||saved.engine!==current.engine||
    saved.stepSeconds!==stepSeconds||saved.study!==current.study)return "source";
  const close=(a,b)=>a===b||Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9;
  const same=(a,b)=>{
    if(close(a,b))return true;
    if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
    const keys=Object.keys(b);
    return keys.length===Object.keys(a).length&&keys.every(k=>Object.hasOwn(a,k)&&same(a[k],b[k]));
  };
  const vector=(a,b)=>b===null?a===null:Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>close(x,b[i]));
  for(const [i,ref] of current.runs.entries()){
    const item=saved.runs[i];
    if(!item||!Array.isArray(item.trace)||item.trace.length!==last+1)return "format";
    if(!same(item.settings,ref.settings)||item.case!==ref.case)return "conditions";
    if(!same(item.trial,ref.trial)||!same(item.weights,ref.weights))return "source";
    if(!same(item.summary,ref.summary)||item.state!==ref.state||
      !same(item.stability,ref.stability)||!same(item.feedback,ref.feedback))return "summary";
    for(const [frame,record] of item.trace.entries()){
      const sample=ref.trace[frame];
      if(!record||!vector(record.q,sample.q)||!vector(record.point,sample.point)||
        !["time","depth","lateral","side","load","attempt"].every(k=>close(record[k],sample[k])))return "sample";
    }
  }
  if(!same(saved.units,units)||!same(saved.criteria,criteria))return "source";
  return "match";
}
