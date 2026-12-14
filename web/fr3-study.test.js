import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createSocket,duration} from "./public/robots/socket/model.js";

const file=name=>readFile(new URL("./public/"+name,import.meta.url));
const bytes=await file("robots/assets/fr3-socket.mjb");
const report=JSON.parse(await file("lab/study.json"));
const {rows}=report;

test("The CSV and JSON cover the same signed offset pairs and model",async()=>{
  assert.equal(report.modelSha256,createHash("sha256").update(bytes).digest("hex"));
  assert.equal(report.duration,duration);
  const csv=String(await file("lab/study.csv")).trim().split("\n");
  assert.equal(csv.shift(),Object.keys(rows[0]).join(","));
  assert.deepEqual(csv,rows.map(row=>Object.values(row).join(",")));
  assert.equal(rows.length,606);
  let higher=0;
  for(let i=0;i<rows.length;i+=2){
    const [direct,search]=rows.slice(i,i+2);
    for(const row of [direct,search]){
      assert.equal(row.timeMs,10*(1+Math.floor(i/202)));
      assert.equal(row.offset,((i/2)%101-50)/10);
      assert.equal(row.state==="Seated",row.depthMm>=24&&row.lateralMm<=2);
    }
    assert.equal(direct.controller,"Direct");
    assert.equal(search.controller,"Search");
    if(search.peakN>direct.peakN+.001) higher++;
  }
  assert.equal(higher,23);
  assert.equal(rows.filter(r=>r.controller==="Direct"&&r.state==="Seated").length,123);
  assert.equal(rows.filter(r=>r.controller==="Search"&&r.state==="Seated").length,303);
});

for(const [timeMs,offset] of [[10,-5],[20,-3.2],[20,0],[20,1],[20,2.1],[20,3],[20,3.2],[20,3.3],[20,5],[30,4.1]]){
  test("Replay and exported trials agree at "+offset+" mm / "+timeMs+" ms",async()=>{
    for(const sample of rows.filter(r=>r.offset===offset&&r.timeMs===timeMs)){
      const run=await createSocket(bytes,offset,{timeMs,record:true,search:sample.controller==="Search"});
      try{
        run.advanceTo(duration);
        const final=run.metrics();
        assert.equal(run.trace.length,2001);
        assert.equal(final.seated,sample.state==="Seated");
        assert.equal(final.attempt,sample.attempt);
        assert.equal(final.contactTime,sample.contactTime);
        assert.equal(final.peakTime,sample.peakTime);
        assert.ok(Math.abs(final.peak-sample.peakN)<1e-6);
        assert.ok(Math.abs(final.depth*1000-sample.depthMm)<1e-6);
        assert.ok(Math.abs(final.lateral*1000-sample.lateralMm)<1e-6);
        assert.equal(run.trace.find(frame=>frame.load>.05)?.time??null,final.contactTime);
        assert.equal(Math.max(...run.trace.map(frame=>frame.load)),final.peak);
        run.showFrame(0);
        assert.deepEqual(run.metrics(),final);
        run.reset();
        assert.equal(run.trace.length,1);
        assert.equal(run.metrics().contactTime,null);
      }finally{run.dispose();}
    }
  });
}
