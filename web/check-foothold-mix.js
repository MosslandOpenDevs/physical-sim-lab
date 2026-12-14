// Compare the independently computed NumPy and JavaScript columns.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {json,asset,buffer,studyData as data} from "./foothold-files.js";
import {byDraw} from "./public/robots/foothold/mixture.js";

const path=process.argv[2];
assert.ok(path,"Pass JSON from scripts/g1_sensor_mix.py --output");
const table=json("registration.json");
const js=byDraw(data,table,buffer(asset("registration.bin",table.dataSha256)));
const py=JSON.parse(readFileSync(path,"utf8"));
assert.equal(Object.keys(js).length,486);
assert.deepEqual(Object.keys(js).sort(),Object.keys(py).sort());
let maxAbs=0,count=0;
for(const [name,values] of Object.entries(js)){
  assert.equal(values.length,48);
  assert.equal(py[name].length,48);
  values.forEach((value,i)=>{
    const difference=Math.abs(value-py[name][i]);
    assert.ok(difference<1e-12,name+" at draw "+i);
    maxAbs=Math.max(maxAbs,difference);count++;
  });
}
console.log(JSON.stringify({count,maxAbs}));
