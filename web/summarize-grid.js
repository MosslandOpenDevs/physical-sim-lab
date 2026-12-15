import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
const read=async file=>JSON.parse(await readFile(file,"utf8"));
const board=await read(process.argv[2]),timing=await read(process.argv[3]);
assert.equal(board.fingerprint,timing.fingerprint);
assert.equal(board.mode,"evaluated");
const scope=process.env.GITHUB_EVENT_NAME==="pull_request"?"Provisional":"Evaluated";
console.log("### Go2 · 780 poses · "+scope+"\n");
console.log("Controller file | Rank | Pass | Contact | Unstable | P90 (ms) | Record | Seconds");
console.log("--- | ---: | ---: | ---: | ---: | ---: | --- | ---:");
for(const row of board.results){
  const event=timing.events.find(e=>e.id===row.id);
  assert.match(row.id,/^(reference|damped|entry-[a-z0-9][a-z0-9_-]{0,39})$/);
  console.log(["`"+row.id+"`",row.rank??"—",row.passes,row.contact,row.unstable,
    row.p90Ms??"—",event.action,event.seconds.toFixed(3)].join(" | "));
}
console.log("\nFingerprint `"+board.fingerprint+"`");
console.log("\nThe Hip 39 tutorial is excluded. Pull requests do not update the public board.");
