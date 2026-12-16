// Decimate the existing force samples. The arm, policy and scoring code
// have no access to these recording choices. End times are exclusive.
export const periods=[2000,1000,500,250];
export const fullEnd=4000000,earlyEnd=fullEnd-2000,retryStart=2460000;
export const initialClock=()=>({every:2000,phase:0,trim:false,side:1});
export function normalizeClock(state,us){
  if(!periods.includes(us))throw Error("Unknown physics step");
  const every=periods.includes(state.every)&&state.every>=us?state.every:2000;
  const phase=Number.isInteger(state.phase)&&state.phase>=0&&state.phase<every&&state.phase%us===0
    ?state.phase:0;
  return {every,phase,trim:state.trim===true,side:state.side===0?0:1};
}
export function readClock(query){
  const params=new URLSearchParams(query);
  const get=(name,fallback)=>params.getAll(name).length===1?params.get(name):fallback;
  const number=(name,fallback)=>{
    const v=get(name,"");
    return /^(?:0|[1-9]\d{0,3})$/.test(v)?Number(v):fallback;
  };
  return {every:number("every",2000),phase:number("phase",0),trim:get("trim","0")==="1",
    side:get("side","b")==="a"?0:1};
}
export function writeClock(url,state){
  const params=url.searchParams;
  for(const [key,val] of Object.entries({every:state.every===2000?null:state.every,phase:state.phase||null,
    trim:state.trim?1:null,side:state.side===0?"a":null})){
    if(val===null)params.delete(key);else params.set(key,val);
  }
  return url;
}
export function recording(fine,state){
  const {us,wall}=fine;
  const {every,phase,trim}=normalizeClock(state,us);
  if(wall.length*us!==fullEnd)throw Error("This study requires a four-second force trace");
  const stride=every/us,end=trim?earlyEnd:fullEnd;
  const offsets=Array.from({length:stride},(_,j)=>({phase:j*us,time:null,peak:0}));
  const firstUs=Array(stride).fill(null),retryUs=Array(stride).fill(null);
  let max=0;
  for(let i=0;i<end/us;i++){
    const value=wall[i];
    if(!Number.isFinite(value)||value<0)throw Error("Invalid normal force");
    const slot=offsets[i%stride];
    // A geometric contact can have zero load. Count the first positive reading.
    if(value>0){
      firstUs[i%stride]??=i*us;
      if(i*us>=retryStart)retryUs[i%stride]??=i*us;
    }
    // Strictly greater keeps the earliest sample at a tied positive peak.
    if(value>slot.peak){
      slot.peak=value;
      slot.time=i*us;
      if(value>max)max=value;
    }
  }
  const min=Math.min(...offsets.map(v=>v.peak));
  return {us,every,end,offsets,firstUs,retryUs,selected:offsets[phase/us],max,span:max-min,count:end/every};
}
export function logCSV(runs,trim){
  if(runs?.length!==2||runs[0].fine.us!==runs[1].fine.us)throw Error("Mismatched runs");
  const rows=["side,id,physicsUs,endExclusiveUs,periodUs,phaseUs,samples,peakUs,peakN,rangeN"];
  for(const [i,{fine,id}] of runs.entries()){
    if(typeof id!=="string"||!/^[a-z][a-zA-Z0-9+-]*$/.test(id))throw Error("Expected a study row ID");
    for(const every of periods.filter(t=>t>=fine.us)){
      const result=recording(fine,{every,trim});
      for(const o of result.offsets)rows.push([i?"B":"A",id,fine.us,result.end,every,o.phase,
        result.count,o.time,o.peak,result.span].join(","));
    }
  }
  return rows.join("\n")+"\n";
}
