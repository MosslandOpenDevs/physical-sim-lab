import {makeBundle,inspectBundle,maxBytes,errorsAt,capture,reference,evaluate,verifyReceipt,scenarios,names,times} from "./review.js";

const copy={
  budgetBack:["Return to the shared budget","공동 예산으로 돌아가기","共通予算に戻る"],
  budgetCheck:["Check the saved file against the budget →","저장한 영수증으로 검증료 확인 →","保存した記録で検証料を確認 →"],
  inputs:["Source tables and licenses","기준 데이터와 이용 조건","参照データと利用条件"],
  rebuild:["These tables describe the input and outcome. The four detailed poses are reproduced in this browser. Offline, download the two CSVs below. Neither CSV replaces a lost trial record.",
    "입력과 결과의 근거가 되는 표입니다. 네 시점의 자세는 브라우저에서 다시 계산합니다. 오프라인에서는 화면 아래의 두 CSV를 확인하세요. 두 파일만으로는 사라진 상세 기록을 복구할 수 없습니다.",
    "入力条件と結果の参照表です。4時点の姿勢はブラウザで再計算します。オフラインでは画面下部のCSVを参照できます。CSVだけでは欠落した詳細記録を復元できません。"],
  toReview:["↑ Review","↑ 검증으로","↑ 検証に戻る"],
  noContact:["Both feet unloaded","두 발 모두 하중 없음","両足とも荷重なし"],
  falling:["Fall threshold crossed","낙상 기준 도달","転倒の基準に到達"],
  mismatch:["Submitted load differs","제출 하중 불일치","提出した荷重と不一致"],
  noData:["Sample missing","측정값 누락","標本なし"],
  omitFall:["Fall omitted","낙상 기록 누락","転倒記録なし"],
  pushPhase:["Different start time","다른 시작 시점","開始時刻が異なる"],
  preview:["3D replay at this time","이 시점 3D 보기","この時点を3Dで見る"],
  bundleTitle:["Record bundle · JSON","자료 묶음 · JSON","記録一式 · JSON"],
  saveBundle:["Save bundle","묶음 저장","一式を保存"],
  openBundle:["Inspect local file","파일 열어 점검","ファイルを点検"],
  localOnly:["64 KiB max. Both copies stay in memory. Reset to return to receipt checks.","최대 64 KiB. 원본과 사본은 메모리에만 있습니다. 초기화하면 영수증 실험으로 돌아갑니다.","上限64 KiB。原本と予備はメモリ上だけにあります。リセットで審査記録の検証に戻ります。"],
  badFile:["Invalid bundle or over 64 KiB. Open another file or reset.","묶음 형식이 다르거나 64 KiB를 넘었습니다. 다른 파일을 열거나 초기화하세요.","形式が違うか64 KiBを超えています。別のファイルを開くかリセットしてください。"],
  local:["Local file · integrity only","로컬 파일 · 무결성만 확인","ローカルファイル · 内容の照合のみ"],
  repairable:["Can restore","복구 가능","復元可能"],
  backupBad:["Check backup","사본 확인 필요","予備を要確認"],
  jobGuide:["Select a time to see the original run. At +864 ms only A carries weight on its left foot. B falls 28 ms later.","시각을 눌러 원래 장면을 보세요. +864 ms에 A만 왼발로 버티고, 28 ms 뒤 B가 넘어집니다.","時刻を選ぶと元の試行を確認できます。+864 msで左足に荷重があるのはAだけです。28 ms後にBが転倒します。"],
  delta:["Max |rerun − saved| · both feet, A/B","재실행과 저장값의 최대 차이 · A/B 양발","再実行と保存値の最大差 · A/B両足"],
  limited:["Two runs, four samples each. Results depend on the engine and model. No hardware data.","두 실험에서 네 시점씩 대조합니다. 엔진과 모델에 따라 결과가 달라지며, 실측값은 없습니다.","各試行4時点、計2試行の照合です。結果はエンジンとモデルに依存し、実測値は含みません。"],
  changeLoad:["B at +864 ms · 0 → 80 N exceeds ±0.01 N","B +864 ms · 0 → 80 N으로 허용 오차 ±0.01 N 초과","B +864 ms · 0 → 80 Nで許容差±0.01 Nを超過"],
  noSample:["B at +864 ms · no sample","B +864 ms · 제출값 누락","B +864 ms · 提出値なし"],
  passReason:["Inputs, loads and falls match","입력·하중·낙상 판정 일치","入力・荷重・転倒判定が一致"],
  route:["Recovery","복구 결과","復元判定"],
  fixed:["Push","밀기","外力"],
  altered:["Changed","내용 변경","変更あり"],
  reference3D:["View reference in 3D","기준 실험을 3D로 보기","基準試行を3Dで見る"],
  baseline:["Reference","기준","基準"],
  versionDiff:["Version mismatch","버전 불일치","版が不一致"],
  licenseDiff:["License mismatch","라이선스 불일치","ライセンス不一致"],
  phaseDiff:["B starts at 100 ms instead of 50 ms","B 시작 시점이 50 ms에서 100 ms로 바뀜","Bの開始が50 msから100 msに変更"],
  fallDiff:["B fell at +892 ms but was reported upright","B는 +892 ms에 넘어졌지만 제출값에는 낙상 없음","Bは+892 msに転倒、提出値は転倒なし"],
  precision:["Δ includes rounding to 6 decimals.","Δ에는 소수점 여섯째 자리 반올림 오차가 포함됩니다.","Δには小数第6位への丸め誤差を含みます。"],

  job:["Review a simulated fee","가상 비용 심사","仮想報酬の審査"],
  archive:["Restore a record","자료 복구","記録の復元"],
  back:["Free replay","자유 재생","自由再生"],
  jobLead:["As reviewer, compare two G1 runs. Change a submitted value to see why 100 demo points are held.","검증자가 되어 G1 실험 두 건을 비교하세요. 제출값을 바꿔 보면 가상 100점이 왜 보류되는지 알 수 있습니다.","審査役としてG1の2試行を比較します。提出値を変えて仮の100ポイントが保留になる理由を確認してください。"],
  archiveLead:["Choose a required record and simulate loss. Check the backup before restoring it.","필수 자료를 고르고 누락 상황을 만들어 보세요. 사본이 온전할 때만 복구할 수 있습니다.","必須記録を選んで欠損を試します。予備のコピーが正常な場合だけ復元できます。"],
  scope:["Local simulation only. No payment, inference proof or hardware certification.","브라우저 안의 모의실험입니다. 실제 결제나 AI 추론 증명, 실물 장비 인증은 하지 않습니다.","ブラウザー内の模擬実験です。実際の決済、推論の証明、実機認証は行いません。"],
  clean:["Unchanged","원본 그대로","変更なし"],
  load:["B · left load +80 N","B · 왼발 하중 +80 N","B · 左足に80 N追加"],
  phase:["B · push time","B · 미는 시점 변경","B · 押す時刻を変更"],
  missing:["Missing record","자료 누락","記録の欠損"],
  unit:["Wrong units","단위 오류","単位の誤り"],
  version:["Unknown engine","엔진 버전 미상","エンジンの版が不明"],
  outcome:["B · fall omitted","B · 낙상 누락","B · 転倒の記録漏れ"],
  changed:["Altered","원본 변경","原本の変更"],
  lost:["Missing + bad backup","원본 누락과 사본 손상","原本欠損・予備破損"],
  backup:["Bad backup","사본 손상","予備の破損"],
  intact:["OK","정상","正常"],
  restore:["Restore backup","사본으로 복구","予備から復元"],
  recovered:["Restored and checked","복구 후 확인 완료","復元・照合済み"],
  blocked:["Cannot restore","복구 불가","復元不可"],
  verified:["Verified","검증 통과","検証済み"],
  approved:["Approved","지급 승인","承認"],
  held:["On hold","보류","保留"],
  reset:["Reset","초기화","リセット"],
  scenario:["Test case","시험 상황","テスト条件"],
  target:["Required record","필수 자료","必須記録"],
  protocol:["Run settings","실험 설정","実験設定"],
  terms:["Usage terms","이용 조건","利用条件"],
  A:["A · upright","A · 낙상 없음","A · 転倒なし"],
  B:["B · fall +892 ms","B · +892 ms 낙상","B · +892 ms 転倒"],
  environment:["Check version and units","버전·단위 확인 필요","版と単位を確認"],
  integrity:["File check failed","자료 검증 실패","記録の照合に失敗"],
  sweep:["Run differs from reference","계산과 기준 기록이 다릅니다","再計算と基準が不一致"],
  height:["Height mismatch","높이가 다릅니다","高さが不一致"],
  evidence:["Left foot · A reference, B reference → submitted","왼발 하중 · A 기준값, B 기준값 → 제출값","左足の荷重 · A 基準値、B 基準値 → 提出値"],
  primary:["Original","원본","原本"],secondary:["Backup","사본","予備"],
  receipt:["Save receipt","영수증 저장","記録を保存"],
  verify:["Recheck JSON","JSON 재검산","JSONを再検証"],
  invalid:["Cannot reproduce this receipt","이 영수증을 재현할 수 없습니다","記録を再現できません"],
  valid:["Receipt reproduced","영수증 재검산 일치","再計算と一致"],
  unavailable:["Check unavailable · no approval","검증할 수 없어 승인 보류","検証できないため保留"],
  method:["Checks and limits","검증 기준과 한계","検証条件と限界"],
  methodText:["A dot means >20 N. Both feet ±0.01 N, pelvis ±0.00001 m, exact fall time. Select a timestamp to inspect the original simulation. Files are local JSON snapshots, not model binaries. SHA-256 checks content, not authorship.",
    "양발 하중은 ±0.01 N, 골반 높이는 ±0.00001 m까지 허용합니다. 낙상 시각은 같아야 합니다. 점은 20 N 초과를 뜻합니다. 시각을 누르면 원래 모의실험으로 이동합니다. 복구 대상은 JSON 기록뿐입니다. SHA-256으로 내용은 대조하지만 작성자는 확인할 수 없습니다.",
    "両足の荷重は±0.01 N、骨盤高は±0.00001 m、転倒時刻は完全一致が条件です。点は20 N超を示します。時刻を選ぶと元の模擬実験に移ります。復元対象はJSON記録のみです。SHA-256は内容を照合しますが作成者は証明しません。"],
  points:["demo pts","가상 점수","仮ポイント"],
  normal:["No mismatch","모두 일치","すべて一致"],
  stage:["Inspect in 3D","3D로 확인","3Dで確認"],
};
const t=k=>copy[k][({ko:1,ja:2})[document.documentElement.lang]||0];
const $=key=>document.getElementById(key);
export function mountReview(mode,seek,frameStrip){
  const job=mode==="job";
  const query=new URLSearchParams(location.search);
  const back=job&&query.get("via")==="budget"?document.createElement("a"):null;
  if(back){
    back.id="budgetReturn";
    back.rel="noreferrer";
    $("recheck").parentElement.insertAdjacentElement("afterend",back);
  }
  function budgetLink(saved=false){
    if(!back)return;
    const lang=document.documentElement.lang;
    back.href="https://mosslandopendevs.github.io/parallel-cities-oss/agent.html?lab=restart&lang="+
      (["en","ko","ja"].includes(lang)?lang:"en")+"&budgetLimit="+(query.get("budgetLimit")==="7"?"7":"6");
    back.dataset.saved=saved?"yes":"no";
    back.textContent=t(saved?"budgetCheck":"budgetBack");
  }
  let evidence,receipt,localFile,fileError=false,uploadId=0,revision=0,submitted=false;
  function labels(){
    budgetLink(back?.dataset.saved==="yes");
    for(const n of document.querySelectorAll("[data-review]"))n.textContent=t(n.dataset.review);
    if(!mode)return;
    if(!job)$("inspectReview").textContent=t("reference3D");
    document.title=t(mode)+" · G1";
    document.querySelector("h1").textContent=t(mode);
    document.querySelector("header p").textContent=t(mode+"Lead");
    for(const id of ["scenario","target"]){
      const node=$(id),value=node.value;
      node.replaceChildren(...(id==="scenario"?scenarios[mode]:names).map(k=>new Option(t(k),k)));
      node.value=value||(id==="target"?"B":"clean");
    }
    if(fileError)showError();
    else if(localFile)paintLocal();
    else if(receipt)paint();
  }
  function drawArchive(rows,restored,bundle){
    const grid=$("proof");
    grid.replaceChildren();
    for(const row of rows){
      const card=document.createElement("div");
      const line=(tag,text,ok)=>{
        const n=document.createElement(tag);
        n.textContent=text;
        if(ok!==undefined)n.dataset.ok=String(ok);
        card.append(n);
      };
      line("strong",t(row.name));
      for(const key of ["primary","secondary"]){
        const ok=row[key]==="intact";
        const side=bundle?.[key==="primary"?"original":"backup"];
        const item=side?.[row.name];
        let issue=row[key]==="changed"?"altered":row[key];
        if(issue==="altered"&&item){
          if(row.name==="protocol"&&["schema","protocol","engine"].some(k=>item[k]!==reference.protocol[k]))issue="versionDiff";
          if(row.name==="terms"&&["code","modelPolicy"].some(k=>item[k]!==reference.terms[k]))issue="licenseDiff";
        }
        line("span",t(key)+" · "+(ok?"✓ ":"× ")+t(issue),ok);
      }
      const state=row.secondary!=="intact"?(row.primary==="intact"?"backupBad":"blocked"):
        row.primary!=="intact"?"repairable":restored.includes(row.name)?"recovered":"intact";
      line("b",t(state),["intact","recovered"].includes(state));
      card.dataset.state=state;
      const route=document.createElement("div");
      route.className="recordPath";
      route.setAttribute("aria-hidden","true");
      for(const flag of [row.primary,row.secondary,state]){
        const node=document.createElement("i");
        node.dataset.ok=String(["intact","recovered"].includes(flag));
        node.textContent=flag==="repairable"?"↺":node.dataset.ok==="true"?"✓":"×";
        route.append(node);
      }
      card.firstChild.after(route);
      grid.append(card);
    }
    $("legendReview").textContent="SHA-256 · "+t("protocol")+" / "+t("terms")+" / A / B";
    $("guideReview").textContent=localFile?t("local"):t("primary")+" → "+t("secondary")+" → "+t("route");
    $("runLimits").textContent=t("baseline")+" · g1-review-v1 · MuJoCo WASM 4.1.0 · Apache-2.0 / BSD-3-Clause";
    if(bundle){
      const metadata=side=>({schema:side.protocol?.schema,engine:side.protocol?.engine,
        code:side.terms?.code,modelPolicy:side.terms?.modelPolicy});
      $("detailReview").textContent=JSON.stringify({expected:metadata(reference),
        original:metadata(bundle.original),backup:metadata(bundle.backup),
        before:localFile.before,after:rows},null,2);
    }
  }
  function paintLocal(){
    const {after,approved,restored,bundle}=localFile;
    drawArchive(after,restored,bundle);
    const ok=after.filter(x=>x.primary==="intact"&&x.secondary==="intact").length;
    $("verdict").dataset.pass=String(approved);
    $("verdict").textContent=(approved?"✓ "+t("verified"):"Ⅱ "+t("held"))+" · "+ok+"/4";
    const available=after.filter(x=>x.primary!=="intact"&&x.secondary==="intact").length;
    $("restore").disabled=!available;
    $("reason").textContent=[restored.length?t("recovered")+" × "+restored.length:"",
      available?t("repairable")+" × "+available:!approved?t("integrity"):""].filter(Boolean).join(" · ")||t("normal");
    $("saveBundle").disabled=false;
  }
  function paint(){
    const {record:r,sha256}=receipt;
    const entry=r.before?.find(x=>x.name===r.target);
    const locked=!!entry&&entry.primary!=="intact"&&entry?.secondary!=="intact";
    $("restore").disabled=job||r.restore||locked||entry.primary==="intact";
    $("verdict").dataset.pass=String(r.approved);
    $("verdict").textContent=(r.approved?"✓ ":"Ⅱ ")+t(r.approved?(job?"approved":"verified"):"held")+
      (job?" · "+r.points+"/100 "+t("points"):" · "+r.after.filter(x=>x.primary==="intact"&&x.secondary==="intact").length+"/4");
    $("reason").textContent=locked?t("blocked"):r.recovered&&!r.issues.length?t("recovered"):r.issues.map(t).join(" · ")||t("normal");
    $("digest").textContent="SHA-256 · "+sha256;
    $("saveBundle").disabled=false;
    if(job){
      const why={clean:"passReason",load:"changeLoad",missing:"noSample",phase:"phaseDiff",outcome:"fallDiff"};
      if(why[r.scenario]&&(r.scenario!=="clean"||r.approved))$("reason").textContent=t(why[r.scenario]);
      $("guideReview").textContent=t("fixed")+" · 247.5° · 24 N·s / 100 ms · A 0 → B 50 ms";
      $("runLimits").textContent="MuJoCo WASM 4.1.0 · "+t("delta")+" (µN) · "+t("precision")+" "+t("limited");
    }
    const grid=$("proof");
    if(job){
      const frames=frameStrip();
      grid.innerHTML=times.map((ms,i)=>{
        const x=reference.B.samples[i][0],y=r.scenario==="unit"?null:r.data.B.samples[i]?.[0];
        const value=n=>n==null?"—":n.toFixed(1);
        const bar=n=>'<i style="width:'+Math.min(100,(n??0)/800*100)+'%"></i>';
        const error=errorsAt(evidence.data,i).load;
        const delta=Number.isFinite(error)?(error*1e6).toFixed(3):"—";
        const problem=ms===864&&r.scenario==="load"?"mismatch":
          ms===864&&r.scenario==="missing"?"noData":
          ms===892&&r.scenario==="outcome"?"omitFall":
          ms===0&&r.scenario==="phase"?"pushPhase":"";
        const state=problem||(ms===864?"noContact":ms===892?"falling":"");
        const current=+$("scrub").value===ms?' aria-current="time"':'';
        return '<button data-time="'+ms+'"'+current+(problem?' data-diff="true"':'')+' title="'+t("preview")+'"><strong>+'+ms+' ms <span aria-hidden="true">↗</span></strong>'+
          (frames[i]?'<span class="posePair" aria-hidden="true"></span>':'')+
          '<span class="trialState">'+(state?"B · "+t(state):"")+'</span>'+
          '<span>A '+value(reference.A.samples[i][0])+'</span>'+bar(reference.A.samples[i][0])+
          '<span>B '+value(x)+' → '+value(y)+'</span>'+bar(x)+bar(y)+'<small>Δ '+delta+' µN</small></button>';
      }).join("");
      for(const [index,node] of [...grid.children].entries()){
        if(frames[index])node.querySelector(".posePair").append(frames[index]);
        node.onclick=()=>jump(+node.dataset.time);
      }
      $("legendReview").textContent=t("jobGuide")+" "+t("evidence")+" · 0–800 N";
    }else{
      drawArchive(r.after,r.recovered?[r.target]:[]);
    }
    $("detailReview").textContent=job?
      JSON.stringify({reference,rerun:evidence.data,submitted:r.data,checks:r.matches,absoluteErrors:times.map((ms,i)=>({ms,...errorsAt(evidence.data,i)}))},null,2):
      JSON.stringify({terms:r.files.terms,before:r.before,after:r.after},null,2);
  }
  function jump(ms){
    seek(ms);
    document.querySelector(".stage").scrollIntoView({block:"start",behavior:"instant"});
    $("scrub").focus({preventScroll:true});
  }
  async function check(restore=false){
    if(!evidence)return;
    const ticket=++revision;
    budgetLink();
    $("audit").removeAttribute("data-file");
    localFile=null;fileError=false;
    $("scenario").disabled=$("target").disabled=$("readReview").disabled=false;
    $("saveBundle").disabled=true;
    receipt=null;
    $("recheck").textContent="";
    $("saveReview").disabled=$("restore").disabled=true;
    $("verdict").dataset.pass="false";
    $("verdict").textContent="…";
    try{
      const next=await evaluate(evidence,mode,$("scenario").value,$("target").value,restore);
      if(ticket!==revision)return;
      receipt=next;
      paint();
      $("saveReview").disabled=false;
    }catch{if(ticket===revision)fail();}
  }
  function fail(){
    revision++;receipt=null;evidence=null;
    $("verdict").dataset.pass="false";
    $("verdict").textContent=t("unavailable");
    $("reason").textContent="";
    $("auditTools").disabled=true;
  }
  window.addEventListener("moss:display",labels);
  labels();
  if(!mode)return;
  document.querySelector('[data-review="'+mode+'"]').setAttribute("aria-current","page");
  $("targetLabel").hidden=$("restore").hidden=job;
  $("scenario").onchange=$("target").onchange=()=>check();
  $("resetReview").onclick=()=>{$("scenario").value="clean";$("target").value="B";check();};
  function showError(){
    $("verdict").textContent=t("held");
    $("reason").textContent=t("badFile");
    $("guideReview").textContent=t("local");
    for(const id of ["proof","legendReview","runLimits"])$(id).replaceChildren();
  }
  async function inspect(file){
    const ticket=++revision;
    $("audit").dataset.file="true";
    const previous=localFile;
    receipt=null;localFile=null;fileError=false;
    for(const id of ["scenario","target","saveReview","readReview","saveBundle","restore"])$(id).disabled=true;
    for(const id of ["digest","detailReview","recheck","reason","proof"])$(id).replaceChildren();
    $("verdict").dataset.pass="false";
    $("verdict").textContent="…";
    try{
      if(file&&file.size>maxBytes)throw Error("size");
      const text=file?new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()):JSON.stringify(previous.bundle);
      const result=await inspectBundle(text,!file);
      if(ticket!==revision)return;
      localFile=result;
      paintLocal();
    }catch{
      if(ticket!==revision)return;
      fileError=true;showError();
    }
  }
  $("backReview").hidden=false;
  $("backReview").onclick=()=>{
    $("audit").scrollIntoView({block:"start",behavior:"instant"});
    ($("scenario").disabled?$("resetReview"):$("scenario")).focus({preventScroll:true});
  };
  $("bundleTools").hidden=job;
  $("restore").onclick=()=>localFile?inspect(null):check(true);
  $("inspectReview").onclick=()=>jump(864);
  function save(name,data){
    const a=document.createElement("a");
    a.download="g1-"+name+".json";
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  $("saveReview").onclick=()=>{if(receipt){save(mode,receipt);budgetLink(true);}};
  $("saveBundle").onclick=()=>{
    if(localFile)save("bundle",localFile.bundle);
    else if(receipt&&!job){
      const r=receipt.record,bundle=makeBundle(r.scenario,r.target);
      bundle.original=r.files;
      save("bundle",bundle);
    }
  };
  $("openBundle").onclick=()=>$("bundleFile").click();
  $("bundleFile").onchange=e=>{
    const file=e.target.files[0];
    e.target.value="";
    if(file)inspect(file);
  };
  $("readReview").onclick=()=>$("receiptFile").click();
  $("receiptFile").onchange=async event=>{
    const file=event.target.files[0],ticket=revision,id=++uploadId;
    event.target.value="";
    if(!file)return;
    let ok=false,parsed;
    try{
      if(file.size<=65536){
        parsed=JSON.parse(await file.text());
        ok=await verifyReceipt(parsed,evidence,mode);
      }
    }catch{}
    if(ticket===revision&&id===uploadId)$("recheck").textContent=ok?t("valid")+" · "+t(parsed.record.approved?(job?"approved":"verified"):"held"):t("invalid");
  };
  return {fail,ready(runs,pair){
    if(submitted)return;
    submitted=true;
    evidence=capture(runs,[pair.a,pair.b]);
    $("auditTools").disabled=false;
    check();
  }};
}
