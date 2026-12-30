import {names,keys,readPredictions,scores} from "./scores.js";
import {terrainName,summary,flag,angles,code,outcomes} from "../protocol.js";
import {tr,percent} from "../plots.js";
import {opening} from "../state.js";

const get=id=>document.getElementById(id);
const l=(en,ko,ja)=>({ko,ja}[document.documentElement.lang]||en);
const number=x=>x.toFixed(4);
const label=k=>k==="linear"?tr("Logistic regression"):k==="prior"?tr("Training average"):
  k==="coverage"?tr("Near-level samples"):"MLP · "+k.slice(3);

export async function unseen(data,read,choose){
  const [res,meta]=await Promise.all([fetch("unseen/predictions.csv"),fetch("unseen/folds.json").then(r=>r.json())]);
  if(!res.ok)throw Error("Missing predictions");
  const bytes=await res.arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  if(digest!==meta.predictions||data.digest("flags.bin")!==meta.hashes["flags.bin"])throw Error("Holdout data mismatch");
  const {rows}=readPredictions(new TextDecoder().decode(bytes));
  for(const r of rows){
    const p=data.positions[r.id];
    if(p.terrain!==r.fold||p.yaw!==r.yaw||summary(data,2000,3,r.id)[0]!==r.holds)
      throw Error("Incorrect held-out outcome");
  }
  const first=read();
  let site=Math.max(4,first.a),seed=first.seed,balanced=first.weight==="family";
  const host=get("unseen");
  const group=name=>rows.filter(r=>r.family===name);
  const key=()=>"mlp"+seed;
  function select(id){
    site=id;
    const r=rows[id-4];
    const candidates=group(r.fold).filter(v=>v.yaw===r.yaw);
    const dist=v=>Math.hypot(v.x-r.x,v.y-r.y);
    const other=candidates.sort((a,b)=>Math.abs(b.holds-r.holds)-Math.abs(a.holds-r.holds)||dist(a)-dist(b))[0];
    const draw=Array.from({length:48},(_,i)=>i).find(i=>
      (flag(data,2000,3,id,i)===0)!==(flag(data,2000,3,other.id,i)===0))??0;
    choose({...opening,weight:read().weight,a:id,b:other.id,d:draw,seed,ms:600},false);
    render();
  }
  function render(){
    const r=rows[site-4],family=group(r.fold),k=key();
    const tiles=family.filter(v=>v.yaw===r.yaw);
    const g=data.terrains[r.fold],cols=Math.max(g.x.length,g.x.length===1?g.y.length:1);
    const context=read();
    const draws=Array.from({length:48},(_,i)=>{
      const result=code(flag(data,2000,3,site,i));
      return `<button data-us-draw="${i}" data-verdict="${result}" aria-pressed="${context.a===site&&context.d===i}" title="${i+1} · ${tr(outcomes[result])}" aria-label="${i+1} · ${tr(outcomes[result])}">${i+1}</button>`;
    }).join("");
    const paired=context.a===site&&context.mode==="sites"&&context.k===3&&context.us===2000;
    document.querySelectorAll(".holdoutRate").forEach((link,i)=>{
      const row=rows[(i?context.b:context.a)-4];
      link.hidden=!paired||!row;
      if(!link.hidden)link.textContent=l("Unseen terrain","학습에 쓰지 않은 지형","未知の地形")+" · MLP "+seed+" → "+percent(row[k]);
    });
    const buttons=names.map(name=>`<button data-family="${name}" aria-pressed="${name===r.fold}">${tr(terrainName[name])} <small>${group(name).length}</small></button>`).join("");
    const metrics=(scope,weighted)=>keys.filter(m=>!m.startsWith("mlp")||m===k).map(m=>{
      const s=scores(scope,m,weighted);
      return `<div class="usStat"><span>${label(m)}</span><strong>${number(s.brier)}</strong><span>${number(s.ece)}</span></div>`;
    }).join("");
    const cells=tiles.map(v=>{
      const d=v[k]-v.rate;
      return `<button data-site="${v.id}" aria-pressed="${v.id===site}" title="#${v.id} · ${percent(v[k])} / ${v.holds}⁄48" aria-label="#${v.id} · ${percent(v[k])} / ${v.holds}⁄48" style="--shade:${d>0?'var(--usHot)':'var(--usCold)'};--intensity:${Math.min(100,Math.abs(d)*180)}%">${v.id===site?"＋":""}</button>`;
    }).join("");
    const strip=host.querySelector(".usScroll");
    const left=strip?.scrollLeft||0;
    host.innerHTML=`
      <div class="line heading"><div><small>G1 / HOLDOUT · 6 × 3</small><h2>${l("Can the ankle handle unfamiliar terrain?","처음 보는 지형에서도 발목이 버틸까요?","未知の地形でも足首は荷重を支えられるか")}</h2></div>
      <a href="unseen/predictions.csv" download>CSV ↓</a></div>
      <p>${l("Select the terrain excluded from training and validation. Compare predictions with 48 simulated loads per site.","학습과 검증에서 제외한 지형을 고르세요. 각 지점의 예측을 48가지 하중에 대한 시뮬레이션 결과와 비교합니다.","学習と検証から除外した地形を選び、各地点の予測を48通りの荷重によるシミュレーション結果と比べます。")}</p>
      <div class="buttons usTabs">${buttons}</div>
      <div class="usLayout">
      <div class="panel"><div class="line"><b>${l("Prediction − observed support","예측 확률 − 실제 지지율","予測確率 − 実際の支持率")}</b>
      <div class="buttons">${angles.map(a=>`<button data-yaw-us="${a}" aria-pressed="${a===r.yaw}">${a}°</button>`).join("")}</div></div>
      <div class="usScroll"><div class="usGrid" style="--cols:${cols};min-width:${cols*16}px">${cells}</div></div>
      <div class="usKey"><span>${l("Underestimate","과소 예측","過小評価")}</span><i></i><span>${l("Overestimate","과대 예측","過大評価")}</span></div>
      <div class="line"><b>#${site} · ${r.x}, ${r.y} mm</b><button id="usWorst">${l("Largest error","오차가 가장 큰 지점","誤差が最大の地点")}</button></div>
      ${[[tr("Logistic regression"),r.linear],["MLP",r[k]],[l("Observed","실제 지지","支持実績")+" · "+r.holds+"/48",r.rate]].map(([s,p])=>`<div class="usBar"><span>${s}</span><div><i style="width:${100*p}%"></i></div><b>${percent(p)}</b></div>`).join("")}
      <button id="usReplay">${l("Inspect in 3D","3D로 확인","3Dで確認")} ↗</button>
      <p>${paired&&context.b!==site?`A #${site} · B #${context.b} · ${l("Load","하중","荷重")} ${context.d+1}/48`:""} ${r.fold==="ramp"?l("Only four sites. One per angle.","각도별 한 지점씩 총 4개입니다.","角度ごとに1地点、計4地点です。"):""}</p></div>
      <div class="panel"><div class="line"><b>${l("Training seed","학습 시드","学習シード")}</b><div class="buttons">${[1731,17,37].map(s=>`<button data-us-seed="${s}" aria-pressed="${seed===s}">${s}</button>`).join("")}</div></div>
      <h3>${tr(terrainName[r.fold])} · ${family.length} × 48</h3>
      <div class="usStat"><span></span><b>Brier ↓</b><b>ECE ↓</b></div>${metrics(family,false)}
      <h3>${l("All six terrains","여섯 지형 전체","全6地形")} · 124,032</h3>
      <div class="buttons"><button id="usSites" aria-pressed="${!balanced}">${l("Equal sites","지점별 동일 가중치","地点を均等に")}</button><button id="usFamilies" aria-pressed="${balanced}">${l("Equal terrains","지형별 동일 가중치","地形を均等に")}</button></div>
      <div class="usStat"><span></span><b>Brier ↓</b><b>ECE ↓</b></div>${metrics(rows,balanced)}
      <p>${l("Lower is better. Brier scores individual outcomes. ECE compares predicted and observed rates in ten bins. Ankle rig only, 2 ms steps.","낮을수록 좋습니다. Brier는 하중별 확률 예측 오차, ECE는 확률을 10구간으로 나눈 보정 오차입니다. 발목 단독 실험이며 계산 간격은 2ms입니다.","低いほど良好です。Brierは各荷重での確率予測の誤差、ECEは予測確率を10区間に分けた較正誤差です。足首単体で計算刻みは2 msです。")}</p>
      </div></div>
      <div class="panel usLoad"><div class="line"><b>A #${site} · ${l("Pick a load to replay","재생할 하중 선택","再生する荷重を選択")}</b>
      <div class="buttons">${summary(data,2000,3,site).map((n,i)=>`<span data-verdict="${i}">${tr(outcomes[i])} ${n}</span>`).join("")}</div></div>
      <div class="usDraws">${draws}</div></div>`;
    host.querySelector(".usScroll").scrollLeft=left;
  }
  host.onclick=e=>{
    const b=e.target.closest("button");if(!b)return;
    const d=b.dataset,r=rows[site-4];
    if(d.site)return select(+d.site);
    if(d.family||b.id==="usWorst"){
      const worst=group(d.family||r.fold).sort((a,b)=>Math.abs(b[key()]-b.rate)-Math.abs(a[key()]-a.rate))[0];
      return select(worst.id);
    }
    if(d.yawUs)return select(group(r.fold).find(v=>v.x===r.x&&v.y===r.y&&v.yaw===+d.yawUs).id);
    if(d.usSeed){seed=+d.usSeed;choose({seed});}
    if(b.id==="usReplay"||d.usDraw!==undefined){
      const v=read();
      if(v.a!==site||v.k!==3||v.us!==2000||v.mode!=="sites")select(site);
      choose({ms:600,seed,d:d.usDraw===undefined?read().d:+d.usDraw,view:"motion"},true);
    }
    if(b.id==="usSites"||b.id==="usFamilies")choose({weight:b.id==="usFamilies"?"family":"site"});
    render();
  };
  window.addEventListener("moss:display",render);
  render();
  let previous="";
  return ()=>{
    const v=read(),next=[v.a,v.b,v.k,v.us,v.mode,v.seed,v.d,v.weight].join();
    if(previous===next)return;
    previous=next;
    site=Math.max(4,v.a);seed=v.seed;balanced=v.weight==="family";
    render();
  };
}
