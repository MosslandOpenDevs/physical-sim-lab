// The sample keys are the native viewer's input values, never derived from
// rounded labels. Keep the selected feature and preview time in the URL.
const descriptions=[
  {
    id:"insert",subject:"FR3",name:"Insertion",category:"Contact dynamics",metric:"Tip depth",
    title:"What can 0.1 mm change?",accent:"0.1 mm",
    text:"At +3.2 mm the plug goes deep but finishes off centre. At +3.3 mm it catches on the rim. Both miss the seating criteria.",
    alt:"Two plug cross-sections in the same socket at different offsets",
    a:"+3.2 mm",b:"+3.3 mm",time:"Simulation time",key:"frame",mark:932,event:"First contact",
    route:"lab/",data:"lab/data/?set=insertion&file=study.csv&controller=Direct&timeMs=20&metric=depthMm#viewer",
  },
  {
    id:"balance",subject:"G1",name:"Balance",category:"Walking under load",metric:"Pelvis height",
    title:"Can 50 ms prevent a fall?",accent:"50 ms",
    text:"Push G1 to the left for 100 ms. Start the same push 50 ms later and the other foot carries the load. This time G1 stays up.",
    alt:"Two walking humanoids receive the same push at different points in a stride",
    a:"Phase 0 ms",b:"Phase 50 ms",time:"Time from push",key:"ms",mark:0,event:"Push starts",
    route:"robots/balance/",data:"lab/data/?set=balance&file=sweep.csv&durationMs=100&directionDeg=90&impulseNs=24#viewer",
  },
  {
    id:"ankle",subject:"G1",name:"Footing",category:"Terrain sensing",metric:"Travel from contact",
    title:"Can 28 readings miss an edge?",accent:"28",
    text:"Both sites give the same 28 height readings. In 48 drops of a loaded ankle, the foot holds at A just 3 times. It holds at B all 48 times.",
    alt:"A loaded ankle at two positions on the same stepping stone",
    a:"#489",b:"#505",time:"Simulation time",key:"ms",mark:0,event:"Release",
    route:"robots/foothold/",data:"lab/data/?set=foothold&file=support.csv&site=489&stepUs=2000#viewer",
  },
  {
    id:"wrist",subject:"FR3",name:"Wrist signal",category:"Sensor dropout",metric:"Tip depth",
    title:"Can one reading save a run?",accent:"one",
    text:"The wrist signal freezes for 50 ms. Give B one fresh measurement at 2.110 s. A stops at the rim while B seats the plug.",
    alt:"FR3 insertion with a frozen wrist signal and with one reading restored",
    a:"Frozen",b:"Restored",time:"Simulation time",key:"frame",mark:1055,event:"Reading restored",
    route:"lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1",
    data:"lab/data/?set=wrist&file=restore/23.csv&clearanceMm=0.4&timeMs=14&dxMm=3.12&dyMm=2.16&seed=1731&metric=depthMm#viewer",
  },
  {
    id:"sun",subject:"Seoul",name:"Daylight",category:"Room 1E · 21 July",metric:"Sunlit floor",
    title:"How far does sunlight reach?",accent:"sunlight",
    text:"Extend the overhang by 45 cm. At noon, direct sun reaches 2.05 m² of floor in A and none in B. Follow the patch, then compare peak cooling loads.",
    alt:"Two sections of the same room under a shallow and a deep overhang",
    a:"0.25 m",b:"0.70 m",time:"Korea Standard Time",key:"step",mark:144,event:"Noon",
    route:"daylight/?room=1E",data:"daylight/#loads",
  },
];
export const stories=new Map(descriptions.map(entry=>[entry.id,entry]));
export const first="insert";
export function readFeature(params){
  const key=params.get("feature");
  return stories.get(key)||stories.get(first);
}
export function validate(story,data){
  const {index,route,frames}=data;
  if(route!==story.route||!Array.isArray(frames)||frames.length<2||frames.length>52||
    !Number.isInteger(index)||!frames[index]||!frames.some(row=>row[0]===story.mark)||
    !frames.every(([time,a,b],i)=>Number.isInteger(time)&&(i===0||time>frames[i-1][0])&&
      [a,b].every(x=>/^-?\d+\.\d+ (m|mm|m²)$/.test(x))))throw new Error("Invalid preview");
  return data;
}
export function clock(story,value){
  if(story.key==="step"){
    const pair=x=>String(x).padStart(2,"0");
    return pair(Math.floor(value/12))+":"+pair(value%12*5);
  }
  if(story.key==="frame")return (value*.002).toFixed(3)+" s";
  return (story.id==="balance"&&value>0?"+":"")+value+" ms";
}
export function closest(frames,value){
  return frames.reduce((best,[time],i)=>Math.abs(time-value)<Math.abs(frames[best][0]-value)?i:best,0);
}
export function restore(data,value){
  if(/^-?\d{1,5}$/.test(value??"")){
    const i=data.frames.findIndex(row=>row[0]===+value);
    if(i>=0)return i;
  }
  return data.index;
}
export function destination(base,story,time){
  const url=new URL("../"+story.route,base);
  if(Number.isInteger(time))url.searchParams.set(story.key,String(time));
  return url;
}
