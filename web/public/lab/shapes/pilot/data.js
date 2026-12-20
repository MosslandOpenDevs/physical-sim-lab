export const families=["square","diamond","skew"];
export function parse(text){
  const [header,...lines]=text.trim().split(/\r?\n/);
  const names=header.split(",");
  return lines.map(line=>{
    const values=line.split(",");
    if(values.length!==names.length)throw Error("Bad row");
    return Object.fromEntries(names.map((key,j)=>[key,
      ["family","signals","packet","outcome"].includes(key)?values[j]:values[j]===""?null:Number(values[j])]));
  });
}
export function study(raw,peaks){
  const rows=parse(raw),phases=parse(peaks);
  if(rows.length!==48||phases.length!==384)throw Error("Incomplete pilot");
  return rows.map((r,i)=>{
    const family=families[i>>4],signals=i&2?"both":"joints";
    if(r.id!==i||r.family!==family||r.c!==(i&8?.85:.55)||r.x!==(i&4?1.6:-1.6)||
        r.signals!==signals||r.freeze!==(i&1?50:0))throw Error("Bad fixture");
    const samples=phases.slice(i*8,i*8+8);
    if(samples.some((s,j)=>s.id!==i||s.phaseUs!==250*j||!Number.isFinite(s.peakN)||
      s.peakUs%2000!==s.phaseUs))throw Error("Bad clock");
    return {...r,block:"primary",clearanceMm:r.c,xMm:r.x,freezeMs:r.freeze,seed:17,demo:"straight",
      policy:family+"-straight-"+signals+"-17",samples};
  });
}
