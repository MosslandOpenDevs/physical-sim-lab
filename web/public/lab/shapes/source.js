import {hash} from "../../robots/landing-grid/integrity.js";
import {parseTable} from "./records.js";

export const verified=!!globalThis.crypto?.subtle;
export async function read(file,expected){
  const res=await fetch(new URL(file,import.meta.url));
  if(!res.ok)throw new Error("Missing "+file);
  const data=new Uint8Array(await res.arrayBuffer());
  if(expected&&verified&&await hash(data)!==expected)throw new Error("Unexpected digest for "+file);
  return data;
}
const text=bytes=>new TextDecoder().decode(bytes);
export async function json(file,expected){return JSON.parse(text(await read(file,expected)));}

export async function tables(){
  const meta=await json("data/evaluation.json");
  const table=async name=>parseTable(text(await read("data/"+name,meta.files[name].sha256)),name==="references.csv");
  const [scores,refs,audit]=await Promise.all([table("runs.csv"),table("references.csv"),json("data/wasm.json")]);
  if(audit.fitsSha256!==meta.fitsSha256||audit.files["runs.csv"].sha256!==meta.files["runs.csv"].sha256)
    throw new Error("Stale reference data");
  return {rows:new Map([...scores,...refs]),meta,audit};
}
