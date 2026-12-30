const root=document.documentElement, main=document.querySelector("main");
const t=(en,ko,ja)=>({ko,ja}[root.lang]||en);
const pages={go2:0,g1:0,fr3:0};
const studies={};
const featured={go2:[128,66,131,387,457,193],g1:[505,489],fr3:[11,0,2,7,8,5]};
function replay(row){
  const u=new URL("../../"+row.url.split("/physical-sim-lab/")[1],location.href);
  u.searchParams.set("lang",root.lang);
  u.searchParams.set("theme",root.dataset.theme);
  return u.href;
}
function copy(){
  return {
    go2:["Go2",t("Landing recovery","착지 회복","着地後の姿勢回復"),"Reference PD","Hip39",
      t("Two extra recoveries. Who was quicker?","두 번 더 성공한 쪽이 더 빨랐을까?","成功が2回多い方が、速いのか"),
      t("Hip39 stabilized in 754 of 780 poses, Reference PD in 752. Across the 752 shared successes, Reference PD settled first 452 times, Hip39 first 36 times. They tied 264 times.",
      "780개 자세 중 Hip39는 754개, Reference PD는 752개에서 안정화됐습니다. 둘 다 성공한 752개 중 Reference PD가 452번, Hip39가 36번 더 빨랐고 264번은 동률이었습니다.",
      "780姿勢のうち、Hip39は754姿勢、Reference PDは752姿勢で安定しました。両方が成功した752姿勢では、Reference PDが452回、Hip39が36回先に安定し、264回は同時でした。"),
      t("Height × roll · Time to stability. A non-foot impact counts as failure even if the robot gets back up.","높이 × 좌우 기울기 · 안정화 시간. 다시 일어서도 발 이외의 부위가 바닥에 닿으면 실패입니다.","高さ × ロール角 · 安定までの時間。立ち直っても足以外が床に触れると失敗です。")],
    g1:["G1",t("Foot support","발 지지 안정성","足元の安定性"),t("MLP prediction","MLP 예측","MLP予測"),t("48 loads","하중 조건 48개의 결과","48荷重の結果"),
      t("One prediction, two very different footholds","같은 예측값, 전혀 다른 두 발판","予測は同じでも、足場には大きな差"),
      t("The model predicted 12% support at both sites. Site 505 held 48 of 48 loads and 489 held just 3. With equal weight per site, the MLP beats the linear model on Brier loss (0.0796 vs 0.0962). Weight six terrains equally and the order reverses (0.1868 vs 0.1778). Lower is better.",
      "두 지점 모두 지지 확률을 12%로 예측했습니다. 505번은 하중 48개를 모두 버텼지만 489번은 3개만 버텼습니다. 지점별로 평균을 내면 MLP의 브라이어 점수가 선형 모델보다 낮지만(0.0796 대 0.0962), 지형 6종에 같은 가중치를 주면 역전됩니다(0.1868 대 0.1778). 낮을수록 좋은 점수입니다.",
      "予測はともに12%。505番は48通りの荷重すべてに耐え、489番は3通りだけでした。地点ごとの平均ではMLPのブライアスコアが線形モデルを下回りますが（0.0796 対 0.0962）、6種類の地形を均等に扱うと逆転します（0.1868 対 0.1778）。低いほど良い指標です。"),
      t("Ankle rig · Seed 1731. Both bars refer to the left site in 3D. The replay compares two sites under one load.","발목 시험 장치 · 시드 1731. 두 막대 모두 3D 왼쪽 지점의 값입니다. 재생 화면에서는 하중 하나로 두 지점을 비교합니다.","足首試験台 · シード1731。棒はどちらも3Dの左側の地点の値です。再生では同じ荷重で2地点を比べます。")],
    fr3:["FR3",t("Insertion load","삽입 하중","挿入荷重"),t("Live wrist","손목 신호 갱신","手首信号を更新"),t("50 ms freeze","50 ms 유지","50 ms保持"),
      t("What changes in 50 milliseconds?","50밀리초 동안 달라진 것","50ミリ秒で何が変わるか"),
      t("Holding the last wrist reading changed two square cases to successful holds. In skew case 11 it turned a hold into interference. The sampled peak rose from 84.47 to 154.25 N. Twelve pairs are too few to recommend freezing a sensor.",
      "손목 센서의 마지막 값을 유지하자 정사각형 조건 두 개에서 고정에 성공했습니다. 반대로 비대칭 11번은 고정에서 간섭으로 바뀌고 최대 하중은 84.47 N에서 154.25 N으로 뛰었습니다. 12쌍만으로 신호 유지의 효과를 일반화하기는 어렵습니다.",
      "手首センサーの直前値を保持すると、正方形の2条件で固定に成功しました。一方、非対称の11番は固定から干渉に変わり、最大荷重は84.47 Nから154.25 Nに上昇しました。12組だけでは効果を一般化できません。"),
      t("Shape · Clearance and offset in mm. Peaks sampled every 2 ms from phase zero can miss short impacts.","형상 · 틈새와 편차(mm). 위상 0에서 2 ms 간격으로 기록해 짧은 충격은 빠질 수 있습니다.","形状 · すきまとずれ（mm）。位相0から2 ms間隔で記録したため、短い衝撃は見逃すことがあります。")]
  };
}
function chart(key){
  const {rows,max}=studies[key], start=pages[key]*6;
  const panel=document.getElementById(key);
  const states={held:t("Held","고정","固定"),interference:t("Interference","간섭","干渉"),shallow:t("Shallow","얕음","挿入不足")};
  panel.querySelector("article").innerHTML=rows.slice(start,start+6).map(r=>{
    const bars=[r.a,r.b].map((v,i)=>{
      const label=v===""?t("Failed","실패","失敗"):Number(v).toFixed({ms:0,"%":1,N:2}[r.unit])+" "+r.unit;
      return `<div class="bar"><i><em style="width:${100*v/max}%"></em></i><span>${states[i?r.db:r.da]||""} ${label}</span></div>`;
    }).join("");
    return `<a class="pair" href="${replay(r)}"><strong>#${r.id}<small>${r.condition}</small></strong><div>${bars}</div><b>3D ↗</b></a>`;
  }).join("");
  panel.querySelector("output").textContent=`${start+1}–${Math.min(start+6,rows.length)} / ${rows.length}`;
  panel.querySelector("button").disabled=!start;
  panel.querySelector("button:last-child").disabled=start+6>=rows.length;
}
function render(){
  const title=t("What changes the verdict?","무엇이 판정을 바꿀까?","何が判定を変えるのか");
  document.title=title+" · Mossland 03";
  const items=Object.entries(copy());
  main.innerHTML=`<header><b>MOSSLAND &nbsp; / &nbsp; ${t("RESEARCH REPORT","연구 보고서","研究報告")} &nbsp; 03</b>
    <h1>${title}</h1><div class="flex"><span>${t("Select a bar to replay its condition in 3D.","막대를 누르면 해당 조건의 3D 장면이 열립니다.","棒を選ぶと、その条件を3Dで再生できます。")}</span>
    <a download href="index.csv">3,376 ↧ CSV</a><a download href="data.zip">${t("Source data","원본 데이터","元データ")} ↧ ZIP</a></div></header>
    <div class="cards">${items.map(([key,[name,topic]])=>`<a href="#${key}"><img alt="" src="${key}.webp"><div><strong>${name}</strong> ${topic} <b>${studies[key].rows.length} ↓</b></div></a>`).join("")}</div>
    ${items.map(([key,[name,topic,a,b,h,p,n]],i)=>`<section id="${key}"><aside><b>0${i+1} &nbsp; / &nbsp; ${name} · ${topic}</b><h2>${h}</h2><p>${p}</p><small>${n}</small></aside>
    <div><div class="flex legend"><strong>━ ${a}</strong><strong>━ ${b}</strong></div><article></article>
    <footer><label># <input type="number" min="0" placeholder="ID" aria-label="${name} ID"></label><output aria-live="polite"></output><button>←</button><button>→</button></footer></div></section>`).join("")}`;
  for(const [key] of items){
    const panel=document.getElementById(key), input=panel.querySelector("input");
    panel.querySelectorAll("button").forEach((btn,i)=>btn.onclick=()=>{
      input.value=""; input.setCustomValidity("");pages[key]+=i?1:-1;chart(key);
    });
    input.oninput=()=>{
      const idx=studies[key].rows.findIndex(r=>r.id===input.value);
      input.setCustomValidity(idx<0&&input.value?t("Unknown ID","없는 번호입니다","該当する番号がありません"):"");
      if(idx>=0){
        pages[key]=Math.floor(idx/6);chart(key);
        panel.querySelectorAll(".pair")[idx%6].classList.add("chosen");
      }else if(!input.value){pages[key]=0;chart(key);}
    };
    chart(key);
  }
}
try{
  const res=await fetch("index.csv");
  if(!res.ok)throw Error(res.status);
  const data=(await res.text()).trim().split(/\r?\n/).slice(1).map(line=>{
    const [key,id,condition,a,b,unit,da,db,,,url]=line.split(",");
    return {key,id,condition,a,b,unit,da,db,url};
  });
  for(const [key,ids] of Object.entries(featured)){
    const rows=data.filter(r=>r.key===key);
    const priority=r=>ids.indexOf(+r.id)<0?Infinity:ids.indexOf(+r.id);
    rows.sort((a,b)=>priority(a)-priority(b));
    studies[key]={rows,max:Math.max(...rows.flatMap(r=>[+r.a,+r.b]))};
  }
  render();
  window.addEventListener("moss:display",render);
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}catch(error){
  main.innerHTML=t("Could not load charts.","그래프를 불러오지 못했습니다.","グラフを読み込めませんでした。")+' <a href="data.zip">ZIP ↓</a>';
  console.error(error);
}
