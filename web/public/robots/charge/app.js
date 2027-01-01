"use strict";
(()=>{
const $=id=>document.getElementById(id);
const {cases,record,frame}=ChargeMeter;
const params=new URLSearchParams(location.search);
const languages=["en","ko","ja"];
let lang=document.documentElement.lang;
if(!languages.includes(lang))lang="en";
let id=cases.includes(params.get("case"))?params.get("case"):"complete";
const words={
 title:["Does the bill match the meter?","충전대가 공급한 만큼만 청구했을까요?","請求量は充電器の電力量と一致する？"],
 back:["Compare the charge ↗","충전 청구 비교 ↗","充電の請求を比較 ↗"],
 language:["Language","언어","言語"],light:["Light","라이트","ライト"],dark:["Dark","다크","ダーク"],
 complete:["30 min · complete","30분 충전","30分充電"],partial:["12 min · partial","12분 부분 충전","12分で終了"],
 mismatch:["Overclaim","과다 청구","過大請求"],offline:["Signal lost","통신 끊김","通信断"],
 connected:["● Contact · 600 W","● 접점 연결 · 600 W","● 接続中 · 600 W"],
 disconnected:["○ Disconnected · 0 W","○ 접점 분리 · 0 W","○ 切断済み · 0 W"],
 unknown:["? Contact unknown","? 접점 상태 미상","? 接続状態不明"],
 meter:["Meter","계량값","電力量計"],stored:["Stored","저장량","蓄電量"],loss:["Loss","손실","損失"],
 review:["Claim check","청구량 비교","請求量の照合"],claim:["Claim","청구량","請求量"],gap:["Claim − meter","청구량 − 계량값","請求量 − 計量値"],
 price:["Meter × demo rate","계량값 기준 모의 금액","計量値での試算"],
 save:["Export last record · JSON","마지막 기록 저장 · JSON","最終記録を保存 · JSON"],
 play:["▶ Play","▶ 재생","▶ 再生"],pause:["Ⅱ Pause","Ⅱ 일시 정지","Ⅱ 一時停止"],replay:["↻ Replay","↻ 다시 재생","↻ 再生"],
 start:["Start","처음","開始時"],end:["Last","마지막","最終時点"],history:["Energy · Wh","누적 전력량 · Wh","積算電力量 · Wh"],battery:["Battery","배터리","電池"],
 pending:["In progress","충전 중","充電中"],match:["✓ Match","✓ 일치","✓ 一致"],excess:["! +180 Wh","! 180 Wh 초과","! 180 Wh 超過"],missing:["? Incomplete","? 미확정","? 未確定"],
 progress:["Interpolated replay. Jump to Last to compare the claim and export the record.","표본 사이를 계산해 재생합니다. 마지막을 누르면 청구량을 비교하고 기록을 저장할 수 있습니다.","標本間は補間表示です。最終時点で請求量を照合し、記録を保存できます。"],
 reason_complete:["300 Wh delivered. The battery gained 270 Wh. The remaining 30 Wh was lost during charging.","공급한 300 Wh 중 270 Wh가 배터리에 저장됐고 30 Wh는 충전 중 손실됐습니다.","供給した300 Whのうち270 Whが蓄電され、30 Whが充電時の損失です。"],
 reason_partial:["Charging stopped at 12 min. The claim covers only the 120 Wh delivered, including 12 Wh of loss.","12분에 충전을 마쳤습니다. 손실 12 Wh를 포함해 공급한 120 Wh만 청구했습니다.","12分で終了し、損失12 Whを含む供給分120 Whだけが請求されました。"],
 reason_mismatch:["Only 120 Wh was delivered. The 300 Wh claim exceeds the meter by 180 Wh (0.720 demo MOC).","120 Wh만 공급했는데 300 Wh가 청구됐습니다. 차이는 180 Wh로 모의 금액 0.720 MOC입니다.","供給量120 Whに対して請求は300 Wh。差は180 Whで、試算では0.720 MOCです。"],
 reason_offline:["Last signal at 12 min. The claim and closing record are missing. Later delivery is unknown.","12분에 통신이 끊겼습니다. 청구량과 종료 기록이 없어 이후 공급량은 알 수 없습니다.","12分で通信が途絶えました。請求量も終了記録もなく、その後の供給量は不明です。"],
 time:["Replay time","재생 시각","再生時刻"],
 limits:["Simulation only · 180 / 1,000 Wh initially · 600 W for up to 30 min · 90% stored · 0.004 demo MOC per metered Wh. Dots are six-minute readings. Lines interpolate. No payment or device control.",
 "모의실험 · 시작 배터리 180 / 1,000 Wh · 600 W로 최대 30분 · 저장 효율 90% · 계량 1 Wh당 모의 0.004 MOC. 점은 6분 간격의 기록이고 선은 그 사이를 계산한 값입니다. 실제 결제나 장비 제어는 하지 않습니다.",
 "模擬実験 · 初期残量180 / 1,000 Wh · 600 Wで最大30分 · 蓄電効率90% · 計量1 Whあたり仮の0.004 MOC。点は6分ごとの記録、線は補間値です。決済や機器操作は行いません。"]
};
const t=k=>words[k][languages.indexOf(lang)];
const wh=n=>n==null?"—":Number(n.toFixed(1))+" Wh";
const clock=n=>[Math.floor(n/60),n%60].map(i=>String(i).padStart(2,"0")).join(":");
let trace=record(id),f=frame(trace,1800),playing=false,raf=0,origin=0;
let light=document.documentElement.dataset.theme==="light";
function localize(){
  document.documentElement.lang=lang;
  document.documentElement.classList.toggle("light",light);
  document.title=t("title")+" · Mossland";
  $("back").textContent=t("back");
  $("back").href="https://mosslandopendevs.github.io/parallel-cities-oss/moc.html?scene=robot&case="+id+"&lang="+lang+"&theme="+(light?"light":"dark");
  $("seek").ariaLabel=t("time");
  document.querySelectorAll("[data-t]").forEach(n=>n.textContent=t(n.dataset.t));
  cases.forEach(key=>{
    $(key).textContent=t(key);
    $(key).setAttribute("aria-pressed",String(key===id));
  });
  render(f.time);
}
function chart(){
  const svg=$("chart"),w=svg.clientWidth,h=svg.clientHeight;
  if(w<100)return;
  const x=s=>36+s/1800*(w-64),y=v=>h-25-v/300*(h-42);
  const path=(a,b,c,d,color,dash="",width=1)=>'<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="var(--'+color+')" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>';
  const label=(a,b,str)=>'<text x="'+a+'" y="'+b+'">'+str+'</text>';
  let out="";
  for(const v of [0,100,200,300])out+=path(x(0),y(v),x(1800),y(v),"line")+label(14,y(v)+4,v);
  for(let i=0;i<=5;i++)out+=label(x(i*360),h-6,i*6+(i===5?" min":""));
  out+=path(x(0),5,x(f.time),5,"mint","",3);
  if(f.final)out+=path(x(f.time),5,x(1800),5,f.claim===null?"gold":"line","4 4",3);
  out+=path(x(0),y(0),x(f.time),y(f.delivered),"mint","",3);
  out+=path(x(0),5,x(f.time),5,"mint","",3);
  if(f.final)out+=path(x(f.time),5,x(1800),5,f.claim===null?"gold":"line","4 4",3);
  out+=path(x(0),y(0),x(f.time),y(f.stored),"blue","6 4",2.5);
  for(const [s,v] of trace.samples)if(s<=f.time)out+='<circle cx="'+x(s)+'" cy="'+y(v)+'" r="4" fill="var(--mint)"/>';
  out+=path(x(f.time),10,x(f.time),y(0),"muted","3 4");
  if(f.claim!==null){
    out+=path(x(f.end),y(f.delivered),x(f.end),y(f.claim),"gold","3 2",2);
    out+='<rect x="-7" y="-7" width="14" height="14" fill="none" stroke="var(--gold)" stroke-width="2" transform="translate('+x(f.end)+' '+y(f.claim)+') rotate(45)"/>';
  }
  svg.innerHTML=out;
  svg.setAttribute("aria-label",t("history")+" "+clock(f.time)+" · "+t("meter")+" "+wh(f.delivered)+" · "+t("stored")+" "+wh(f.stored)+" · "+t("claim")+" "+wh(f.claim));
}
function render(seconds){
  f=frame(trace,seconds);
  const status=!f.final?"pending":f.claim===null?"missing":f.gap?"excess":"match";
  const values={clock:clock(f.time)+" / "+clock(f.end),state:t(f.state),meterText:Number(f.delivered.toFixed(1)),
    soc:(f.battery/10).toFixed(1)+"%",lossText:wh(f.loss),meter:wh(f.delivered),stored:wh(f.stored),loss:wh(f.loss),
    total:wh(f.delivered),claimed:wh(f.claim),gap:(f.gap>0?"+":"")+wh(f.gap),cost:f.cost.toFixed(3)+" MOC",
    result:t(f.final?"reason_"+id:"progress"),badge:t(status),play:t(playing?"pause":f.final?"replay":"play"),
    battery:t("battery")+" "+wh(f.battery)+" / 1,000 Wh"};
  for(const [key,value] of Object.entries(values))if($(key).textContent!==String(value))$(key).textContent=value;
  $("meterText").setAttribute("font-size",String(values.meterText).length>4?14:17);
  $("scene").dataset.state=f.state;
  $("sceneTitle").textContent=values.state+" · "+values.battery;
  $("scene").classList.toggle("playing",playing);
  $("chargeFill").setAttribute("width",f.stored*.078);
  $("badge").className=f.final&&status!=="match"?"warn":"";
  $("save").disabled=!f.final;
  $("seek").max=f.end;
  $("seek").value=f.time;
  $("seek").setAttribute("aria-valuetext",clock(f.time));
  chart();
}
function stop(time){
  cancelAnimationFrame(raf);
  playing=false;
  render(time);
}
function animate(now){
  const next=Math.floor((now-origin)*.12);
  if(next>=f.end)return stop(f.end);
  if(next!==f.time)render(next);
  raf=requestAnimationFrame(animate);
}
$("play").onclick=()=>{
  if(playing)return stop(f.time);
  playing=true;
  render(f.final?0:f.time);
  origin=performance.now()-f.time/.12;
  raf=requestAnimationFrame(animate);
};
$("start").onclick=()=>stop(0);
$("end").onclick=()=>stop(f.end);
$("seek").oninput=e=>stop(+e.target.value);
$("chart").onclick=e=>{
  const rect=e.currentTarget.getBoundingClientRect();
  stop((e.clientX-rect.left-36)/(rect.width-64)*1800);
};
$("save").onclick=()=>{
  if(!f.final)return;
  const a=document.createElement("a");
  a.download="dock-07-"+id+".json";
  a.href=URL.createObjectURL(new Blob([JSON.stringify(trace)],{type:"application/json"}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
for(const key of cases){
  const button=document.createElement("button");
  button.id=key;
  button.onclick=()=>{
    stop(f.time);
    id=key;trace=record(id);f=frame(trace,1800);
    localize();
  };
  $("cases").append(button);
}
new ResizeObserver(chart).observe($("chart"));
localize();
window.addEventListener("moss:display",()=>{
  lang=document.documentElement.lang;
  light=document.documentElement.dataset.theme==="light";
  localize();
});
})();
