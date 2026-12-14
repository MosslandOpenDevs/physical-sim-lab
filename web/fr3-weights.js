// Only verified arrays from the selected experiment can reach the decoder.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {decodePolicy} from "./public/lab/probe/policy.js";

export const sha=data=>createHash("sha256").update(data).digest("hex");
export function loadFiles(experiment){
  if(!["probe","transfer"].includes(experiment))throw new Error("Invalid experiment");
  const folder=new URL("./public/lab/"+experiment+"/data/",import.meta.url);
  function asset(name,hash){
    const bytes=readFileSync(new URL(name,folder));
    if(hash&&sha(bytes)!==hash)throw new Error("File hash mismatch for "+name);
    return bytes;
  }
  const manifest=JSON.parse(asset("models.json"));
  const bytes=asset("../../../robots/assets/fr3-probe.mjb",manifest.modelSha256);
  const models=Object.fromEntries(Object.entries(manifest.models).map(([mode,group])=>[
    mode,group.map(info=>{
      const data=asset(info.file,info.sha256);
      return decodePolicy(mode,data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),manifest);
    })
  ]));
  return {folder,asset,manifest,bytes,models};
}
