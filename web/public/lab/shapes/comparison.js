// Both traces are recorded on the same clock. The camera can follow different
// instants on the two branches without moving their original time axes.
import {recording} from "./clock.js";

const radius=8000;
export const alignments=["each","a","b"];
export const events=["peak","first","retry"];

export function readComparison(query){
  const params=new URLSearchParams(query);
  const one=key=>params.getAll(key).length===1?params.get(key):null;
  const event=one("compare"),sync=one("sync"),delta=one("shiftUs");
  if(!events.includes(event))return null;
  return {event,sync:alignments.includes(sync)?sync:"each",
    shiftUs:/^-?[1-9]\d{0,3}$/.test(delta)?Number(delta):0};
}

export function writeComparison(url,choice){
  const p=url.searchParams;
  for(const key of ["compare","sync","shiftUs"])p.delete(key);
  if(choice){
    p.delete("frame");p.delete("us");
    p.set("compare",choice.event);
    if(choice.sync!=="each")p.set("sync",choice.sync);
    if(choice.shiftUs)p.set("shiftUs",choice.shiftUs);
  }
  return url;
}

export function pairedRecording(traces,clock){
  if(traces.length!==2||traces[0].us!==traces[1].us)throw Error("Expected two matching clocks");
  const logs=traces.map(fine=>recording(fine,clock));
  const {us,every,end,count,offsets,selected}=logs[0];
  const phases=offsets.map(({phase},j)=>{
    const sides=logs.map((log,i)=>{
      const {peak,time}=log.offsets[j],firstUs=log.firstUs[j],retryUs=log.retryUs[j];
      const forceAt=t=>t===null?null:traces[i].wall[t/us];
      return {peakN:peak,peakUs:time,firstUs,firstN:forceAt(firstUs),retryUs,retryN:forceAt(retryUs)};
    });
    return {phase,sides,deltaN:sides[1].peakN-sides[0].peakN};
  });
  return {us,every,end,count,phases,selected:phases[selected.phase/us]};
}

export function inspection(report,choice){
  const {us,end,selected}=report;
  const event=events.includes(choice.event)?choice.event:"peak";
  const times=selected.sides.map(s=>s[event+"Us"]);
  const lane=alignments.indexOf(choice.sync)-1;
  const sync=lane>=0&&times[lane]!==null?choice.sync:"each";
  const anchors=sync==="each"?times:[times[lane],times[lane]];
  // Limit the common offset to steps that exist on every visible branch.
  // Missing contacts have no timestamp and must not become a pose at t=0.
  const valid=anchors.filter(t=>t!==null);
  const min=valid.length?Math.max(-radius,-Math.min(...valid)):0;
  const max=valid.length?Math.min(radius,end-us-Math.max(...valid)):0;
  const n=choice.shiftUs;
  const shiftUs=Number.isInteger(n)&&n%us===0&&n>=min&&n<=max?n:0;
  return {event,sync,shiftUs,min,max,anchors,times,instants:anchors.map(t=>t===null?null:t+shiftUs)};
}

export function peakCSV(report,ids){
  if(ids.length!==2||ids.some(id=>typeof id!=="string"||!/^[a-z][a-zA-Z0-9+-]*$/.test(id)))
    throw Error("Expected two study row IDs");
  const rows=["idA,idB,physicsUs,endExclusiveUs,periodUs,phaseUs,samples,peakAN,peakAUs,firstAUs,firstAN,retryAUs,retryAN,peakBN,peakBUs,firstBUs,firstBN,retryBUs,retryBN,deltaN"];
  for(const {phase,sides,deltaN} of report.phases){
    rows.push([...ids,report.us,report.end,report.every,phase,report.count,
      ...sides.flatMap(s=>[s.peakN,s.peakUs,s.firstUs,s.firstN,s.retryUs,s.retryN]),deltaN].join(","));
  }
  return rows.join("\n")+"\n";
}
