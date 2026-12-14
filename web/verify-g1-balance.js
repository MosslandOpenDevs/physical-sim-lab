import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {setup,root,sha256} from "./g1-balance-files.js";
import {validate,checkPair,toCSV} from "./public/robots/balance/exports.js";
import {fixtures} from "./public/robots/balance/selection.js";
import {key} from "./public/robots/balance/protocol.js";

const [, ,json,csv]=process.argv;
assert.ok(json,"Usage: node web/verify-g1-balance.js g1-pair.json [g1-traces.csv]");
const pair=JSON.parse(await readFile(json));
const view=validate(pair,sha256(await readFile(new URL("sweep.csv",root))));
if(csv)assert.ok((await readFile(csv,"utf8"))===toCSV(pair),"Trace CSV differs from the JSON");
const engine=await setup();
try{
  const runs=fixtures(view).map(f=>engine.run(f,{record:true}));
  const checks=checkPair(pair,runs);
  console.log(JSON.stringify({trials:fixtures(view).map(key),...checks,csvChecked:!!csv,ms:view.ms}));
}finally{engine.dispose();}
