// Offline verification against a local Pages build, with no network, database or npm packages.
// Input JSON supplies only an identifier and claims. Never open a submitted path or URL.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {existsSync,readFileSync,writeFileSync,statSync} from "node:fs";
import {resolve,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {collections,parseSheet,trialLink,validPath} from "./public/lab/data/library.js";
import {attach,linkedSheets} from "./public/lab/data/paired.js";
import {receipt,rowNumber} from "./public/lab/data/receipts.js";

const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
export function openIndex(directory){
  const site=resolve(directory);
  const base=resolve(site,"lab/data");
  function raw(path,expected){
    const file=resolve(base,path);
    assert.ok(file.startsWith(site+sep),"Invalid catalog path");
    const bytes=readFileSync(file);
    if(expected)assert.equal(sha(bytes),expected,"Checksum mismatch: "+path);
    return bytes;
  }
  const digest=raw("catalog.sha256").toString().trim().split("  ");
  assert.deepEqual(digest,[digest[0],"catalog.json"]);
  assert.match(digest[0],/^[a-f0-9]{64}$/);
  const catalog=JSON.parse(raw("catalog.json",digest[0]));
  assert.equal(catalog.schema,"mossland-lab-library-v1");
  const studies=new Map();
  for(const c of collections){
    const sample=catalog.studies[c.key];
    const metadata=JSON.parse(raw("metadata/"+c.key+".json",sample.metadata.sha256));
    const manifest=JSON.parse(raw(c.directory+"manifest.json",metadata.manifest.sha256));
    assert.equal(metadata.key,c.key);
    assert.deepEqual(sample.evidence,metadata.evidence);
    assert.deepEqual(sample.archive,metadata.archive);
    assert.equal(raw(c.directory+"SHA256SUMS").toString().split("  ")[0],sample.archive.sha256);
    assert.equal(metadata.artifacts.length,manifest.files.length);
    const files=new Map();
    for(const item of manifest.files){
      assert.ok(validPath(item.path));
      const included=metadata.artifacts.find(f=>f.path===item.path);
      assert.ok(included);
      for(const [key,v] of Object.entries(item))assert.deepEqual(included[key],v);
      if(item.rows)files.set(item.path,item);
    }
    studies.set(c.key,{c,metadata,files});
  }
  assert.equal(catalog.counts.studies,studies.size);
  return {site,catalog,studies,raw};
}

export function loadTable(index,study,file){
  const read=path=>{
    const item=study.files.get(path);
    assert.ok(item,"Unknown table");
    const bytes=index.raw(study.c.base+item.path,item.sha256);
    assert.equal(bytes.length,item.bytes);
    return parseSheet(bytes.toString(),item);
  };
  return attach(read(file),study.c,file,linkedSheets(study.c,file).map(read));
}

export async function verifyReceipt(index,data){
  assert.equal(data?.schema,"mossland-lab-row-v1","Unknown row reference format");
  const study=index.studies.get(data.collection);
  assert.ok(study,"Unknown collection");
  const file=study.files.get(data.table);
  assert.ok(file,"Unknown table");
  const n=rowNumber(data.dataRow,file.rows);
  assert.ok(n&&n===data.dataRow,"Invalid row number");
  assert.equal(data.tableSha256,file.sha256,"This file differs from the referenced version");
  const record=loadTable(index,study,file.path).records[n-1];
  const expected=await receipt(study.c,file,record);
  assert.deepEqual(data,expected,"The row, its values or its links do not match the build");
  return expected;
}

export async function verifyAll(index){
  const out={schema:"mossland-lab-examples-v1",examples:[]};
  let tables=0,total=0,linked=0;
  for(const study of index.studies.values()){
    const {metadata:meta,c,files}=study;
    const preview=meta.evidence;
    let n=0,views=0;
    for(const [path,file] of files){
      const sheet=loadTable(index,study,path);
      tables++;
      n+=sheet.records.length;
      for(const r of sheet.records){
        const href=trialLink(c,path,r);
        if(href)views++;
      }
      if(path!==preview.file)continue;
      assert.equal(file.sha256,preview.tableSha256);
      for(const item of preview.rows){
        const r=sheet.records[item.dataRow-1];
        assert.equal(r.row,item.dataRow);
        assert.equal(+r[preview.metric],item.value);
        const evidence=await receipt(c,file,r);
        assert.equal(evidence.library,item.view);
        assert.equal(evidence.lineSha256,item.lineSha256);
        assert.ok(evidence.replay);
        const redirect=new URL(evidence.replay);
        const base=new URL("https://mosslandopendevs.github.io/physical-sim-lab/");
        assert.equal(redirect.origin,base.origin);
        assert.ok(redirect.pathname.startsWith(base.pathname));
        assert.ok(existsSync(resolve(index.site,redirect.pathname.slice(base.pathname.length),"index.html")),"Missing replay");
        out.examples.push(evidence);
      }
    }
    assert.equal(n,meta.rows);
    assert.equal(views,meta.linkedRows);
    assert.equal(out.examples.filter(r=>r.collection===c.key).length,3);
    linked+=views;total+=n;
  }
  const {counts}=index.catalog;
  assert.deepEqual([tables,total,linked,out.examples.length],[counts.tables,counts.rows,counts.linkedRows,counts.examples]);
  console.log("Verified %d tables · %d CSV rows · %d linked rows · %d example hashes and destinations",
    tables,total,linked,out.examples.length);
  return out;
}

async function main(){
  const [directory,mode,path,...rest]=process.argv.slice(2);
  if(!directory||rest.length||(mode==="--row"?!path:path||mode&&mode!=="--write"))
    throw new Error("node web/verify-rows.js _site [--write | --row downloaded-reference.json]");
  const index=openIndex(directory);
  if(mode==="--row"){
    if(statSync(path).size>128*1024)throw new Error("Expected one JSON row reference");
    const result=await verifyReceipt(index,JSON.parse(readFileSync(path)));
    console.log("Verified %s %s row %d · %s",result.collection,result.table,result.dataRow,result.lineSha256);
  }else{
    const data=await verifyAll(index);
    const output=resolve(index.site,"lab/data/examples.json");
    const encoded=JSON.stringify(data,null,2)+"\n";
    if(mode==="--write")writeFileSync(output,encoded);
    else assert.equal(readFileSync(output,"utf8"),encoded,"Published examples differ");
  }
}
if(fileURLToPath(import.meta.url)===resolve(process.argv[1]))main().catch(e=>{
  console.error(e.message);process.exitCode=1;
});
