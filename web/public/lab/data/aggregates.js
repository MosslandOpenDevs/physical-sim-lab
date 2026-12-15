// Reconstruct the seven G1 summaries from the underlying draws. No rounded
// display values, CSV score columns, network requests or physics engine here.
import {nSites,nDraws,code,modes,dtUs} from "../../robots/foothold/protocol.js";
import {periods,samples,rows,order} from "../../robots/foothold/clocks/study.js";

const columns=14;
const historyFile="windows.bin.gz";
const clockFile=i=>"physics-"+periods[i][0]+"-feedback-"+periods[i][1]+".bin";
export const descriptions={
  "support.csv":"Count the 48 drops by outcome. Sort travel and load separately and take the 46th of 48 values for each peak statistic.",
  "estimates.csv":"Compare this prediction with the same 48 draws at each step size. Compute the Brier score against the 48 individual outcomes at 2 ms.",
  "registration.csv":"Score all 2,588 placements with the same scan shift. The replay shows the largest absolute prediction error, with the first site breaking a tie.",
  "pairs.csv":"Pair the same placement and draw at 600 ms. Count each outcome and take percentiles of the absolute differences between the two runs.",
  "horizons.csv":"Use one common time or a minimum count across 21 checks. Count paired outcomes across the selected terrain. The 21 checks come from a single trajectory.",
  "placements.csv":"At this placement, compare 48 matched drops at 600 ms. Count changes within the final 40 ms and interpolate the 95th percentiles.",
  "switches.csv":"Read the final support flags and loads from the two trajectories. Count the 21 checks from 560 to 600 ms in 2 ms steps.",
};

export function dependencies(collection,table,r){
  if(collection==="foothold"){
    const prefix=["layout.json","rigs.json","flags.bin"];
    if(table==="support.csv")return [...prefix,"records/"+r.terrain+"-"+r.stepUs+".bin"];
    if(table==="estimates.csv")return [...prefix,"report.json","predictions.bin"];
    if(table==="registration.csv")return [...prefix,"registration.json","registration.bin"];
  }
  if(collection==="clocks"&&Object.hasOwn(descriptions,table)){
    const names=["source/rigs.json","source/layout.json","summary.json"];
    if(table!=="pairs.csv")names.push(historyFile);
    if(table!=="horizons.csv")names.push(clockFile(+r.a),clockFile(+r.b));
    return names;
  }
  return [];
}
export function decodeInput(file,bytes){
  // Pass the decompressed bytes of windows.bin.gz. Unknown layouts fail closed.
  if(file.endsWith(".json"))return JSON.parse(new TextDecoder().decode(bytes));
  if(file===historyFile||file==="flags.bin"){
    const length=file===historyFile?periods.length*rows*samples:dtUs.length*modes.length*rows;
    if(bytes.byteLength!==length)throw Error("Bad flags layout");
    return bytes;
  }
  if(bytes.byteLength%4||new Uint8Array(new Uint32Array([1]).buffer)[0]!==1)throw Error("Expected little-endian float32");
  const aligned=bytes.byteOffset%4?Uint8Array.from(bytes):bytes;
  return new Float32Array(aligned.buffer,aligned.byteOffset,aligned.byteLength/4);
}
function sites(data,clocks){
  const prefix=clocks?"source/":"";
  const {anglesDeg,terrains,fields}=data.get(prefix+"rigs.json");
  const {offsets}=data.get(prefix+"layout.json");
  if(fields.length!==columns||fields[3]!=="slideM"||fields[11]!=="triangleM2"||fields[12]!=="peakN")
    throw Error("Bad column layout");
  const domain={all:[0,rows]};
  const where=[];
  for(const {name,x,y,sites} of terrains){
    const start=where.length;
    if(offsets[name]!==start)throw Error("Bad offset");
    for(const yawDeg of anglesDeg)for(const b of y)for(const a of x)
      where.push({site:where.length,terrain:name,yawDeg,xMm:Math.round(1e9*a)/1e6,yMm:Math.round(1e9*b)/1e6});
    if(where.length-start!==sites)throw Error("Bad terrain grid");
    domain[name]=[start*nDraws,where.length*nDraws];
  }
  if(where.length!==nSites)throw Error("Bad site count");
  return {domain,where};
}
function previous(i){return [2,2,1,4,3,6,5][i];}
const first=(start,i)=>({site:Math.floor((start+i)/nDraws),draw:(start+i)%nDraws});
const observed=(hits)=>hits/nDraws;
const score=(p,y)=>y*(1-p)**2+(1-y)*p*p;
const quantile=(sorted,level)=>{
  const index=(sorted.length-1)*level,low=Math.floor(index),high=Math.ceil(index);
  return sorted[low]+(sorted[high]-sorted[low])*(index-low);
};

