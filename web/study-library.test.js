import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {matchFixtures,matchKeys,pairedCSV} from "./public/lab/data/split.js";
import {calibration,compare,decodeInput,dependencies} from "./public/lab/data/aggregates.js";
import {rowNumber,receipt} from "./public/lab/data/receipts.js";
import {collection,parseSheet} from "./public/lab/data/library.js";

const bytes=name=>readFileSync(new URL("./public/lab/"+name,import.meta.url));
const sha=b=>createHash("sha256").update(b).digest("hex");
const fixtures=key=>{
  const body=bytes(key+"/data/fixtures.csv").toString();
  const spec={rows:5184,columns:body.split("\n")[0].split(",")};
  return parseSheet(body,spec).records;
};

test("A row reference preserves every field, empty values and the original 1-based CSV identity",async()=>{
  const sheet=fixtures("probe");
  const raw=bytes("probe/data/fixtures.csv");
  const row=sheet.find(r=>!r.windowIndex);
  const item={path:"fixtures.csv",sha256:sha(raw),columns:String(raw).split("\n")[0].split(",")};
  const proof=await receipt(collection("probe"),item,row);
  assert.equal(proof.replay,null);
  assert.equal(proof.dataRow,row.row);
  assert.equal(proof.lineSha256,sha(String(raw).split("\n")[row.row]));
  assert.equal(proof.values[proof.columns.indexOf("windowIndex")],"");
  assert.deepEqual(proof.values,row.line.split(","));
  assert.ok(proof.library.endsWith("row="+row.row+"#record"));
  assert.ok(!proof.library.includes("lang="));
  for(const v of ["",0,-1,1.1,NaN,null,undefined,"02","2e0","2  ","3\n","9007199254740993",5185])
    assert.equal(rowNumber(v,5184),null);
  assert.equal(rowNumber("5184",5184),5184);
});

test("A source ID is insufficient to identify a physical fixture across protocols",()=>{
  const a=fixtures("probe"),b=fixtures("transfer");
  const counts=[];
  for(const key of Object.keys(matchKeys)){
    const data=matchFixtures(a,b,key);
    counts.push([data.pairs.length,data.different.length,data.cross.length,data.windows]);
    if(key==="xy"){
      const sample=data.cross[0];
      assert.equal(sample.a.id,sample.b.id);
      assert.equal(sample.a.id,"4625");
      assert.equal(sample.a.split,"validation");
      assert.equal(sample.b.split,"train");
      assert.equal(sample.a.timeMs,"10");
      assert.equal(sample.b.timeMs,"30");
      const exported=pairedCSV(data).trimEnd().split("\n");
      assert.equal(exported.length,5157);
      assert.equal(exported.filter(r=>r.endsWith(",false,false")).length,17);
    }
  }
  assert.deepEqual(counts,[[5156,236,17,5049],[5086,166,0,4981],[4920,0,0,4821]]);
  assert.throws(()=>matchFixtures(a,a.slice(0,1).concat(a),"xy"),/unique/);
  assert.throws(()=>matchFixtures(a,[{...b[0],dxMm:""}],"xy"),/Missing/);
  assert.throws(()=>matchFixtures(a,b,"id"),/Unknown/);
  assert.throws(()=>matchFixtures(a,b,"__proto__"),/Unknown/);
});

test("Brier scores use the 48 labels at each site, AUC handles ties, calibration bins include 1",()=>{
  const tied=calibration([.5,.5],[48,0]);
  assert.equal(tied.auc,.5);assert.equal(tied.brier,.25);assert.equal(tied.ece,0);
  assert.equal(tied.site,0);
  assert.equal(calibration([.5],[24]).brier,.25);
  const perfect=calibration([1,0],[48,0]);
  assert.equal(perfect.auc,1);assert.equal(perfect.brier,0);assert.equal(perfect.ece,0);
  const inverted=calibration([0,1],[48,0]);
  assert.equal(inverted.auc,0);assert.equal(inverted.ece,1);
  assert.throws(()=>calibration([1.01],[48]));
});

test("A recalculation requires all inputs, rejects a malformed binary and flags a missing zero",()=>{
  assert.throws(()=>decodeInput("flags.bin",new Uint8Array(3)));
  assert.throws(()=>decodeInput("windows.bin.gz",new Uint8Array(4)));
  assert.throws(()=>decodeInput("predictions.bin",new Uint8Array(3)));
  const input=dependencies("clocks","switches.csv",{a:"2",b:"1"});
  assert.ok(input.includes("windows.bin.gz"));
  assert.ok(input.includes("physics-1000-feedback-2000.bin"));
  assert.ok(input.includes("physics-1000-feedback-1000.bin"));
  assert.ok(!dependencies("clocks","pairs.csv",{a:"2",b:"1"}).includes("windows.bin.gz"));
  assert.deepEqual(dependencies("shapes","data/runs.csv",{}),[]);
  const raw={rate:"0.534",missing:"",same:"left"};
  const expected={rate:.534+1e-16,missing:0,same:"left"};
  assert.deepEqual(compare(raw,expected,Object.keys(raw)).errors.map(v=>v.field),["missing"]);
  assert.equal(compare({...raw,rate:"0.535"},expected,Object.keys(raw)).errors.length,2);
});
