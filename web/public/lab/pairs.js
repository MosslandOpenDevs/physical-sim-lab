// Symmetry is a hypothesis to test. Never fill in one direction from the other.
export function directionalPairs(rows,controller,timeMs){
  const index=new Map();
  for(const row of rows){
    if(row.controller!==controller||row.timeMs!==timeMs||row.offset===0)continue;
    const step=row.offset*10;
    if(!Number.isInteger(step)||Math.abs(step)>50||index.has(step))throw new Error("Invalid signed trial grid");
    index.set(step,row);
  }
  return Array.from({length:50},(_,i)=>{
    const a=index.get(-i-1),b=index.get(i+1);
    if(!a||!b)throw new Error("Missing direction in trial grid");
    return {a,b,magnitude:b.offset,different:a.state!==b.state,
      seatChanged:(a.state==="Seated")!==(b.state==="Seated")};
  });
}

export function pairCsv(pairs){
  const fields=["offset","state","depthMm","lateralMm","peakN","attempt"];
  const header=["controller","timeMs","magnitudeMm","differentState","seatChanged",
    ...["a","b"].flatMap(side=>fields.map(name=>side+"_"+name)),
    "bMinusA_depthMm","bMinusA_lateralMm","bMinusA_peakN","bMinusA_attempt"];
  const data=pairs.map(({a,b,magnitude,different,seatChanged})=>[
    a.controller,a.timeMs,magnitude,different,seatChanged,
    ...[a,b].flatMap(row=>fields.map(name=>row[name])),
    ...["depthMm","lateralMm","peakN","attempt"].map(name=>b[name]-a[name])
  ].join(","));
  return [header.join(","),...data,""].join("\r\n");
}

export function setPair(settings,source,magnitude){
  const step=Math.round(Math.abs(magnitude)*10);
  if(!(step>=1&&step<=50))return false;
  const {timeMs,controller}=source;
  settings.forEach((item,i)=>Object.assign(item,{timeMs,controller,offset:(i?step:-step)/10}));
  return true;
}
