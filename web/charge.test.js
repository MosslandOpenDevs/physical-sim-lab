import test from "node:test";
import assert from "node:assert/strict";
import "./public/robots/charge/meter.js";
const {record,frame}=globalThis.ChargeMeter;
for(const [id,claim,gap] of [["complete",300,0],["partial",120,0],["mismatch",300,180],["offline",null,null]]){
  test(id+" · exact contract, energy balance and finality",()=>{
    const r=record(id);
    const samples=[[0,0],[360,60],[720,120],[1080,180],[1440,240],[1800,300]].slice(0,id==="complete"?6:3);
    assert.deepEqual(r,{format:"mossland/charge-meter@1",station:"dock-07",job:"delivery-01",samples,claimedWh:claim,closed:claim!==null});
    const end=samples.at(-1)[0];
    for(let i=0;i<=end;i++){
      const a=frame(r,i);
      assert.ok(Math.abs(a.stored+a.loss-i/6)<1e-10);
      assert.equal(a.final,i===end);
      assert.equal(a.gap,a.final?gap:null);
      assert.equal(a.claim,a.final?claim:null);
    }
    assert.equal(frame(r,-1).battery,180);
    assert.equal(frame(r,2000).battery,id==="complete"?450:288);
    assert.equal(frame(r,end).cost,id==="complete"?1.2:.48);
    assert.equal(frame(r,end).state,id==="offline"?"unknown":"disconnected");
  });
}
test("invalid inputs",()=>{
  assert.throws(()=>record("invalid"));
  assert.throws(()=>frame(record("complete"),NaN));
});
