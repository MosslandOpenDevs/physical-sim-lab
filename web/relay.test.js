import test from "node:test";
import assert from "node:assert/strict";
import "./public/robots/relay/model.js";
const {input,replay}=globalThis.Relay;
for(const [id,at14,at21,final] of [["normal",300,450,450],["missing",120,120,120],
  ["wrong",120,120,120],["duplicate",300,450,450],["late",120,120,450]]){
  test(id+" · ordered evidence and export replay",()=>{
    const events=input(id),copy=structuredClone(events);
    for(const [sec,n] of [[0,0],[6,0],[7,120],[14,at14],[21,at21],[25,final]]){
      const data=replay(events,sec);
      assert.equal(data.total,n);
      assert.ok(data.events.every(e=>e.logged<=sec));
      assert.deepEqual(replay(JSON.parse(JSON.stringify(data.events)),sec),data);
    }
    assert.deepEqual(replay(events).legs.map(l=>l.amount),final===450?[120,180,150]:[120,0,0]);
    assert.deepEqual(events,copy);
  });
}
test("no early credit, late release, duplicate suppression",()=>{
  const events=input("late");
  assert.equal(replay(events,23.9).total,120);
  assert.deepEqual(replay(events,24).legs.map(x=>x.verifiedAt),[7,24,24]);
  assert.equal(replay(input("duplicate"),16).legs[1].duplicates,1);
  assert.equal(replay(input("missing")).legs[2].status,"blocked");
  assert.equal(replay(input("wrong")).legs[1].status,"wrong");
});
test("fail closed on out-of-order, wrong recipient, missing sender or conflicting copies",()=>{
  for(const patch of [{observed:7},{observed:14},{to:"D4"},{parcel:"PX-71"}]){
    const e=input("normal");
    Object.assign(e[2],patch);
    assert.equal(replay(e).total,120);
  }
  const e=input("normal");
  e.splice(2,1);
  assert.equal(replay(e).total,120);
  const copies=input("duplicate");
  copies[4].observed=15;
  assert.equal(replay(copies).legs[1].status,"conflict");
  assert.throws(()=>replay(e,NaN));
  assert.throws(()=>input("other"));
});
test("custody requires contiguous proof, even after arrival",()=>{
  const state=(id,time)=>Relay.custody(replay(input(id),time));
  assert.deepEqual(state("late",13),{physical:"→",confirmed:null,last:"R2",risk:false});
  for(const id of ["missing","wrong","late"]){
    assert.deepEqual(state(id,14),{physical:"R3",confirmed:null,last:"R2",risk:true});
    assert.equal(state(id,21).physical,"D4");
    assert.equal(state(id,23.9).confirmed,null);
  }
  assert.equal(state("late",24).confirmed,"D4");
  assert.equal(state("missing",25).risk,true);
  assert.equal(state("duplicate",16).confirmed,"R3");
});
