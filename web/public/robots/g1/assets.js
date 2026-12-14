export async function hash(buffer){
  if(!globalThis.crypto?.subtle)return null;
  const raw=new Uint8Array(await crypto.subtle.digest("SHA-256",buffer));
  return Array.from(raw,byte=>byte.toString(16).padStart(2,"0")).join("");
}

// Resolve against this module, including on sites served below a project path.
export async function asset(file,expected){
  const response=await fetch(new URL(file,import.meta.url));
  if(!response.ok)throw new Error("Missing asset "+file);
  let buffer=await response.arrayBuffer();
  const magic=new Uint8Array(buffer,0,2);
  if(file.endsWith(".gz")&&magic[0]===31&&magic[1]===139){
    const pipe=new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
    buffer=await new Response(pipe).arrayBuffer();
  }
  if(expected){
    const checksum=await hash(buffer);
    if(checksum!==null&&checksum!==expected)throw new Error("Unexpected data in "+file);
  }
  return buffer;
}
