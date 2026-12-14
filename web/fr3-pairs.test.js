import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readTrials,classify} from "./public/lab/feedback/data.js";
import {directionalPairs,pairCsv,setPair} from "./public/lab/pairs.js";
import {createSocket,duration} from "./public/robots/socket/model.js";

const file=name=>readFileSync(new URL("./public/"+name,import.meta.url));
const trials=JSON.parse(file("lab/study.json")).rows.concat(
  readTrials(String(file("lab/feedback/continuous.csv"))).map(row=>({...row,state:classify(row)}))
);
const slice=directionalPairs(trials,"Direct",20);

test("All nine signed slices exclude zero and separate failure categories from seating",()=>{
  for(const controller of ["Direct","Search","Continuous"]){
    const different=[];
    for(const timeMs of [10,20,30]){
      const pairs=directionalPairs(trials,controller,timeMs);
      assert.equal(pairs.length,50);
      assert.equal(pairs.filter(row=>row.seatChanged).length,0);
      different.push(pairs.filter(row=>row.different).length);
      assert.deepEqual(pairs.map(({a,b},i)=>a.offset===-b.offset&&b.offset===(i+1)/10),Array(50).fill(true));
      assert.equal(pairs.filter(({a,b})=>a.attempt!==b.attempt).length,controller==="Direct"?0:31);
    }
    assert.deepEqual(different,controller==="Direct"?[2,4,7]:[0,0,0]);
  }
  assert.throws(()=>directionalPairs(trials.slice(1),"Direct",10));
  assert.throws(()=>directionalPairs([...trials,trials[0]],"Direct",10));
});

test("Signed CSV retains both original rows and signed B minus A differences",()=>{
  const [header,...rows]=pairCsv(slice).trim().split("\r\n").map(line=>line.split(","));
  assert.equal(rows.length,50);
  assert.equal(new Set(header).size,header.length);
  for(const [i,fields] of rows.entries()){
    assert.equal(fields.length,header.length);
    const row=Object.fromEntries(header.map((name,i)=>[name,fields[i]]));
    assert.equal(row.a_state,slice[i].a.state);
    assert.equal(row.b_state,slice[i].b.state);
    assert.equal(Number(row.bMinusA_depthMm),Number(row.b_depthMm)-Number(row.a_depthMm));
    assert.equal(Number(row.bMinusA_peakN),Number(row.b_peakN)-Number(row.a_peakN));
    assert.equal(Number(row.magnitudeMm),(i+1)/10);
  }
});

test("Linked controls keep a negative first condition and reject the center and invalid magnitudes",()=>{
  const settings=[{timeMs:10,controller:"Search",offset:-2},{timeMs:20,controller:"Direct",offset:3.3}];
  assert.ok(setPair(settings,settings[0],-3.2));
  assert.deepEqual(settings,[{timeMs:10,controller:"Search",offset:-3.2},{timeMs:10,controller:"Search",offset:3.2}]);
  for(const value of [0,NaN,-6,Infinity])assert.equal(setPair(settings,settings[1],value),false);
  assert.equal(settings[0].offset,-3.2);
});

test("Opposite offsets replay the recorded outcomes, independent peak times and retry counts",async()=>{
  const bytes=file("robots/assets/fr3-socket.mjb");
  const cases=[slice[31],slice[32],directionalPairs(trials,"Direct",10)[26],directionalPairs(trials,"Direct",30)[32],
    directionalPairs(trials,"Continuous",20)[19],directionalPairs(trials,"Search",20)[19]];
  assert.deepEqual([slice[31].a,slice[31].b,slice[32].a,slice[32].b].map(r=>r.state),
    ["Partial","Outside tolerance","Blocked","Blocked"]);
  for(const {a,b} of cases)for(const r of [a,b]){
    const run=await createSocket(bytes,r.offset,{timeMs:r.timeMs,record:true,
      search:r.controller!=="Direct",continuous:r.controller==="Continuous"});
    try{
      run.advanceTo(duration);
      const end=run.metrics();
      assert.equal(end.seated,r.state==="Seated");
      assert.equal(end.attempt,r.attempt);
      assert.ok(Math.abs(end.depth*1000-r.depthMm)<1e-6);
      assert.ok(Math.abs(end.peak-r.peakN)<1e-6);
      if(r.peakTime!==undefined)assert.equal(end.peakTime,r.peakTime);
    }finally{run.dispose();}
  }
});
