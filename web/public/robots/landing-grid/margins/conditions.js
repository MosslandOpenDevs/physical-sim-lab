// This is a frozen sensitivity study. No parameters here are sent to the competition.
import {heights,rolls,key,lastMs,stepMs} from "../protocol.js";

export const margins={reference:1,margin0995:.995,margin099:.99,margin095:.95,margin050:.5,noBodyMargin:0};
export const profiles={A:"reference",B:"damped",C:"example"};
export const identifiers=["heightCm","rollDeg","id","mode"];
export const resultFields=["stableMs","failure","firstOtherMs","minOtherDistanceMm","finalStableStartMs"];
export const identity=r=>identifiers.map(k=>r[k]).join(",");
export const modeAt=mm=>Object.keys(margins).find(k=>margins[k]===mm);
export const sideName={A:"Reference PD",B:"Damped PD",C:"Hip 39"};
export const cameras=["isometric","side","front","detail"];
export const defaults={heightCm:40,rollDeg:-31,id:"A",mode:"margin095",ms:1750,view:"isometric",shapes:0};
export function query(r){
  return new URLSearchParams({height:r.heightCm,roll:r.rollDeg,controller:r.id,margin:margins[r.mode],
    ms:r.ms,view:r.view??"isometric",shapes:r.shapes??0});
}
export function fromQuery(params){
  const state={...defaults};
  let repaired=false;
  function choose(name,k,values,valueOf=String){
    if(!params.has(name))return;
    const value=values.find(v=>valueOf(v)===params.get(name));
    if(value===undefined||params.getAll(name).length!==1)repaired=true;
    else state[k]=value;
  }
  choose("height","heightCm",heights);choose("roll","rollDeg",rolls);
  choose("controller","id",Object.keys(profiles));choose("view","view",cameras);
  choose("margin","mode",Object.keys(margins),k=>String(margins[k]));
  choose("shapes","shapes",[0,1]);
  if(params.has("ms")){
    const t=Number(params.get("ms"));
    if(params.getAll("ms").length!==1||String(t)!==params.get("ms")||!Number.isInteger(t)||t<0||t>lastMs||t%stepMs)repaired=true;
    else state.ms=t;
  }
  return {state,repaired};
}

export function parseNative(csv){
  const rows=new Map(),lines=csv.trimEnd().split(/\r?\n/);
  const names=[...identifiers,...resultFields];
  if(lines.shift()!==names.join(",")||lines.length!==14040)throw new Error("Incomplete margin study");
  for(const line of lines){
    const values=line.split(","),row={};
    if(values.length!==names.length)throw new Error("Invalid study row");
    for(const [i,k] of names.entries()){
      const v=values[i];
      if(v==="")row[k]=null;
      else if(k==="mode"||k==="id"||k==="failure")row[k]=v;
      else if(!v.trim()||!Number.isFinite(Number(v)))throw new Error("Invalid number");
      else row[k]=Number(v);
    }
    key({baseCm:row.heightCm,rollDeg:row.rollDeg});
    const id=identity(row);
    if(!Object.hasOwn(profiles,row.id)||!Object.hasOwn(margins,row.mode)||rows.has(id)||
      (row.failure===null)!==(row.stableMs!==null)||
      (row.firstOtherMs===null)!==(row.minOtherDistanceMm===null))throw new Error("Invalid study key or verdict");
    row.number=rows.size+1;
    rows.set(id,row);
  }
  return rows;
}

export function compareRecord(current,record){
  const changes=resultFields.filter(k=>k!=="minOtherDistanceMm"&&current[k]!==record[k]);
  const a=current.minOtherDistanceMm,b=record.minOtherDistanceMm;
  const gapDiff=a===null||b===null?(a===b?0:null):Math.abs(a-b);
  if(gapDiff===null||gapDiff>1e-6)changes.push("minOtherDistanceMm");
  return {changes,gapDiff};
}

export function fixedResult(baseline,mode){
  const observed=baseline.minOtherDistanceMm;
  const flag=observed!==null&&Number(observed.toFixed(8))<=margins[mode];
  return {stableMs:flag?null:baseline.finalStableStartMs,
    failure:flag?"Non-foot floor contact":baseline.finalStableStartMs===null?"No stable finish":null};
}
