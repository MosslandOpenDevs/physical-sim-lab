// All four quantities are decimal CSV measurements expressed in mm or ms.
// Neither a window index nor the generator ID defines a physical fixture.
export const matchKeys={
  xy:["dxMm","dyMm"],
  clearance:["dxMm","dyMm","clearanceMm"],
  full:["dxMm","dyMm","clearanceMm","timeMs"],
};
export function keyFor(row,fields){
  return fields.map(field=>{
    const n=+row[field];
    if(!Number.isFinite(n)||String(row[field]).trim()==="")throw Error("Missing matching field");
    return n;
  }).join("|");
}
export function matchFixtures(left,right,key){
  if(!Object.hasOwn(matchKeys,key))throw Error("Unknown key");
  const fields=matchKeys[key];
  function grouped(records){
    const map=new Map();
    for(const r of records){
      const k=keyFor(r,fields);
      if(map.has(k))throw Error("Pairing requires unique fixtures on each side");
      if(!["train","validation"].includes(r.split))throw Error("Unrecognized split");
      map.set(k,r);
    }
    return map;
  }
  const l=grouped(left),r=grouped(right);
  const pairs=[],different=[],cross=[],aligned=[];
  let windows=0,train=0,validation=0;
  for(const [k,a] of l){
    const b=r.get(k);
    if(!b)continue;
    const exact=keyFor(a,matchKeys.full)===keyFor(b,matchKeys.full);
    const same=a.split===b.split;
    const pair={a,b,exact,same};
    pairs.push(pair);
    if(a.windowIndex!==""&&b.windowIndex!=="")windows++;
    if(!same)cross.push(pair);
    if(!exact)different.push(pair);
    if(exact&&same)aligned.push(pair);
    if(same&&a.split==="train")train++;
    if(same&&a.split==="validation")validation++;
  }
  return {fields,pairs,different,cross,aligned,windows,train,validation,unmatchedA:l.size-pairs.length,unmatchedB:r.size-pairs.length};
}
export function pairedCSV(data){
  const columns=["row","id","split","dxMm","dyMm","clearanceMm","timeMs","windowIndex"];
  const csv=["matchFields",...["probe","transfer"].flatMap(name=>columns.map(c=>name+"_"+c)),"sameCondition","sameSplit"];
  const lines=data.pairs.map(({a,b,exact,same})=>[data.fields.join("+"),...columns.map(k=>a[k]),
    ...columns.map(k=>b[k]),exact,same].join(","));
  return [csv.join(","),...lines,""].join("\n");
}
