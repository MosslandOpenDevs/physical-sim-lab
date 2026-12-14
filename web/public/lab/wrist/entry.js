import {grid,cases} from "./protocol.js";
import {wristTrial} from "./policy.js";

export const format="fr3-wrist-commands-v1";
export const inputs="7c46f2032857138724b59efa41709ee27a043878a5cda5ea766b884a1c7c7b01";
export const maxBytes=1024*1024;

function fields(obj,keys){
  return obj&&typeof obj==="object"&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&
    keys.every(k=>Object.hasOwn(obj,k));
}
export function validPair(value){
  return Array.isArray(value)&&value.length===2&&value.every(v=>Number.isFinite(v)&&Math.abs(v)<=5);
}
// Read only fixed-size numerical data. A participant's algorithm is run
// separately, in their own Python environment, never on the public site.
export function parseEntry(bytes){
  if(bytes.byteLength>maxBytes||!bytes.byteLength)throw new Error("File size");
  const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if(!fields(data,["format","inputs","commands"])||data.format!==format||
    data.inputs!==inputs||!fields(data.commands,Object.keys(cases)))throw new Error("Wrong kit");
  for(const rows of Object.values(data.commands)){
    if(!Array.isArray(rows)||rows.length!==grid.length||!rows.every(validPair))
      throw new Error("Wrong command array");
  }
  return data.commands;
}

export const all=grid.map((_,i)=>i);
// One sample per 4 x 4 tile in each of four physical grids.
// The 16 local positions each occur once per grid, in a different order.
export const preview=Array.from({length:64},(_,i)=>{
  const g=i>>4,t=i%16,cell=(t*7+g*5+3)%16;
  return g*256+64*(t>>2)+4*(t%4)+16*(cell>>2)+cell%4;
}).sort((a,b)=>a-b);

export const fixed=pair=>{
  if(!validPair(pair))throw new Error("Invalid local action");
  return ()=>({command:pair,pooling:null});
};
export function scoreRow(arm,scenario,index,command,record=false,controller="Local"){
  if(!Object.hasOwn(cases,scenario)||!Number.isInteger(index)||!grid[index])throw new Error("Invalid trial");
  const fixture=grid[index],{start,length}=cases[scenario];
  const run=wristTrial(arm,fixture,scenario,fixed(command),record);
  const summary=run.summary;
  const row={index,start,length,...fixture,controller,seed:null,...summary};
  if(Object.values(row).some(x=>typeof x==="number"&&!Number.isFinite(x)))
    throw new Error("Invalid measurement");
  return {row,run};
}
export function exportRows(rows){
  if(rows.length===0)throw new Error("No results");
  const fields=Object.keys(rows[0]);
  return [fields.join(","),...rows.map(r=>fields.map(k=>r[k]).join(",")),""].join("\n");
}
