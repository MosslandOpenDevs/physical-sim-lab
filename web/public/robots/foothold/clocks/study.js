import {nSites,nDraws,terrainName,modelFile,outcomes} from "../protocol.js";
import {metrics as baseMetrics,value as baseValue} from "../state.js";
import {traceCSV} from "../record.js";

export const study="g1-ankle-clocks-v1",rows=nSites*nDraws,samples=21;
export const periods=[[2000,2000],[1000,1000],[1000,2000],[500,500],[500,2000],[250,250],[250,2000]];
export const order=[0,2,1,4,3,6,5];
export const times=Array.from({length:samples},(_,i)=>560+2*i);
export const metrics={
  support:baseMetrics.support,command:"Ankle pitch command · N·m",rollCommand:"Ankle roll command · N·m",
  normal:baseMetrics.normal,travel:baseMetrics.travel,maximum:"Maximum travel · mm",tilt:baseMetrics.tilt,
  pitch:baseMetrics.pitch,roll:baseMetrics.roll,z:baseMetrics.z,
};
export const measures={...baseValue,command:f=>f.command[0],rollCommand:f=>f.command[1],maximum:f=>1000*f.slideM};
export const rowOf=v=>v.site*nDraws+v.d;
export const indexOf=(mode,row)=>mode*rows+row;
export const offset=(mode,row)=>indexOf(mode,row)*samples;
export const setting=mode=>periods[mode].map(n=>n/1000).join(" / ")+" ms";
export const stride=v=>Math.max(periods[v.a][0],periods[v.b][0])/1000;
export const snap=(v,t)=>Math.max(0,Math.min(600,Math.round(t/stride(v))*stride(v)));
export const speeds=[.005,.01,.025,.05,.125,.25,.5,1];
export const spans={tail:"Last 40 ms",whole:"Full drop",touch:"First impact"};
export const opening=Object.freeze({site:1879,d:13,a:6,b:5,rule:"time",value:600,terrain:"all",omitDraw:-1,
  ms:600,metric:"support",span:"tail",rate:.01,camera:null,view:"motion",auditMs:600,auditRange:"tail",runtime:"node",probeMs:34,neighbour:-1});
