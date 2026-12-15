import {dependencies,readers,decodeInput,compare,strip} from "./aggregates.js";

const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),
  b=>b.toString(16).padStart(2,"0")).join("");

self.onmessage=async({data:request})=>{
  try{
    const {collection,table,row,fields,files}=request;
    const source=collection==="foothold"?"../../robots/foothold/data/":"../../robots/foothold/clocks/data/";
    const required=dependencies(collection,table,row);
    const inputs=new Map();
    await Promise.all(required.map(async name=>{
      const item=files.find(f=>f.path===name);
      const url=new URL(source+name,import.meta.url);
      if(!item||!url.href.startsWith(new URL(source,import.meta.url).href))throw Error("Unknown input");
      const response=await fetch(url);
      let bytes=new Uint8Array(await response.arrayBuffer());
      if(!response.ok||bytes.length!==item.bytes||await digest(bytes)!==item.sha256)throw Error("Invalid input");
      if(name.endsWith(".gz")){
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
        bytes=new Uint8Array(await new Response(stream).arrayBuffer());
      }
      inputs.set(name,decodeInput(name,bytes));
    }));
    const result=readers(collection,inputs)[table](row);
    const {errors}=compare(row,result,fields);
    if(errors.length)postMessage({status:"mismatch",errors});
    else postMessage({status:"match",result,strip:strip(collection,table,row,inputs)});
  }catch{
    postMessage({status:"failed"});
  }
};
