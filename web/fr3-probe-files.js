// Node-side verification. The browser fetches only the models needed for A and B.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {decodePolicy} from "./public/lab/probe/policy.js";

export const folder=new URL("./public/lab/probe/data/",import.meta.url);
export const sha=data=>createHash("sha256").update(data).digest("hex");
export function asset(name,hash){
  const bytes=readFileSync(new URL(name,folder));
  if(hash&&sha(bytes)!==hash)throw new Error("File hash mismatch for "+name);
  return bytes;
}
export const manifest=JSON.parse(asset("models.json"));
export const bytes=asset("../../../robots/assets/fr3-probe.mjb",manifest.modelSha256);
export const models=Object.fromEntries(Object.entries(manifest.models).map(([mode,group])=>[
  mode,group.map(info=>{
    const data=asset(info.file,info.sha256);
    return decodePolicy(mode,data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),manifest);
  })
]));
