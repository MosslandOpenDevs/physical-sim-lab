// The engine is the largest download on these pages. Compressed responses do not
// tell their full size, so keep it here. A test compares it with the package.
export const engineBytes=5915142;
const mb=bytes=>(bytes/1e6).toFixed(1);

// Count the simulation files while they arrive and show the sum in the loading note.
export function showDownload(note) {
  const send=globalThis.fetch,count=document.createElement("span");
  let loaded=0,total=engineBytes;
  // The note is a live region. The numbers would be read out many times a second.
  count.setAttribute("aria-hidden","true");count.translate=false;
  note.append(" ",count);
  const show=()=>{count.textContent=`${mb(loaded)} / ${mb(total)} MB`;};
  show();
  globalThis.fetch=async(...request)=>{
    const response=await send(...request),{headers}=response;
    const engine=response.url.endsWith(".wasm");
    if(!response.ok||!engine&&(!/\.(mjb|gz|f32)$/.test(response.url)||headers.has("content-encoding")))return response;
    if(!engine)total+=Number(headers.get("content-length"));
    const reader=response.clone().body.getReader();
    (async()=>{
      for(let part=await reader.read();!part.done;part=await reader.read()){loaded+=part.value.length;show();}
    })().catch(()=>{/* the page reports the failed request itself */});
    return response;
  };
}
