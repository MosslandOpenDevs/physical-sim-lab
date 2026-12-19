export const names=["edge","gap","rail","island","tiles","ramp"];
export const keys=["prior","coverage","linear","mlp1731","mlp17","mlp37"];

export function readPredictions(csv){
  const [header,...lines]=csv.trim().split(/\r?\n/);
  if(header!=="excluded,site,terrain,yaw,xMm,yMm,holds,"+keys.join(","))throw Error("Wrong columns");
  const rows=[],flat=[];
  for(const line of lines){
    const [fold,id,family,yaw,x,y,count,...p]=line.split(",");
    if(!names.includes(fold)||p.length!==6||!p.every(s=>s!==""&&+s>=0&&+s<=1)||
       !Number.isInteger(+count)||+count<0||+count>48)throw Error("Invalid prediction");
    const row={fold,id:+id,family,yaw:+yaw,x:+x,y:+y,holds:+count,rate:+count/48};
    keys.forEach((k,i)=>row[k]=+p[i]);
    if(family==="flat")flat.push(row);
    else{
      if(family!==fold||row.id!==rows.length+4)throw Error("Site order mismatch");
      rows.push(row);
    }
  }
  if(rows.length!==2584||flat.length!==24)throw Error("Incomplete study");
  return {rows,flat};
}

export function scores(rows,key,balanced=false){
  const counts=new Map();
  for(const r of rows)counts.set(r.family,(counts.get(r.family)||0)+1);
  const bins=Array.from({length:10},()=>({weight:0,p:0,y:0}));
  let brier=0;
  for(const r of rows){
    const w=balanced?1/(counts.size*counts.get(r.family)):1/rows.length;
    const p=r[key],y=r.rate;
    brier+=w*(y*(1-p)**2+(1-y)*p**2);
    const bin=bins[Math.min(9,Math.floor(p*10))];
    bin.weight+=w;bin.p+=w*p;bin.y+=w*y;
  }
  return {brier,ece:bins.reduce((s,b)=>s+Math.abs(b.p-b.y),0)};
}