// AUC awards half credit for ties. Each site contributes 48 trials at one
// probability, regardless of how many of them ended in a hold.
export function calibration(prob,hits){
  const sorted=Array.from(prob.keys()).sort((i,j)=>prob[i]-prob[j]);
  const residual=new Float64Array(10);
  let good=0,bad=0,credit=0,mae=0,brier=0,worst=-1,site;
  for(let i=0;i<hits.length;i++){
    const p=prob[i],y=observed(hits[i]),error=Math.abs(p-y);
    if(!(p>=0&&p<=1))throw Error("Invalid probability");
    if(error>worst){worst=error;site=i;}
    residual[Math.min(9,Math.floor(p*10))]+=p-y;
    mae+=error;brier+=score(p,y);
  }
  for(let i=0;i<sorted.length;){
    let j=i,positive=0;
    while(j<sorted.length&&prob[sorted[i]]===prob[sorted[j]])positive+=hits[sorted[j++]];
    const negative=(j-i)*nDraws-positive;
    credit+=positive*(bad+negative/2);good+=positive;bad+=negative;i=j;
  }
  return {site,probability:prob[site],observed:observed(hits[site]),absoluteError:worst,
    brier:brier/hits.length,mae:mae/hits.length,ece:residual.reduce((s,t)=>s+Math.abs(t),0)/hits.length,auc:credit/(good*bad)};
}

function foot(data,{domain,where}){
  const flags=data.get("flags.bin");
  const counts=dtUs.map((_,step)=>Uint8Array.from({length:nSites},(_,site)=>{
    const start=(step*modes.length+3)*rows+site*nDraws;
    let n=0;
    for(let i=0;i<nDraws;i++)n+=flags[start+i]===0;
    return n;
  }));
  function support(r){
    const place=where[+r.site],k=modes.indexOf(r.controller),t=dtUs.indexOf(+r.stepUs);
    const [start,end]=domain[place.terrain];
    const values=data.get("records/"+place.terrain+"-"+r.stepUs+".bin");
    if(k<0||t<0||values.length!==(end-start)*modes.length*columns)throw Error("Bad native record");
    const x=(t*modes.length+k)*rows+(+r.site)*nDraws;
    const y=(t*modes.length+(k^2))*rows+(+r.site)*nDraws;
    const offset=k*(end-start)+(+r.site)*nDraws-start;
    const slide=[],peak=[],outcomes=[0,0,0,0];
    let example=null;
    for(let i=0;i<nDraws;i++){
      const j=(offset+i)*columns;
      if(flags[x+i]!==values[j+1]||code(flags[x+i])!==values[j])throw Error("Native flags differ");
      if((flags[x+i]===0)!==(flags[y+i]===0))example??=i;
      outcomes[values[j]]++;
      slide.push(values[j+3]);peak.push(values[j+12]);
    }
    const p95=list=>list.sort((a,b)=>a-b)[Math.ceil(.95*list.length)-1];
    const [holds,slides,tips,falls]=outcomes;
    return {...place,controller:modes[k],stepUs:dtUs[t],draws:nDraws,holds,slides,tips,falls,
      holdRate:observed(holds),p95SlideMm:1000*p95(slide),p95PeakN:p95(peak),example:example??0};
  }
  function estimates(r){
    const models=data.get("report.json").methods;
    const i=models.indexOf([r.controller,r.seed].filter(Boolean).join("-"));
    const p=data.get("predictions.bin")[i*nSites+(+r.site)];
    const y=observed(counts[0][r.site]),z=observed(counts[1][r.site]);
    const [controller,seed=""]=models[i].split("-");
    return {...where[r.site],controller,seed,probability:p,observed:y,absoluteError:Math.abs(p-y),
      brier:score(p,y),observed1ms:z,absoluteError1ms:Math.abs(p-z)};
  }
  function registration(r){
    const {pitches,offsetsMm,seeds}=data.get("registration.json");
    const i=Math.floor((r.row-1)/(offsetsMm.length*seeds.length)),j=Math.floor((r.row-1)/seeds.length)%offsetsMm.length;
    const [xErrorMm,yErrorMm]=offsetsMm[j];
    const p=data.get("registration.bin").subarray((r.row-1)*nSites,r.row*nSites);
    return {controller:"Pitch"+pitches[i],seed:seeds[(r.row-1)%seeds.length],xErrorMm,yErrorMm,...calibration(p,counts[0])};
  }
  return {"support.csv":support,"estimates.csv":estimates,"registration.csv":registration};
}

