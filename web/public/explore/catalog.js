import {experiments} from "./experiments.js";

export const domains=["All","Robotics","Industry","Buildings","Fundamentals","Challenges"];
export const models=["Dynamics","Kinematics","Analytical","Rules"];
const ids=new Map(experiments.map(item=>[item.id,item]));
export function savedIds(value){
  return [...new Set((value||"").split(",").filter(id=>ids.has(id)))];
}
export function listLink(base,list){
  const link=new URL("./",base);
  link.searchParams.set("list",savedIds(list.join(",")).join(","));
  link.hash="catalog";
  return link;
}
// Index all three display languages. A shared search still works after a
// language change. NFKC also matches full-width Japanese letters and numbers.
const words=value=>value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const aliases={
  "go2-margins":"landing sensitivity quadruped margin threshold gap contacts rescore rerun 접촉 거리 실험 착지 재채점 간격 着地 隙間 マージン 再採点 接触",
  "go2-grid":"quad landing margin contact PD gains 접촉 착지 고관절 여유값 接触 着地 余裕 ゲイン マージン",
  "mjcf-wafer-transfer":"semiconductor cleanroom 반도체 클린룸 半導体 クリーンルーム",
  "mjcf-fixture-fit":"automotive assembly 조립 車体 組立",
  "mjcf-rack-cable":"AIDC server 서버 データセンター",
  "rack-cable-cutaway":"AIDC server 데이터센터 データセンター",
  "g1-balance":"walking gait 보행 歩行 humanoid 휴머노이드 ヒューマノイド",
  "g1-foothold":"ankle foot terrain landing 발목 지형 足首 地形",
  "g1-clocks":"ankle timing feedback support solver time step 발목 제어 주기 적분 지지 足首 制御 周期 刻み幅 支持",
  "fr3-wrist":"attention transformer 트랜스포머 トランスフォーマー",
  "fr3-shapes":"shape insertion peg hole generalization force torque joints wrist FINEST 탐색 형상 일반화 삽입 손목 소켓 마름모 평행사변형 안착 形状 力覚 ソケット 挿入 汎化 探索 手首",
  "fr3-step":"flow matching 플로 매칭 フローマッチング",
  "hvac-smoke-control":"fire smoke HVAC 공조 제연 화재 空調 排煙 火災",
  "vestibule-door":"door fan pressure 문 차압 ドア 差圧",
  "building-self-shadow":"HVAC solar radiation 일사량 냉방부하 日射 冷房負荷",
  "overhang-daylight":"HVAC sun solar 일사량 차양 日射 庇",
  "oscillator":"vibration spring sampling seismic 진동 스프링 표본 샘플링 지진 ばね サンプリング 地震",
  "parcel-dock":"parcel delivery 물류 택배 物流 宅配",
};
export function indexItems(messages={}){
  return new Map(experiments.map(item=>{
    const labels=[item.title,item.domain,item.description,item.method];
    if(item.challenge)labels.push("Challenge");
    if(!item.art)labels.push("MuJoCo Live MJCF");
    const model=item.title.startsWith("FR3")?"Franka 프랑카 フランカ":
      /^(G1|Go2)/.test(item.title)?"Unitree 유니트리 ユニツリー":"";
    const text=labels.flatMap(label=>[label,...(messages[label]||[])]);
    return [item.id,words([...text,model,aliases[item.id]].join(" "))];
  }));
}
export function choose(index,{domain,method,q,list}){
  const entries=list?list.map(id=>ids.get(id)).filter(Boolean):experiments;
  const terms=words(q).split(" ");
  return entries.filter(item=>
    (domain==="All"||item.domain===domain||domain==="Challenges"&&item.challenge)&&
    (!method||item.method===method)&&terms.every(word=>index.get(item.id).includes(word)));
}
export const protocols={
  "Go2 landing grid":["landing-grid","12 heights × 65 rolls","Hip, thigh and calf PD gains and offsets","Most recoveries, then shortest P90 time"],
  "Go2 landing":["landing","0.40 m drop at 8° roll","Hip, thigh and calf PD gains and offsets","Earliest sustained recovery for at least 0.40 s"],
  "G1 walking":["g1","8 s trial at 1.00 m/s","Six bilateral action scales and target offsets","Lowest speed RMSE among upright runs"],
  "FR3 column insertion":["fr3","121 sampled poses over 4 s","Joint 3 target and preparation fraction","Largest minimum clearance on successful routes"],
  "G1 low-grip recovery":["slip","Four courses, 8 s each","Speed ratio, hip scale and trigger position","Most clears, fewest falls, then fastest crossings"],
};
