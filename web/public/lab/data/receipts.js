import {digest,trialLink} from "./library.js";

// A reference is independent of sorting, screen size, language and user input.
const library=new URL("https://mosslandopendevs.github.io/physical-sim-lab/lab/data/");
export const rowURL=(source,path,number)=>"?"+new URLSearchParams({set:source.key,file:path,row:number})+"#record";
export function rowNumber(raw,n){
  if(!/^[1-9]\d*$/.test(raw??""))return null;
  const value=Number(raw);
  return Number.isSafeInteger(value)&&value<=n?value:null;
}
export function displayLink(relative){
  const url=new URL(relative,location.href);
  url.searchParams.set("lang",document.documentElement.lang);
  url.searchParams.set("theme",document.documentElement.dataset.theme);
  return url.href;
}
export async function receipt(source,file,record){
  const href=trialLink(source,file.path,record);
  const origin=record.origin;
  return {
    schema:"mossland-lab-row-v1",collection:source.key,table:file.path,tableSha256:file.sha256,
    dataRow:record.row,lineSha256:await digest(new TextEncoder().encode(record.line)),
    columns:file.columns,values:record.line.split(","),
    library:new URL(rowURL(source,file.path,record.row),library).href,
    source:new URL(source.base+file.path,library).href,
    replay:href?new URL(href,library).href:null,
    command:origin?new URL(rowURL(source,origin.path,origin.number),library).href:null,
  };
}
export function downloadJSON(filename,value){
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+"\n"],{type:"application/json"}));
  link.download=filename;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),6000);
}