function clocks(data,{domain,where}){
  const meta=data.get("summary.json");
  if(JSON.stringify(meta.periods)!==JSON.stringify(periods)||JSON.stringify(meta.modeOrder)!==JSON.stringify(order))
    throw Error("Timing protocol changed");
  const final=new Map(),hist=data.get(historyFile);
  const votes=hist?new Uint8Array(rows*periods.length):null;
  if(hist)for(let i=0;i<votes.length;i++){
    let n=0;
    for(let t=0;t<samples;t++)n+=hist[i*samples+t]===0;
    votes[i]=n;
  }
  for(let k=0;k<periods.length;k++){
    const x=data.get(clockFile(k));
    if(!x)continue;
    if(x.length!==rows*columns)throw Error("Wrong timing shape");
    const labels=new Uint8Array(rows);
    for(let i=0;i<rows;i++){
      const f=x[i*columns+1];
      if(f<0||f>=128||!Number.isInteger(f)||code(f)!==x[i*columns]||
        hist&&hist[((k*rows+i)+1)*samples-1]!==f)throw Error("Bad final flag");
      labels[i]=f;
    }
    final.set(k,labels);
  }
  function pairs(r){
    const [start,end]=domain[r.terrain],n=end-start;
    const a=+r.a,b=+r.b,x=data.get(clockFile(a)),y=data.get(clockFile(b));
    const left=final.get(a),right=final.get(b);
    const forces=new Float64Array(n),area=new Float64Array(n),travel=new Float64Array(n);
    const bits=new Uint32Array(7);
    let onlyA=0,onlyB=0,both=0,neither=0,changedFlags=0,changedCode=0,triangleOnly=0,withoutTriangle=0,index=null;
    for(let i=start;i<end;i++){
      const f=left[i],g=right[i],j=i*columns;
      if((f===0)!==(g===0)){
        index??=i-start;
        if(f===0)onlyA++;else onlyB++;
        const delta=f^g;
        for(let k=0;k<7;k++)bits[k]+=(delta>>k)&1;
        triangleOnly+=delta===32;
      }else if(f===0)both++;else neither++;
      changedCode+=x[j]!==y[j];
      changedFlags+=f!==g;
      withoutTriangle+=((f&95)===0)!==((g&95)===0);
      forces[i-start]=y[j+12]-x[j+12];
      area[i-start]=Math.abs(y[j+11]-x[j+11])*1e6;
      travel[i-start]=Math.abs(y[j+3]-x[j+3])*1e3;
    }
    const [fell,roll,pitch,tilt,limit,triangle,distance]=bits;
    const medianDeltaN=quantile(forces.sort(),.5);
    for(let i=0;i<n;i++)forces[i]=Math.abs(forces[i]);
    return {terrain:r.terrain,a,b,physicsAUs:periods[a][0],feedbackAUs:periods[a][1],
      physicsBUs:periods[b][0],feedbackBUs:periods[b][1],trials:n,onlyA,onlyB,both,neither,changed:onlyA+onlyB,
      changedCode,changedFlags,fell,roll,pitch,tilt,limit,triangle,travel:distance,triangleOnly,withoutTriangle,medianDeltaN,
      p95DeltaN:quantile(forces.sort(),.95),maxDeltaN:forces.at(-1),p95AreaDeltaMm2:quantile(area.sort(),.95),
      p95TravelDeltaMm:quantile(travel.sort(),.95),...first(start,index??0)};
  }
  const byKey=new Map();
  function supported(k,rule,value){
    const key=rule+"-"+k+"-"+value;
    if(!byKey.has(key)){
      const flags=new Uint8Array(rows),j=meta.ms.indexOf(value),offset=k*rows;
      if(rule==="time"&&j!==-1){
        for(let i=0;i<rows;i++)flags[i]=hist[(offset+i)*samples+j]===0;
      }else if(rule==="votes"&&value>=1&&value<=samples){
        for(let i=0;i<rows;i++)flags[i]=votes[offset+i]>=value;
      }else throw Error("Unknown time or vote threshold");
      byKey.set(key,flags);
    }
    return byKey.get(key);
  }
  function horizons(r){
    const {terrain,rule}=r,a=+r.a,b=+r.b,value=+r.value;
    const [start,end]=domain[terrain],left=supported(a,rule,value),right=supported(b,rule,value);
    let onlyA=0,onlyB=0,both=0,neither=0,index=null;
    for(let i=start;i<end;i++){
      if(left[i]!==right[i]){
        index??=i-start;
        if(left[i])onlyA++;else onlyB++;
      }else if(left[i])both++;else neither++;
    }
    return {terrain,a,b,rule,value,trials:end-start,onlyA,onlyB,both,neither,changed:onlyA+onlyB,...first(start,index??0)};
  }
  function placements(r){
    const a=order[(r.row-1)%order.length],b=previous(a),site=Math.floor((r.row-1)/order.length);
    const x=data.get(clockFile(a)),left=final.get(a),right=final.get(b);
    const loads=new Float32Array(nDraws),distance=new Float32Array(nDraws);
    let holds=0,changed=0,majority=0,always=0,mixed=0,draw=null;
    for(let j=0;j<nDraws;j++){
      const i=site*nDraws+j,passed=votes[a*rows+i];
      holds+=left[i]===0;
      if((left[i]===0)!==(right[i]===0)){draw??=j;changed++;}
      majority+=passed>=11;always+=passed===samples;mixed+=passed>0&&passed<samples;
      loads[j]=x[i*columns+12];distance[j]=x[i*columns+3];
    }
    // NumPy's linear percentile on float32 inputs rounds the nearer weight and
    // arithmetic in float32. Interpolate from the nearer end of the interval.
    const p95=values=>{
      values.sort();
      const f=Math.fround,at=.95*(nDraws-1),i=Math.floor(at),part=at-i;
      const d=f(values[i+1]-values[i]);
      return part<.5?f(values[i]+f(d*f(part))):f(values[i+1]-f(d*f(1-part)));
    };
    return {...where[site],a,b,stepUs:periods[a][0],feedbackUs:periods[a][1],draw:draw??0,holds,
      holdRate:observed(holds),changed,majority,always,mixed,p95SlideMm:p95(distance)*1000,p95PeakN:p95(loads)};
  }
  function switches(r){
    const a=+r.a,b=+r.b,draw=+r.draw,site=+r.site,i=site*nDraws+draw,j=i*columns;
    const x=data.get(clockFile(a)),y=data.get(clockFile(b)),flagsA=final.get(a)[i],flagsB=final.get(b)[i];
    if((flagsA===0)===(flagsB===0)||periods[a][0]!==periods[b][0])throw Error("Expected a disagreement");
    return {...where[site],draw,a,b,stepUs:periods[a][0],supportedBy:flagsA===0?"A":"B",flagsA,flagsB,
      areaAMm2:x[j+11]*1e6,areaBMm2:y[j+11]*1e6,maxTravelAMm:x[j+3]*1000,maxTravelBMm:y[j+3]*1000,
      peakAN:x[j+12],peakBN:y[j+12],votesA:votes[a*rows+i],votesB:votes[b*rows+i]};
  }
  return {"pairs.csv":pairs,"horizons.csv":horizons,"placements.csv":placements,"switches.csv":switches};
}

