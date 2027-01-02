"use strict";
(()=>{
const {cases,input,replay,end}=Relay;
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const langs=["en","ko","ja"];
let lang=document.documentElement.lang;
if(!langs.includes(lang))lang="en";
let id=cases.includes(params.get("case"))?params.get("case"):"normal";
let events=input(id),now=end,running=false,raf,start;
let light=document.documentElement.dataset.theme==="light";
const reduced=matchMedia("(prefers-reduced-motion:reduce)");
const words={
 physical:["In the simulation","모의 장면 속 위치","シミュレーション上の位置"],
 confirmed:["Verified custody","기록으로 확인한 보유처","記録で確認できる保有先"],
 unknown:["Unknown","확인 불가","不明"],
 risk:["A repeat dispatch to the last holder could duplicate the job.","마지막 보유처에 다시 지시하면 작업이 중복될 수 있습니다.","直前の保有先への再指示は重複作業になるおそれがあります。"],
 safe:["Scene and verified records agree.","장면과 확인 기록이 일치합니다.","映像と確認記録が一致しています。"],
 transit:["Handoff in progress. Wait for receipt.","인계 중입니다. 수신 확인을 기다립니다.","引き渡し中です。受領確認を待ちます。"],
 window:["Possible duplicate dispatch","중복 지시 가능 구간","重複指示の可能性"],

 title:["One parcel. Which robots earned their fee?","소포 한 개를 옮긴 세 로봇, 누구에게 지급할까요?","荷物は一つ。どのロボットまで支払える？"],
 lead:["Pick a case and replay. Select a leg to check both handoff records.","사례를 고르고 다시 재생해 보세요. 구간을 누르면 보낸 기록과 받은 기록을 대조할 수 있습니다.","ケースを選んで再生し、区間を押して引き渡しと受け取りの記録を照合します。"],
 normal:["All confirmed","정상 인계","全区間確認"],missing:["Missing receipt","수신 누락","受領記録なし"],wrong:["Wrong parcel","소포 ID 오류","荷物ID違い"],duplicate:["Duplicate receipt","중복 수신","二重受領"],late:["Late receipt","늦은 확인","受領報告の遅れ"],
 lang:["Language","언어","言語"],light:["Light","라이트","ライト"],dark:["Dark","다크","ダーク"],
 play:["▶ Play","▶ 재생","▶ 再生"],pause:["Ⅱ Pause","Ⅱ 정지","Ⅱ 停止"],again:["↻ Replay","↻ 다시 재생","↻ 再生"],end:["End","끝","最後"],
 sum:["Simulated total","누적 모의 지급액","模擬支払額"],proof:["Handoff evidence","구간별 인계 기록","引き渡し記録"],
 time:["Replay time","재생 시각","再生時刻"],send:["Sent","발송","引渡"],receive:["Received","수신","受領"],logged:["logged","기록","記録"],
 verified:["Verified","확인 완료","確認済み"],pending:["Awaiting receipt","수신 대기","受領待ち"],waiting:["Waiting","대기","待機中"],
 blocked:["Earlier leg on hold","앞 구간 보류","前区間が保留"],ignored:["Duplicate skipped","중복 제외","重複を除外"],
 moving:["In transit","이동 중","搬送中"],transfer:["Handoff","인계 중","引き渡し中"],arrived:["At destination","도착","到着"],
 download:["Export snapshot · JSON","현재 기록 저장 · JSON","現在の記録を保存 · JSON"],
 note_normal:["Each fee needs matching send and receive records in route order. D4 is the delivery bay.","보낸 쪽과 받은 쪽의 기록이 순서대로 맞아야 지급합니다. D4는 최종 배송대입니다.","引き渡しと受領が順番に一致した区間に支払います。D4は配送先です。"],
 note_missing:["R3 never reports receiving the parcel. Delivery at D4 alone cannot verify the missing link.","R3의 수신 기록이 없습니다. D4에 도착했어도 앞 구간을 확인할 수 없어 지급을 보류합니다.","R3の受領記録がなく、D4への到着だけでは前区間を確認できないため保留します。"],
 note_wrong:["R3 reports PX-71 instead of PX-17. The last two fees stay on hold.","R3가 PX-17 대신 PX-71을 받았다고 기록했습니다. 두 번째 구간부터 지급을 보류합니다.","R3の受領記録がPX-17ではなくPX-71のため、第2区間から保留します。"],
 note_duplicate:["The same 14 s receipt arrives again at 16 s. It earns no second fee.","14초에 확인한 기록이 16초에 다시 들어왔습니다. 같은 인계에는 한 번만 지급합니다.","14秒の受領記録が16秒に再送されました。同じ引き渡しへの支払いは一度だけです。"],
 note_late:["R3 received at 14 s but reported at 24 s. Both pending fees become eligible together.","R3는 14초에 받았지만 24초에야 보고했습니다. 앞뒤 순서가 맞아 보류된 두 구간이 함께 풀립니다.","R3は14秒で受け取り、24秒で報告しました。順序を確認できたため2区間の保留が同時に解除されます。"],
 interim:["The animation illustrates movement. Only records logged so far count. Select End for the final check.","화면은 소포의 이동을 보여 줍니다. 현재까지 들어온 기록만 대조하며, 끝을 누르면 최종 결과가 보입니다.","映像は荷物の動きを示します。現時点の記録だけを照合します。最後を押すと結果を確認できます。"],
 scope:["Synthetic warehouse · 0.120 / 0.180 / 0.150 simulated MOC per leg. Time in seconds. No transfers or device control.","합성 물류 실험 · 구간별 모의 지급액 0.120 / 0.180 / 0.150 MOC · 시간 단위는 초입니다. 실제 송금이나 장비 제어는 하지 않습니다.","架空の物流実験 · 各区間の模擬支払額は0.120 / 0.180 / 0.150 MOC。時間単位は秒。送金や機器制御は行いません。"]
};
const t=k=>words[k][langs.indexOf(lang)];
const money=n=>(n/1000).toFixed(3)+" MOC";
const clip=x=>Math.min(1,Math.max(0,x));
function scene(){
  const s=reduced.matches&&running?Math.floor(now/7)*7+(now%7>=6?6.5:0):now;
  const points=[[65,163],[315,238],[511,190]],ends=[[215,238],[411,190],[561,215]];
  const pos=points.map(([x,y],i)=>{
    const k=clip((s-i*7)/6);
    const p=[x+(ends[i][0]-x)*k,y+(ends[i][1]-y)*k];
    $("r"+i).setAttribute("transform","translate("+p.join(" ")+")");
    return p;
  });
  pos.push([661,265]);
  const leg=Math.min(3,Math.floor(s/7)),u=clip(s-leg*7-6);
  const [x,y]=pos[leg];
  $("package").setAttribute("transform","translate("+(x+100*u)+" "+(y-27+(leg===2?50*u:0)-38*Math.sin(Math.PI*u))+")");
  const lengths=[168,107,56],before=[0,268,475,643];
  const distance=before[leg]+(leg===3?0:lengths[leg]*clip((s-leg*7)/6)+(leg===2?112:100)*u);
  $("trail").setAttribute("stroke-dasharray",(600*distance/643)+" 601");
  $("handoff").setAttribute("cx",x+50);
  $("handoff").setAttribute("cy",y-20);
  $("handoff").style.display=leg<3&&s-leg*7>=6?"":"none";
  $("activity").textContent=leg===3?"D4 · "+t("arrived"):"R"+(leg+1)+" · "+t(u||s-leg*7===6?"transfer":"moving");
  $("alt").textContent="PX-17 · "+$("activity").textContent;
}
function plot(result){
  const node=$("plot"),w=node.clientWidth,h=node.clientHeight;
  const x=n=>44+(w-60)*n/end,y=n=>h-23-(h-36)*n/450;
  const label=(a,b,v)=>'<text x="'+a+'" y="'+b+'">'+v+'</text>';
  let out="",d="M44 "+y(0);
  for(const n of [0,120,300,450])out+='<path stroke="var(--line)" d="M44 '+y(n)+'H'+x(end)+'"/>'+label(20,y(n)+4,(n/1000).toFixed(2));
  for(const n of [0,7,14,21,25])out+=label(x(n),h-5,n+"s");
  let sum=0;
  for(const [index,l] of result.legs.entries())if(l.amount){
    sum+=l.amount;
    if(result.legs[index+1]?.verifiedAt===l.verifiedAt)continue;
    d+="H"+x(l.verifiedAt)+"V"+y(sum);
    out+='<circle fill="var(--green)" cx="'+x(l.verifiedAt)+'" cy="'+y(sum)+'" r="4"/>';
  }
  node.innerHTML=out+'<path fill="none" stroke="var(--green)" stroke-width="3" d="'+d+'H'+x(now)+'"/><path stroke="var(--warn)" stroke-dasharray="3 3" d="M'+x(now)+' 5V'+y(0)+'"/>';
  node.setAttribute("aria-label",t("sum")+" "+money(sum));
}
function timeline(){
  const track=$("track");
  track.replaceChildren();
  // Evaluate each boundary with only the records available at that second.
  const frames=Array.from({length:end+1},(_,i)=>Relay.custody(replay(events,i)));
  for(const key of ["physical","confirmed"]){
    const lane=document.createElement("div");
    for(let i=0;i<end;){
      let j=i+1;
      while(j<end&&frames[j][key]===frames[i][key]&&
        (key==="physical"||frames[j].risk===frames[i].risk))j++;
      const part=document.createElement("span");
      part.style.gridColumn=(i+1)+" / "+(j+1);
      part.textContent=frames[i][key]||"?";
      if(key==="confirmed"&&frames[i].risk)part.className="risk";
      lane.append(part);
      i=j;
    }
    track.append(lane);
  }
  const axis=document.createElement("div");
  axis.className="axis";
  for(const sec of [0,7,14,21,25]){
    const tick=document.createElement("small");
    tick.textContent=sec+"s";
    tick.style.left=sec*4+"%";
    axis.append(tick);
  }
  track.append(axis);
  const risk=frames.findIndex(f=>f.risk);
  const clear=frames.findIndex((f,i)=>i>risk&&!f.risk);
  const at=risk<0?[6,7,14,21]:[13,14,21,clear<0?end:clear];
  for(const sec of at){
    const button=document.createElement("button");
    button.textContent=sec+" s";
    button.onclick=()=>stop(sec);
    track.append(button);
  }
  $("windowLabel").textContent=risk<0?"":t("window")+" · "+risk+"–"+(clear<0?end+"+":clear)+" s";
}
function show(time){
  now=Math.max(0,Math.min(end,Math.round(time*10)/10));
  const r=replay(events,now);
  const state=Relay.custody(r);
  $("actual").textContent=state.physical==="→"?t("transfer"):state.physical;
  $("holder").textContent=state.confirmed||t("unknown");
  $("warning").textContent=state.risk?state.last+" · "+t("risk"):t(state.confirmed?"safe":"transit");
  $("warning").classList.toggle("risk",state.risk);
  $("track").style.setProperty("--cursor",now/end*100+"%");
  $("time").value=now;
  $("clock").textContent=now.toFixed(1)+" s";
  $("play").textContent=t(running?"pause":now===end?"again":"play");
  $("total").textContent=money(r.total);
  const count="✓ "+r.legs.filter(l=>l.amount).length+" / 3";
  if($("count").textContent!==count)$("count").textContent=count;
  const focus=r.legs[1];
  $("focus").textContent="R2 → R3 · "+t(focus.duplicates?"ignored":focus.status);
  $("focus").classList.toggle("hold",["missing","wrong"].includes(focus.status));
  $("jump").textContent=id==="late"?"14 → 24 s":id==="duplicate"?"14 → 16 s":"↦ 14 s";
  $("note").textContent=t(now===end?"note_"+id:"interim");
  for(const l of r.legs){
    const node=$("leg"+l.leg);
    const hold=!["waiting","pending","verified"].includes(l.status);
    const row=(key,e)=>t(key)+" · "+(e?e.parcel+" / "+e.observed+" s"+(e.logged!==e.observed?" · "+t("logged")+" "+e.logged+" s":""):"—");
    node.className=hold?"hold":"";
    node.setAttribute("aria-current",String(now>=7*l.leg-1&&now<=7*l.leg));
    node.innerHTML='<div class="line"><b>0'+l.leg+' · '+l.from+' → '+l.to+'</b><b>'+money(l.amount)+'</b></div><small>'+row("send",l.send)+'</small><small>'+row("receive",l.ack)+'</small><strong>'+(hold?"Ⅱ ":l.amount?"✓ ":"… ")+t(l.duplicates?"ignored":l.status)+(l.amount?" · "+l.verifiedAt+" s":"")+'</strong>';
  }
  scene();plot(r);
}
function stop(time){running=false;cancelAnimationFrame(raf);show(time);}
function animate(stamp){
  const time=(stamp-start)/500;
  if(time>=end)return stop(end);
  if(Math.round(time*10)!==Math.round(now*10))show(time);
  raf=requestAnimationFrame(animate);
}
function labels(){
  document.documentElement.lang=lang;
  document.documentElement.classList.toggle("light",light);
  document.title=t("title")+" · Mossland";
  $("time").ariaLabel=t("time");
  $("end").textContent=t("end");
  document.querySelectorAll("[data-t]").forEach(n=>n.textContent=t(n.dataset.t));
  cases.forEach(k=>{$(k).textContent=t(k);$(k).setAttribute("aria-pressed",String(k===id));});
  timeline();
  show(now);
}
for(const key of cases){
  const node=document.createElement("button");
  node.id=key;
  node.onclick=()=>{id=key;events=input(id);stop(end);labels();};
  $("cases").append(node);
}
for(let i=1;i<=3;i++){
  const node=document.createElement("button");
  node.id="leg"+i;
  node.onclick=()=>stop(7*i);
  $("legs").append(node);
}
$("play").onclick=()=>{
  if(running)return stop(now);
  running=true;
  show(now===end?0:now);
  start=performance.now()-now*500;
  raf=requestAnimationFrame(animate);
};
$("time").oninput=e=>stop(+e.target.value);
$("end").onclick=()=>stop(end);
$("jump").onclick=()=>stop(now===14&&id==="late"?24:now===14&&id==="duplicate"?16:14);
$("plot").onclick=e=>{
  const rect=e.currentTarget.getBoundingClientRect();
  stop((e.clientX-rect.left-44)/(rect.width-60)*end);
};
$("download").onclick=()=>{
  stop(now);
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(replay(events,now),null,2)],{type:"application/json"}));
  a.download="relay-"+id+"-"+now+".json";
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
new ResizeObserver(()=>plot(replay(events,now))).observe($("plot"));
labels();
window.addEventListener("moss:display",()=>{
  lang=document.documentElement.lang;
  light=document.documentElement.dataset.theme==="light";
  labels();
});
})();
