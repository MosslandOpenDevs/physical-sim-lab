import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("issue 03 joins every chart pair to its replay and source measurements",()=>{
  const read=path=>readFileSync(new URL("./public/"+path,import.meta.url));
  const files={
    "go2/reference.csv":"robots/landing-grid/data/reference.csv",
    "go2/example.csv":"robots/landing-grid/data/example.csv",
    "g1/predictions.csv":"robots/foothold/unseen/predictions.csv",
    "fr3/runs.csv":"lab/shapes/pilot/runs.csv"
  };
  const tables=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,read(v).toString().split(/\r?\n/)]));
  const line=source=>{
    const [file,n]=source.split(":");
    return tables[file][n-1].split(",");
  };
  const flags=read("robots/foothold/data/flags.bin");
  const counts={go2:0,g1:0,fr3:0},seen=new Set();
  for(const row of read("reports/03/index.csv").toString().trim().split("\n").slice(1)){
    const cells=row.split(",");
    assert.equal(cells.length,11);
    const [study,id,,a,b,,da,db,sa,sb,url]=cells;
    const u=new URL(url),q=u.searchParams;
    assert.equal(u.origin,"https://mosslandopendevs.github.io");
    assert(!seen.has(study+id));
    seen.add(study+id);
    counts[study]++;
    const left=line(sa);
    if(study==="go2"){
      assert.deepEqual([q.get("height"),q.get("roll"),a],left.slice(0,3));
      assert.equal(b,line(sb)[2]);
    }else if(study==="g1"){
      assert.equal(q.get("a"),id);
      assert.equal(left[1],id);
      assert.equal(+a,100*left[10]);
      const start=+sb.split(":")[1];
      const holds=flags.subarray(start,start+48).filter(x=>!x).length;
      assert.equal(+db,holds);
      assert.equal(+b,100*holds/48);
    }else{
      assert.equal(q.get("case"),id);
      const right=line(sb);
      assert.deepEqual([a,b,da,db],[left[11],right[11],left[21],right[21]]);
    }
  }
  assert.deepEqual(counts,{go2:780,g1:2584,fr3:12});
});
