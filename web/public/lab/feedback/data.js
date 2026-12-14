// The generated CSV files have fixed schema, no quoted fields and decimal points.
export function readTrials(csv){
  const [header,...lines]=csv.trim().split(/\r?\n/);
  const keys=header.split(",");
  return lines.map(line=>{
    const values=line.split(",");
    if(values.length!==keys.length)throw new Error("Malformed row in FR3 results");
    return Object.fromEntries(keys.map((key,i)=>{
      const value=values[i];
      if(key==="controller")return [key,value];
      if(key==="seated"||key==="held")return [key,value==="true"];
      if(value!==""&&!Number.isFinite(Number(value)))throw new Error("Non-numeric trial field");
      return [key,value===""?null:Number(value)];
    }));
  });
}
export function classify({seated,depthMm,contactTime}){
  return seated?"Seated":depthMm>=24?"Outside tolerance":
    depthMm<3&&contactTime!==null?"Blocked":"Partial";
}