export function readers(collection,data){
  if(collection==="foothold")return foot(data,sites(data,false));
  if(collection==="clocks")return clocks(data,sites(data,true));
  throw Error("No aggregate reader for this study");
}
export const metrics={
  "support.csv":["holds","slides","tips","falls","holdRate","p95SlideMm","p95PeakN","example"],
  "estimates.csv":["probability","observed","observed1ms","absoluteError","absoluteError1ms","brier"],
  "registration.csv":["brier","mae","ece","auc","site","probability","observed","absoluteError"],
  "pairs.csv":["both","neither","onlyA","onlyB","changed","medianDeltaN","p95DeltaN","p95TravelDeltaMm","p95AreaDeltaMm2"],
  "horizons.csv":["both","neither","onlyA","onlyB","changed","site","draw"],
  "placements.csv":["holds","holdRate","changed","majority","always","mixed","p95SlideMm","p95PeakN"],
  "switches.csv":["votesA","votesB","areaAMm2","areaBMm2","peakAN","peakBN","maxTravelAMm","maxTravelBMm"],
};
// Compare every field. Group selectors describe which data to read. Numeric
// outputs use a small tolerance for differences in summation order.
export function compare(raw,expected,columns){
  const delta=[],errors=[];
  for(const field of columns){
    const a=raw[field],b=expected[field];
    if(typeof b==="number"&&Number.isFinite(b)&&a!==""&&Number.isFinite(+a)){
      const d=Math.abs(+a-b);
      if(d>0)delta.push({field,d});
      if(d<=1e-11*Math.max(1,Math.abs(b)))continue;
    }else if(typeof b==="string"&&a===b)continue;
    errors.push({field,csv:a,value:b});
  }
  return {errors,delta};
}

