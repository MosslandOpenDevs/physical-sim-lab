// Pure replay of a synthetic custody log. Amounts are integer milli-MOC.
globalThis.Relay=(()=>{
  const cases=Object.freeze(["normal","missing","wrong","duplicate","late"]);
  const route=["R1","R2","R3","D4"],rates=[120,180,150],parcel="PX-17",end=25;
  function input(id){
    if(!cases.includes(id))throw RangeError("case");
    const events=[];
    for(let i=0;i<3;i++){
      const sent=6+7*i;
      const row={leg:i+1,from:route[i],to:route[i+1],parcel};
      events.push({...row,type:"send",observed:sent,logged:sent});
      if(i===1&&id==="missing")continue;
      const ack={...row,type:"receive",observed:sent+1,logged:sent+1};
      if(i===1&&id==="wrong")ack.parcel="PX-71";
      if(i===1&&id==="late")ack.logged=24;
      events.push(ack);
      if(i===1&&id==="duplicate")events.push({...ack,logged:16});
    }
    return events.sort((a,b)=>a.logged-b.logged);
  }
  function replay(events,time=end){
    if(!Number.isFinite(time)||time<0||time>end)throw RangeError("time");
    if(!Array.isArray(events)||events.some(e=>!e||![1,2,3].includes(e.leg)||
      !["send","receive"].includes(e.type)||!Number.isInteger(e.logged)||e.logged<0||e.logged>end))
      throw TypeError("event");
    const visible=events.filter(e=>e.logged<=time).sort((a,b)=>a.logged-b.logged);
    let prior=0,ready=0,total=0;
    const legs=rates.map((fee,i)=>{
      const rows=visible.filter(e=>e.leg===i+1);
      const sends=rows.filter(e=>e.type==="send"),acks=rows.filter(e=>e.type==="receive");
      const send=sends[0],ack=acks[0];
      const same=(e,first)=>e.observed===first.observed&&e.parcel===first.parcel&&
        e.from===first.from&&e.to===first.to;
      let status="verified";
      if(rows.some(e=>e.parcel!==parcel))status="wrong";
      else if(rows.some(e=>e.from!==route[i]||e.to!==route[i+1]))status="route";
      else if(sends.some(e=>!same(e,send))||acks.some(e=>!same(e,ack)))status="conflict";
      else if(rows.some(e=>!Number.isInteger(e.observed)||e.observed<0||e.observed>e.logged)||
        (ack&&(!send||send.observed>=ack.observed||send.logged>ack.logged))||
        (send&&prior!==null&&send.observed<=prior))status="order";
      else if(!send)status="waiting";
      else if(!ack)status=time>=7*(i+1)?"missing":"pending";
      else if(prior===null)status="blocked";
      const ok=status==="verified";
      prior=ok?ack.observed:null;
      ready=ok?Math.max(ready,ack.logged):null;
      const amount=ok?fee:0;
      total+=amount;
      return {leg:i+1,from:route[i],to:route[i+1],fee,send:send??null,ack:ack??null,
        duplicates:ok?acks.length-1:0,status,amount,verifiedAt:ready};
    });
    return {format:"mossland/relay-demo@1",parcel,time,unit:"simulated milli-MOC",events:visible,legs,total};
  }
  // Physical timing belongs to the synthetic scene, independently of the log.
  function custody(result){
    const {time,legs}=result;
    const physical=time>=21?"D4":time%7>=6?"→":route[Math.floor(time/7)];
    const next=legs.find(l=>l.status!=="verified");
    const last=next?next.from:"D4";
    const confirmed=next&&next.status!=="waiting"?null:last;
    return {physical,confirmed,last,risk:!confirmed&&time>=next.leg*7};
  }
  return Object.freeze({cases,input,replay,end,parcel,custody});
})();
