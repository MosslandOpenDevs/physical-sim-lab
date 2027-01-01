/* Fixed educational traces. No device, account or settlement interface. */
globalThis.ChargeMeter=(()=>{
  const cases=["complete","partial","mismatch","offline"];
  function record(id){
    if(!cases.includes(id))throw RangeError("case");
    const samples=Array.from({length:id==="complete"?6:3},(_,i)=>[360*i,60*i]);
    return {format:"mossland/charge-meter@1",station:"dock-07",job:"delivery-01",samples,
      claimedWh:id==="offline"?null:id==="partial"?120:300,closed:id!=="offline"};
  }
  function frame(trace,seconds){
    if(!Number.isFinite(seconds))throw RangeError("time");
    const end=trace.samples.at(-1)[0],time=Math.max(0,Math.min(end,Math.round(seconds)));
    const final=time===end,delivered=time/6,stored=delivered*.9;
    const claim=final?trace.claimedWh:null;
    return {end,time,final,delivered,stored,battery:180+stored,loss:delivered*.1,
      claim,gap:claim===null?null:claim-delivered,cost:delivered*.004,
      state:!final?"connected":!trace.closed?"unknown":"disconnected"};
  }
  return {cases,record,frame};
})();