// The 48 draws are paired by index. For a trajectory switch, show a common
// time axis instead. A selected point is a member of the published group.
export function strip(collection,table,r,data){
  const site=+r.site,ms=table==="switches.csv",a=+r.a,b=+r.b;
  const list=[];
  if(collection==="foothold"){
    const bytes=data.get("flags.bin"),k=table==="support.csv"?modes.indexOf(r.controller):3;
    for(let d=0;d<nDraws;d++){
      const p=k*rows+site*nDraws+d;
      list.push([d,bytes[p]===0,bytes[p+modes.length*rows]===0]);
    }
  }else if(ms){
    const history=data.get(historyFile),row=site*nDraws+(+r.draw);
    data.get("summary.json").ms.forEach((t,i)=>list.push([t,...[a,b].map(k=>!history[(k*rows+row)*samples+i])]));
  }else{
    const history=data.get(historyFile);
    function pass(k,i){
      if(!history)return data.get(clockFile(k))[i*columns+1]===0;
      const start=(k*rows+i)*samples;
      if(r.rule==="votes"){
        let n=0;
        for(let j=0;j<samples;j++)n+=history[start+j]===0;
        return n>=+r.value;
      }
      return !history[start+data.get("summary.json").ms.indexOf(+(r.value??600))];
    }
    for(let d=0;d<nDraws;d++)list.push([d,pass(a,site*nDraws+d),pass(b,site*nDraws+d)]);
  }
  return {ms,site,list,selected:ms?600:+(r.example??r.draw??0)};
}