export const drift=Object.freeze({...opening,site:13,d:23,metric:"maximum",span:"whole",rate:.125});
export const counter=Object.freeze({...opening,site:343,d:24});
export function parsed(q){
  const v={...opening};
  for(const [k,list] of Object.entries({rule:["time","votes"],span:Object.keys(spans),metric:Object.keys(metrics),
    terrain:["all",...Object.keys(terrainName)],view:["motion","contact"]})){
    if(list.includes(q.get(k)))v[k]=q.get(k);
  }
  for(const [k,max] of [["a",6],["b",6],["site",nSites-1],["d",nDraws-1],["omitDraw",nDraws-1]]){
    const val=q.get(k);
    if(/^\d{1,4}$/.test(val)&&+val<=max)v[k]=+val;
  }
  if(v.a===v.b)v.b=v.a===opening.b?opening.a:opening.b;
  if(q.has("rate")&&speeds.includes(+q.get("rate")))v.rate=+q.get("rate");
  const level=Number(q.get("value"));
  if(v.rule==="time")v.value=times.includes(level)?level:600;
  else v.value=Number.isInteger(level)&&level>=1&&level<=samples?level:11;
  if(/^\d{1,3}(\.\d{1,2})?$/.test(q.get("ms")))v.ms=snap(v,+q.get("ms"));
  else if(v.rule==="time")v.ms=v.value;
  if(/^\d{1,3}(\.5)?$/.test(q.get("auditMs"))&&+q.get("auditMs")<=600)v.auditMs=+q.get("auditMs");
  if(q.get("auditRange")==="whole"||v.auditMs<500)v.auditRange="whole";
  if(q.get("runtime")==="browser")v.runtime="browser";
  if(/^\d{2,3}$/.test(q.get("probeMs"))){
    const n=Number(q.get("probeMs"));
    if(n>=34&&n<=598&&n%2===0)v.probeMs=n;
  }
  if(q.get("neighbour")==="1")v.neighbour=1;
  if(q.has("camera")){
    const c=q.get("camera").split(",").map(Number);
    if(c.length===3&&c.every(Number.isFinite)&&Math.abs(c[0])<=3.142&&c[1]>=.05&&c[1]<=1.57&&c[2]>=.35&&c[2]<=4)v.camera=c;
  }
  return v;
}
export function query(v){
  const q=new URLSearchParams();
  for(const k of Object.keys(opening))if(v[k]!=null&&(k!=="omitDraw"||v[k]>=0))q.set(k,v[k]);
  return q;
}
export function prepareStudy(data,info,flags){
  if(info.study!==study||info.engine!==data.spec.engine||info.sourceSha256!==data.digest("layout.json")||
    JSON.stringify(info.periods)!==JSON.stringify(periods)||info.modeOrder.join()!==order.join()||
    info.ms.join()!==times.join()||info.historyShape.join()!==[7,nSites,nDraws,samples].join()||
    flags.length!==7*rows*samples||!(flags instanceof Uint8Array))throw new Error("Invalid timing protocol");
  const votes=new Uint8Array(rows*7);
  for(let i=0;i<votes.length;i++){
    let n=0;
    for(let j=0;j<samples;j++){
      const f=flags[i*samples+j];
      if(f>=128)throw new Error("Missing observation");
      if(f===0)n++;
    }
    votes[i]=n;
  }
  return {...data,info,history:flags,votes};
}
// Support at a single common instant or under a minimum sample count.
// Keep this independent of replay so changing a rule never resimulates a trial.
export function evaluate(data,{rule,value,terrain}){
  const g=data.terrains[terrain];
  const first=g?g.start*nDraws:0,last=g?first+g.sites*nDraws:rows;
  const count=last-first,q=times.indexOf(value),vote=rule==="votes";
  if(vote?(!Number.isInteger(value)||value<1||value>samples):q<0)throw new Error("Invalid criterion");
  const pass=periods.map((_,k)=>{
    const y=new Uint8Array(count);
    let src=indexOf(k,first);
    if(vote){
      for(let i=0;i<count;i++)y[i]=Number(data.votes[src+i]>=value);
    }else{
      src=src*samples+q;
      for(let i=0;i<count;i++)y[i]=Number(data.history[src+i*samples]===0);
    }
    return y;
  });
  const totals=pass.map(y=>y.reduce((a,b)=>a+b,0));
  const grid=periods.map(()=>Array(7).fill(0));
  for(let a=0;a<7;a++)for(let b=0;b<a;b++){
    const x=pass[a],y=pass[b];
    let changes=0;
    for(let i=0;i<count;i++)changes+=x[i]^y[i];
    grid[a][b]=grid[b][a]=changes;
  }
  return {pass,first,last,count,totals,grid,rule,value,terrain};
}
export function compare(pop,{a,b}){
  const {pass,first,last,count}=pop;
  const x=pass[a],y=pass[b],onlyA=[],onlyB=[],changes=[];
  for(let i=0;i<count;i++){
    if(x[i]===y[i])continue;
    changes.push(first+i);
    (x[i]?onlyA:onlyB).push(first+i);
  }
  const both=pop.totals[a]-onlyA.length,neither=last-first-both-changes.length;
  return {onlyA,onlyB,both,neither,changes};
}
export const nativeWindow=(data,mode,row)=>Array.from(data.history.subarray(offset(mode,row),offset(mode,row)+samples));
export function request(data,v){
  const pos=data.positions[v.site],g=data.terrains[pos.terrain];
  return [v.a,v.b].map(mode=>{
    const [us,feedbackUs]=periods[mode];
    return {site:v.site,k:3,us,feedbackUs,observe:true,file:modelFile(g,3),initial:pos.launch,
      draw:data.spec.draws[v.d],expected:data.history[offset(mode,rowOf(v))+20]};
  });
}
export function record(data,v,runs){
  const position=data.positions[v.site],ground=data.terrains[position.terrain];
  const modelSha256=ground.files[modelFile(ground,3)];
  return {version:1,study,engine:data.spec.engine+" WASM",sourceSha256:data.spec.sourceSha256,
    layoutSha256:data.info.sourceSha256,initialSha256:data.layout["initial.bin"].sha256,modelSha256,
    historySha256:data.info.historySha256,observationMs:times,query:query(v).toString(),
    selectedMs:v.ms,criterion:{rule:v.rule,value:v.value},drawIndex:v.d,
    draw:Object.fromEntries(["massKg","friction","pushToWeight","directionRad"].map((k,i)=>[k,data.spec.draws[v.d][i]])),
    units:{time:"s",position:"m, world XYZ",velocity:"m/s",angle:"rad",force:"N",area:"m²",torque:"N m",
      launch:"position, WXYZ quaternion, velocity",body:"load, pitch link, roll link",quat:"WXYZ",
      points:"world XYZ contacts",code:outcomes,windows:"bit flags at observationMs, zero means supported"},
    entries:[v.a,v.b].map((mode,i)=>{
      const native=nativeWindow(data,mode,rowOf(v));
      const [stepUs,feedbackUs]=periods[mode];
      return {side:i?"B":"A",mode,controller:"AnkleUpright",position,stepUs,feedbackUs,
        native,matched:native.every((f,q)=>f===runs[i].windows[q]),...runs[i]};
    })};
}
export function clockCSV(saved){
  const result=traceCSV(saved).trimEnd().split("\n");
  result[0]+=",feedbackUs,commandUpdate,nativeFlags,wasmFlags";
  let at=1;
  for(const {stepUs,feedbackUs,trace,native,windows} of saved.entries){
    for(let i=0;i<trace.length;i++){
      const us=i*stepUs,q=(us-560000)/2000;
      const flag=Number.isInteger(q)&&q>=0?[native[q],windows[q]]:["",""];
      result[at++]+=","+[feedbackUs,Number(us%feedbackUs===0),...flag].join(",");
    }
  }
  return result.join("\n")+"\n";
}

