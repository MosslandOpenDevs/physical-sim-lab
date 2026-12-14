import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {createExperiment} from "./public/robots/balance/experiment.js";
import {modelSha256,policySha256} from "./public/robots/balance/protocol.js";

export const root=new URL("./public/robots/balance/",import.meta.url);
export const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");
export async function setup(){
  const model=gunzipSync(await readFile(new URL("../g1/g1.mjb.gz",root)));
  const weights=await readFile(new URL("../g1/policy.f32",root));
  if(sha256(model)!==modelSha256||sha256(weights)!==policySha256)throw new Error("Unexpected G1 model or weights");
  return createExperiment(model,weights.buffer.slice(weights.byteOffset,weights.byteOffset+weights.byteLength));
}
