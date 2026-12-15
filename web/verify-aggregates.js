// Independently rebuild the G1 outcome counts, scores and representative
// members from the checked native payloads. Run with a local site directory.
import assert from "node:assert/strict";
import {gunzipSync} from "node:zlib";
import {openIndex,loadTable} from "./verify-rows.js";
import {dependencies,readers,decodeInput,compare} from "./public/lab/data/aggregates.js";

const index=openIndex(process.argv[2]||"_site");
let rows=0;
for(const id of ["foothold","clocks"]){
  const study=index.studies.get(id),base=study.c.base;
  const inputs=new Map(),tables=new Map();
  for(const [table] of study.files){
    const sheet=loadTable(index,study,table);
    tables.set(table,sheet);
    for(const r of sheet.records)for(const file of dependencies(id,table,r)){
      if(inputs.has(file))continue;
      const item=study.metadata.artifacts.find(f=>f.path===file);
      assert.ok(item.sha256);
      const bytes=index.raw(base+file,item.sha256);
      assert.equal(bytes.length,item.bytes);
      inputs.set(file,decodeInput(file,file.endsWith(".gz")?gunzipSync(bytes):bytes));
    }
  }
  const tools=readers(id,inputs);
  for(const [table,sheet] of tables){
    const recompute=tools[table];
    const max={};
    for(const r of sheet.records){
      const values=recompute(r);
      const {errors,delta}=compare(r,values,sheet.fields);
      if(errors.length)throw Error(table+" #"+r.row+" "+JSON.stringify(errors));
      for(const {field,d} of delta)max[field]=Math.max(max[field]||0,d);
    }
    const peak=Math.max(0,...Object.values(max));
    console.log(table,sheet.records.length,"rows checked · max absolute residual",peak);
    rows+=sheet.records.length;
  }
}
assert.equal(rows,99394);
console.log("Verified",rows,"grouped rows from the native records and prediction files.");