// Exact marginal counts across all 21 instants and all 21 thresholds.
// A minimum of k checks changes the pair only between its lower and higher
// pass counts. Accumulate the interval endpoints once, then take a prefix sum.
export function profile(data,{a,b,terrain}){
  const g=data.terrains[terrain],first=g?g.start*nDraws:0,last=g?first+g.sites*nDraws:rows;
  const timeA=new Uint32Array(samples),timeB=new Uint32Array(samples);
  const voteA=new Int32Array(samples+1),voteB=new Int32Array(samples+1);
  for(let row=first;row<last;row++){
    const x=offset(a,row),y=offset(b,row);
    for(let q=0;q<samples;q++){
      const left=data.history[x+q]===0,right=data.history[y+q]===0;
      if(left&&!right)timeA[q]++;
      if(!left&&right)timeB[q]++;
    }
    const n=data.votes[indexOf(a,row)],m=data.votes[indexOf(b,row)];
    if(n>m){voteA[m]++;voteA[n]--;}
    if(m>n){voteB[n]++;voteB[m]--;}
  }
  for(let i=1;i<samples;i++){voteA[i]+=voteA[i-1];voteB[i]+=voteB[i-1];}
  const make=(x,y,value)=>({value,onlyA:x,onlyB:y,net:y-x});
  return {time:times.map((t,i)=>make(timeA[i],timeB[i],t)),votes:times.map((_,i)=>make(voteA[i],voteB[i],i+1))};
}

export function mixedSite(data){
  let site=-1,maximum=-1;
  for(let i=0;i<nSites;i++){
    let mixed=0;
    for(let k=0;k<periods.length;k++){
      const start=indexOf(k,i*nDraws);
      for(let d=0;d<nDraws;d++)if(data.votes[start+d]>0&&data.votes[start+d]<samples)mixed++;
    }
    if(mixed>maximum){site=i;maximum=mixed;}
  }
  return {site,maximum};
}

export function checkSite(data,result,site){
  const n=periods.length*nDraws;
  if(result.study!==study||result.begin!==site||result.end!==site+1||result.checked!==n||
    result.engine!==data.spec.engine+" WASM"||result.layoutSha256!==data.info.sourceSha256||
    result.history.byteLength!==n*samples||result.raw.byteLength!==n*data.spec.fields.length*8||
    result.frames!==periods.reduce((a,[us])=>a+1+600000/us,0))throw new Error("Invalid replay packet");
  const history=new Uint8Array(result.history),raw=new DataView(result.raw);
  const deltas=[],observations=[];
  for(const k of order){
    for(let d=0;d<nDraws;d++){
      const row=k*nDraws+d;
      const native=nativeWindow(data,k,site*nDraws+d);
      const web=Array.from(history.subarray(row*samples,(row+1)*samples));
      const final=raw.getFloat64((row*data.spec.fields.length+1)*8,true);
      if(final!==web.at(-1)||web.some(f=>f>=128))throw new Error("Invalid replay flags");
      for(let j=0;j<samples;j++)if(web[j]!==native[j])
        deltas.push({mode:k,draw:d,ms:times[j],native:native[j],web:web[j]});
      observations.push({mode:k,draw:d,native,web});
    }
  }
  return {study,version:1,engine:result.engine,site,placement:data.positions[site],
    sourceSha256:result.layoutSha256,historySha256:data.info.historySha256,
    checksumAvailable:result.checksumAvailable,periods,ms:times,checked:n,conditions:n*samples,
    differences:deltas.length,deltas,observations};
}
