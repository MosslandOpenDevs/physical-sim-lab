import {study,families,parse} from "./data.js";
import {createStage,resetView} from "../stage.js";
import {aperture} from "../geometry.js";
import {json} from "../source.js";

const el=id=>document.getElementById(id);
const t=(en,ko,ja)=>({ko,ja}[document.documentElement.lang]||en);
const label=f=>[t("Square","정사각형","正方形"),t("Diamond","마름모","ひし形"),t("Skew","평행사변형","平行四辺形")][families.indexOf(f)];
const result=s=>({
  held:t("Held","유지 성공","保持成功"),shallow:t("Too shallow","깊이 부족","深さ不足"),
  interference:t("Interference","간섭","干渉"),late:t("Late","유지 시간 부족","保持時間不足"),outside:t("Outside","진입 실패","挿入失敗")
})[s];
const url=new URL(location.href),q=url.searchParams;
const pick=(key,opts,def)=>opts.find(x=>String(x)===q.get(key))??def;
let index=pick("case",Array.from({length:12},(_,i)=>i),11),phase=pick("phase",Array.from({length:8},(_,i)=>i*250),0)/250;
let mode=pick("mode",["sensor","control","live","frozen"],"sensor"),view=pick("view",["section","arm"],"section");
let time=/^\d{1,4}$/.test(q.get("ms"))&&+q.get("ms")<=4000&&+q.get("ms")%2===0?+q.get("ms"):4000;
let orbit=resetView(view),token=0,rows,clocks,meta,runs,pair,shape,playing=false,stages=[],worker;
const sides={sensor:[2,3],control:[0,1],live:[0,2],frozen:[1,3]};
const set=(id,text)=>el(id).textContent=text;
function persist(){
  const u=new URL(location.href);
  for(const [k,v] of Object.entries({case:index,mode,phase:phase*250,view,ms:time}))u.searchParams.set(k,v);
  history.replaceState(null,"",u);
}
function draw(){
  el("scrub").value=time;set("clockValue",time+" ms");
  if(runs)stages.forEach((s,i)=>{
    const sample=runs[i].trace[time/2];
    set("hud"+i,t("Gap","여유","隙間")+" "+(sample.gap==null?"—":sample.gap.toFixed(3)+" mm")+
      (sample.load==null?"":" · "+sample.load.toFixed(1)+" N"));
    s?.draw(runs[i],time/2,shape,view,orbit);
  });
}
function stop(){
  playing=false;
  set("play",t("Replay retry","재삽입 재생","再挿入を再生"));
}
function describe(){
  const a=rows[index*4];
  el("family").replaceChildren(...families.map(f=>new Option(label(f),f)));
  el("mode").replaceChildren(...[t("Wrist · live / frozen","손목 정상 / 고정","手首・正常 / 固定"),t("Joints · control","관절만 · 대조군","関節のみ・対照群"),t("Live · joints / + wrist","정상 · 관절 / 손목 추가","正常・関節 / 手首追加"),t("Frozen · joints / + wrist","고정 · 관절 / 손목 추가","固定・関節 / 手首追加")].map((s,i)=>new Option(s,Object.keys(sides)[i])));
  el("family").value=a.family;el("clearance").value=a.c;el("offset").value=a.x;el("mode").value=mode;
  for(const [id,title] of [["family",t("Socket","소켓","ソケット")],["mode",t("Comparison","비교","比較")],["clearance",t("Clearance","공차","隙間")]])el(id).setAttribute("aria-label",title);
  set("title",t("When the wrist signal stops updating","손목 신호가 멈추면 어떻게 될까요?","手首の信号が止まったら？"));
  set("intro",t("Keep the last wrist reading for 50 ms before correction. Both arms start from the same simulated state.","보정 직전 관측 구간의 마지막 50ms 동안 손목 측정값을 고정합니다. 두 로봇은 같은 시뮬레이션 상태에서 출발합니다.","観測の最後の50 msだけ手首の値を固定します。両方とも同じ状態から補正を始めます。"));
  set("flip",t("Peak order","최대 하중 역전","最大荷重の逆転")+" · 0 ⇄ 1,750 µs");
  set("gain",t("Failure → hold","실패 → 성공","失敗 → 成功"));
  set("loss",t("Hold → failure","성공 → 실패","成功 → 失敗"));
  set("view",view==="section"?t("Full arm","로봇 전체","アーム全体"):t("Section","단면","断面"));
  set("sampling",t("Recording offset","기록 시작점","記録開始時刻"));
  set("explain",t("Bars show the recorded wall peak on a shared scale. Shifting a 2 ms recording changes the samples, not the motion.","막대는 같은 눈금으로 표시한 벽면 최대 하중입니다. 2ms 간격의 기록 시작점을 바꿔도 동작과 판정은 유지됩니다.","棒は同じ尺度で示した壁面荷重の最大値です。2 ms間隔の記録開始時刻を変えても動作と判定は変わりません。"));
  set("gridTitle",t("12 fixtures · A → B","12가지 조건 · A → B","12条件 · A → B"));
  set("note",t("Pilot only. One seed (17), straight demonstrations, probe evaluation. Success requires 200 ms of continuous seating at the end. Joint-only repeats are controls.","시드 17과 직선 시범으로 학습한 모델을 탐색 동작으로 평가했습니다. 종료 전 200ms 연속 안착해야 성공입니다. 관절만 쓰는 대조군의 반복은 독립 표본에서 제외합니다.","シード17、直線の実演で学習したモデルを探索動作で評価。終了前の200 msにわたり着座を維持すると成功です。関節のみの反復は対照です。"));
  set("clockTitle",t("What changes when the clock changes?","계산 주기가 바뀌면 어떻게 달라질까요?","計算周期を変えると？"));
  set("clockNote",t("Separate native reruns · physics step / command interval. All peaks here use 2 ms logging from zero. The 3D view uses the first row.","별도로 다시 계산한 결과입니다. 물리 계산 간격 / 명령 갱신 간격 순서입니다. 모두 0ms부터 2ms마다 기록했습니다. 위 3D는 첫 행의 조건입니다.","別途再計算した結果です。物理刻み / 指令更新周期の順です。すべて0 msから2 msごとに記録し、3Dには先頭行を使っています。"));
  el("timing").innerHTML=[0,48,96].map(offset=>{
    const c=clocks[offset];
    return `<div><b>${c.integrationUs} µs / ${c.commandUs/1000} ms</b>`+pair.map((r,i)=>{
      const v=clocks[offset+r.id];
      return `<span>${i?"B":"A"} · ${result(v.outcome)} · ${v.peakContactN.toFixed(2)} N</span>`;
    }).join("")+"</div>";
  }).join("");
  const max=Math.max(...pair.flatMap(r=>r.samples.map(s=>s.peakN)));
  el("phases").replaceChildren(...pair[0].samples.map((s,j)=>{
    const b=document.createElement("button");
    b.textContent=s.phaseUs+" µs";b.setAttribute("aria-pressed",phase===j);
    for(const r of pair){
      const bar=document.createElement("i");bar.style.setProperty("--size",100*r.samples[j].peakN/max+"%");b.append(bar);
    }
    b.onclick=()=>{phase=j;describe();persist();el("phases").children[j].focus({preventScroll:true});};
    return b;
  }));
  pair.forEach((r,i)=>{
    const signal=r.signals==="joints"?t("Joints","관절","関節"):t("Joints + wrist","관절 + 손목","関節＋手首");
    set("name"+i,(i?"B":"A")+" · "+signal+" · "+r.freeze+" ms");
    set("outcome"+i,result(r.outcome));
    const sample=r.samples[phase];
    el("stats"+i).innerHTML=[[t("Correction X / Y","보정 X / Y","補正 X / Y"),r.shiftXmm.toFixed(2)+" / "+r.shiftYmm.toFixed(2)+" mm"],
      [t("Final depth","최종 깊이","最終深さ"),r.depthMm.toFixed(2)+" mm"],[t("Wall peak","벽면 최대 하중","壁面最大荷重"),sample.peakN.toFixed(2)+" N"].map((x,j)=>j?x+" · "+(sample.peakUs/1000)+" ms":x)]
      .map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join("");
  });
  el("grid").replaceChildren(...Array.from({length:12},(_,j)=>{
    const [a,b]=sides[mode].map(k=>rows[4*j+k]),button=document.createElement("button");
    button.innerHTML=`${label(a.family)} · ${a.c} mm · ${a.x>0?"+":""}${a.x}<span>${result(a.outcome)} → ${result(b.outcome)}</span>`;
    button.setAttribute("aria-pressed",j===index);
    if((a.outcome==="held")!==(b.outcome==="held"))button.dataset.flip=b.outcome==="held"?"yes":"no";
    button.onclick=()=>load(j);return button;
  }));
}
function load(j){
  index=j;stop();runs=null;
  el("play").disabled=true;
  pair=sides[mode].map(k=>rows[4*j+k]);
  shape=aperture(pair[0].family,pair[0].c);
  stages.forEach((s,i)=>{el("scene"+i).style.visibility="hidden";});
  describe();persist();draw();
  set("status",t("Computing…","물리 계산 중…","計算中…"));
  worker.postMessage({id:++token,pair,meta});
}

