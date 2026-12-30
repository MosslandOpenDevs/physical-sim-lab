import {t as common} from "./labels.js";
const words={
 support:["Foot loads before the first fall · >20 N","처음 넘어지기 전 발에 실린 하중 · 20 N 초과","最初の転倒前の足荷重 · 20 N 超"],
 diffFirst:["First difference","첫 차이","最初の差"],
 diffNext:["Next","다음","次へ"],
 diffPrev:["Previous","이전","前へ"],
 diffRule:["Different support patterns for ≥20 ms","몸을 지탱하는 발이 20 ms 이상 서로 다른 구간","支持足の組み合わせが20 ms以上異なる区間"],
 foot0:["Neither","양발 모두 기준 이하","両足とも閾値以下"],
 foot1:["Left","왼발","左足"],foot2:["Right","오른발","右足"],foot3:["Both","양발","両足"],
 outside:["After fall threshold","낙상 판정 이후","転倒判定以降"],
 right_knee_link:["Right shin contact","오른쪽 정강이 링크 접촉","右すねリンクの接触"],
 pelvis:["Pelvis contact","골반 접촉","骨盤の接触"],
 right_hip_pitch_link:["Right hip link contact","오른쪽 고관절 링크 접촉","右股関節リンクの接触"],
 near:["● First non-foot contact ±50 ms","● 발을 제외한 첫 접촉 지점 · 전후 50 ms","● 足以外の初接触点 ±50 ms"],
 title:["Walking without a terrain map","지형 정보 없이 걷기","地形情報なしで歩く"],
 lead:["One walking policy crosses two courses without any terrain input. Choose the courses and press Play.",
  "로봇이 지형 정보 없이 같은 제어기로 두 코스를 걷습니다. 코스를 고른 뒤 재생을 누르세요.",
  "同じ歩行制御器が、地形情報なしで2つのコースを歩きます。コースを選んで再生してください。"],
 report:["Report 04","연구 보고서 04","研究報告 04"],
 flat:["Level","평지","平地"],slick:["Low grip","저마찰","低摩擦"],ramp:["Ramp rise","오르막 높이","坂の高低差"],stairs:["Two steps","두 단 계단","2段の階段"],dip:["Drop","낮아진 구간","くぼみ"],
 passed:["Passed","통과","通過"],fell:["Fall","낙상","転倒"],short:["Stopped short","미통과","未通過"],
 clearance:["Pelvis clearance","지면 기준 골반 높이","地面からの骨盤高"],loadedSpeed:["Loaded ankle speed","하중을 받는 발목 속도","荷重時の足首速度"],
 entry:["First test surface contact","시험 구간 첫 접촉","試験区間に初接触"],impact:["Non-foot contact","발 이외 부위 접촉","足以外の接触"],
 peak:["Peak ankle speed","발목 최고 속도","足首の最高速度"],peakMs:["Peak ankle speed","발목 최고 속도","足首の最高速度"],
 fall:["Fall","낙상","転倒"],start:["Replay","처음부터","最初から"],
 note:["Arrows show vertical foot loads, capped at 700 N. Click an event or drag the graph.","화살표는 발의 수직 하중을 나타내며 길이는 700 N에서 제한됩니다. 사건을 누르거나 그래프를 드래그하세요.","矢印は足の鉛直荷重を示し、長さの上限は700 Nです。イベントを選ぶかグラフをドラッグしてください。"],
 details:["The same feedback policy receives no terrain map. Time starts at reset. Fall requires pelvis clearance below 0.50 m and tilt of at least 45° together. Passing requires no fall and pelvis x > 3.2 m at 8 s. Loaded ankle speed is horizontal speed at a vertical load above 20 N, not a direct slip measurement. Events describe sequence, not proven causes.",
 "두 보행 모두 같은 제어기를 사용하고 지형 정보를 입력하지 않습니다. 초기화부터 시간을 셉니다. 골반이 바로 아래 지면에서 0.50 m 미만이고 동시에 45° 이상 기울면 낙상입니다. 넘어지지 않고 8초에 골반 x가 3.2 m를 넘어야 통과입니다. 발목 속도는 수직 하중이 20 N을 넘는 발목의 수평 속도입니다. 미끄러짐을 직접 측정한 값은 아닙니다. 사건 순서만으로 원인을 확정할 수 없습니다.",
 "同じ制御器に地形情報を与えず、初期化から計時します。骨盤が直下の地面から0.50 m未満で、同時に45°以上傾けば転倒です。転倒せず8秒時点で骨盤のxが3.2 mを超えると通過です。足首速度は鉛直荷重が20 Nを超える足首の水平速度で、滑りの直接測定値ではありません。事象の順序だけでは原因は特定できません。"],
 ghost:["Level-ground ghost","평지 보행 겹치기","平地での歩行を重ねる"],
 presets:["Compare","비교","比較"],workspace:["Terrain lab","지형 실험","地形実験"],
 loading:["Simulating 8 s of walking…","8초간의 보행 계산 중…","8秒間の歩行を計算中…"],
};
export const t=k=>words[k]?.[({ko:1,ja:2})[document.documentElement.lang]||0]??common(k);
export const name=c=>t(c.type)+(c.type==="flat"?"":c.type==="slick"?" · μ "+c.level:" · "+Math.round(c.level*100)+" cm");
export const units={clearance:"m",tiltDeg:"°",loadedSpeed:"m/s",leftN:"N",rightN:"N",torque:"N·m"};
export const examples=[["stairs3","stairs4",2422],["flat","slick4",3308],["ramp4","dip4",4324],["stairs2","stairs3",2398]];
export function scene(a,b,ms,metric="clearance"){
  return new URLSearchParams({a,b,ms,metric,lang:document.documentElement.lang,theme:document.documentElement.dataset.theme});
}
