// The public site and loopback development servers are secure contexts.
export async function hash(input){
  const bytes=typeof input==="string"?new TextEncoder().encode(input):input;
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function checked(url,expected){
  const response=await fetch(url,{cache:"no-cache"});
  if(!response.ok)throw new Error("Missing resource "+url);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(expected&&await hash(bytes)!==expected)throw new Error("Asset has changed "+url);
  return bytes;
}
