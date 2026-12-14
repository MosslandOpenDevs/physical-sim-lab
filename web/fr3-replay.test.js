import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {sha} from "./fr3-weights.js";

// Pin the scope of the full replay report. These quick digest checks do not
// replace running audit-fr3-probe.js when a table or simulator changes.
test("every contact replay audit refers to the exact published result table",()=>{
  const read=path=>readFileSync(new URL(path,import.meta.url));
  const audit=JSON.parse(read("../docs/fr3-replay.json"));
  assert.equal(audit.framesPerTrial,2001);
  for(const [name,count] of [["probe",69360],["transfer",51200]]){
    const {tables,trials}=audit[name];
    assert.equal(trials,count);
    assert.equal(tables.reduce((n,row)=>n+row.n,0),count);
    assert.deepEqual(tables.map(row=>row.file).sort(),
      ["dt-1000us.csv","dt-250us.csv","dt-500us.csv","scores.csv","seeds.csv"]);
    for(const row of tables){
      const bytes=read("./public/lab/"+name+"/data/"+row.file);
      assert.equal(sha(bytes),row.sha256);
      assert.equal(bytes.toString().trimEnd().split("\n").length,row.n+1);
      assert.deepEqual(row.max,{depthMm:0,tipX:0,tipY:0,peakN:0,marginMm:0,impulseNs:0});
    }
  }
});
