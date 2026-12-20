import {courses} from "../../robots/workspace/courses.js";
import {name,scene,t} from "../../robots/workspace/terrain-labels.js";
const main=document.querySelector("main");
const l=(en,ko,ja)=>({ko,ja}[document.documentElement.lang]||en);
const root="../../robots/workspace/";
const replay=(...args)=>root+"terrain.html?"+scene(...args);
function render(data){
 const heading=l("Still upright. Did it get through?","넘어지지 않으면 통과일까?","転ばなければ通過なのか");
 document.title=heading+" · Mossland 04";
 const steps=replay("stairs3","stairs4",2398);
 const blocks=[
 [steps,l("A shin meets the edge","정강이가 모서리에 닿을 때","すねが段の角に触れたとき"),
 l("On 9 cm steps the right shin link touched the edge at 2.398 s, 124 ms before the fall. At 12 cm it made contact earlier, at 2.088 s. No fall was recorded, but the pelvis was still at x = 1.501 m after 8 s, right at the first edge.",
 "9 cm 계단에서 오른쪽 정강이 링크가 2.398초에 모서리에 닿고 124 ms 뒤 낙상했습니다. 12 cm에서는 2.088초에 더 일찍 접촉했습니다. 낙상 기록은 없지만 8초가 지나도 골반은 첫 단 모서리인 x = 1.501 m에 머물렀습니다.",
 "9 cmの階段では右すねのリンクが2.398秒で角に触れ、124 ms後に転倒しました。12 cmでは2.088秒で接触。転倒は記録されませんでしたが、8秒後も骨盤は最初の段の縁、x = 1.501 mにありました。")],
 [replay("flat","slick4",3308,"loadedSpeed"),l("100 ms before a fall","낙상 100 ms 전의 발목 속도","転倒の100 ms前"),
 l("With friction μ = 0.08, loaded ankle speed peaked at 6.084 m/s at 3.308 s. But the 6 cm depression also reached 4.221 m/s and the robot passed. This signal alone cannot diagnose slipping.",
 "마찰계수 0.08에서 하중을 받는 발목의 수평 속도는 3.308초에 6.084 m/s까지 올랐습니다. 6 cm 낮아진 구간에서도 4.221 m/s에 이르렀지만 통과했습니다. 이 신호만으로 미끄러짐을 단정할 수 없습니다.",
 "摩擦係数0.08では荷重時の足首の水平速度が3.308秒で6.084 m/sに達しました。一方、深さ6 cmのくぼみでも4.221 m/sに達しながら通過しました。この信号だけで滑りは判定できません。")],
 [replay("ramp4","dip4",4324),l("Beyond the test strip","구간을 벗어난 뒤에도","区間を抜けた後も"),
 l("G1 passed all four ramps. In the 8 cm depression run its pelvis had already reached x = 3.720 m at the fall, beyond the 3.2 m exit. Ending the trial at the exit would miss it.",
 "오르막 네 조건은 모두 통과했습니다. 8 cm 낮아진 구간에서는 낙상 순간 골반이 이미 출구 3.2 m를 지나 x = 3.720 m에 있었습니다. 출구에서 평가를 끝내면 놓치는 낙상입니다.",
 "4種類の坂はすべて通過しました。深さ8 cmのくぼみでは転倒時に骨盤がすでに出口の3.2 mを越え、x = 3.720 mにありました。出口で計測を終えるとこの転倒を見逃します。")]];
 const methods=l("A fixed walking policy receives a 1 m/s command and no terrain map. Each configuration runs once for 8 s with a 2 ms step. No claim is made about the training terrain. These are deterministic simulations, separate from the ankle rig in Report 03. The order of contacts can suggest explanations but cannot establish causality.",
 "동일한 보행 정책에 1 m/s 명령을 주고 지형 정보는 제공하지 않았습니다. 각 조건을 2 ms 간격으로 8초간 한 번씩 계산했습니다. 학습 때 접하지 않은 지형인지는 확인하지 않았습니다. 3호의 발목 시험과 별개인 결정론적 시뮬레이션으로, 접촉 순서는 원인에 대한 단서입니다.",
 "同一の歩行方策に1 m/sを指示し、地形情報は与えていません。各条件を2 ms刻みで8秒間、1回ずつ計算しました。学習時の地形は未確認です。第3号の足首試験とは別の決定論的シミュレーションで、接触の順序だけでは因果関係を確定できません。");
 main.innerHTML=`<header><b>MOSSLAND &nbsp; / &nbsp; ${t("report")} &nbsp; + &nbsp; G1</b><h1>${heading}</h1>
 <div class="numbers">${["passed","fell","short"].map(k=>`<strong class="${k}">${data.filter(s=>s.result===k).length} ${t(k)}</strong>`).join("")}</div></header>
 <section><div><a href="${steps}"><img src="${document.documentElement.lang}.webp" alt="G1 · 9 cm / 12 cm"></a>
 <a class="launch" href="${steps}">Research Workspace · 3D ↗</a></div>
 <div><h2>${l("Pelvis position at fall or 8 s","낙상 시점 또는 8초의 골반 위치","転倒時または8秒時の骨盤位置")}</h2>
 <small>${l("Select a bar for 3D. Vertical line = exit at 3.2 m.","막대를 누르면 3D로 열립니다. 세로선은 출구 3.2 m입니다.","棒を選ぶと3Dで再生。縦線は出口の3.2 mです。")}</small>
 <div id="rows">${data.map(s=>{
 const c=courses.find(c=>c.id===s.id);
 const link=replay(s.id==="flat"?"slick4":"flat",s.id,s.fall===null?s.impact??2600:s.fall-100);
 return `<a class="bar ${s.result}" href="${link}"><span>${name(c)}</span><i><em style="width:${s.x/7*100}%"></em></i><b>${s.x.toFixed(2)} m</b><small>${t(s.result)}</small></a>`;
 }).join("")}</div></div></section>
 <article>${blocks.map(([url,h,p],i)=>`<a href="${url}"><b>0${i+1} &nbsp; / &nbsp; 3D ↗</b><h2>${h}</h2><p>${p}</p></a>`).join("")}</article>
 <footer><h2>${t("method")}</h2><p>${methods}</p><p>${t("details")}</p>
 <a href="${root}terrain.json" download>↓ JSON · 17</a> &nbsp; <a href="https://github.com/MosslandOpenDevs/physical-sim-lab/tree/main/reports/04">GitHub ↗</a></footer>`;
}
try{
 const data=await (await fetch(root+"terrain.json")).json();
 render(data);window.addEventListener("moss:display",()=>render(data));
}catch{main.textContent=t("error");}