function fail(){
  stop();el("play").disabled=true;
  set("status",t("3D unavailable. Showing native records.","3D로 재생할 수 없어 원본 기록을 보여 줍니다.","3Dを表示できません。記録値を表示しています。"));
}
async function start(){
  const csv=async name=>{const r=await fetch("pilot/"+name+".csv");if(!r.ok)throw Error(name);return r.text();};
  meta=await json("data/evaluation.json");
  const [raw,peaks,timing]=await Promise.all(["runs","phases","clocks"].map(csv));
  rows=study(raw,peaks);
  clocks=parse(timing);
  if(clocks.length!==144||clocks.some((v,i)=>v.id!==i%48))throw Error("Missing clock data");
  worker=new Worker(new URL("../worker.js",import.meta.url),{type:"module"});
  worker.onerror=fail;
  worker.onmessage=({data})=>{
    if(data.id!==token)return;
    if(data.error||data.runs.some(r=>r.flagged.length)){console.error(data.error||data.runs.map(r=>r.flagged));fail();return;}
    runs=data.runs.map(r=>({...r,geometry:data.geometry}));
    if(!stages.every(Boolean)){fail();return;}
    stages.forEach((s,i)=>{el("scene"+i).style.visibility="visible";});draw();el("play").disabled=false;
    set("status",t("3D verified · drag to rotate both views","3D 재생 결과가 기록과 일치합니다. 드래그하면 두 화면이 함께 회전합니다.","3D判定を照合済み · ドラッグで両画面を回転"));
  };
  stages=[0,1].map(i=>createStage(el("scene"+i),i,(x,y)=>{
    orbit.yaw-=x*.009;orbit.pitch=Math.max(-1.4,Math.min(1.4,orbit.pitch+y*.009));draw();
  },fail,()=>{}));
  for(const id of ["family","offset","clearance","mode"])el(id).onchange=()=>{
    mode=el("mode").value;load(families.indexOf(el("family").value)*4+2*el("clearance").selectedIndex+el("offset").selectedIndex);
  };
  el("flip").onclick=()=>{
    if(index===10&&mode==="live"){
      phase=phase===0?7:0;describe();persist();return;
    }
    mode="live";phase=0;time=3146;load(10);
  };
  el("loss").onclick=()=>{mode="sensor";phase=0;time=4000;load(11);};
  el("gain").onclick=()=>{mode="sensor";phase=0;time=4000;load(0);};
  el("view").onclick=()=>{view=view==="section"?"arm":"section";orbit=resetView(view);describe();draw();persist();};
  el("end").onclick=()=>{stop();time=4000;draw();persist();};
  el("scrub").oninput=e=>{stop();time=+e.target.value;draw();persist();};
  el("play").onclick=()=>{
    if(playing){stop();persist();return;}
    playing=true;
    set("play",t("Pause","일시정지","一時停止"));
    const from=time>=4000?2300:time,start=performance.now();
    function frame(now){
      if(!playing)return;
      time=Math.min(4000,from+2*Math.max(0,Math.floor((now-start)/6)));draw();
      if(time===4000){stop();persist();}else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };
  window.addEventListener("moss:display",()=>{stop();load(index);});
  load(index);
}
start().catch(e=>{console.error(e);set("status",t("Could not load the pilot.","실험을 불러올 수 없습니다.","実験を読み込めません。"));});
