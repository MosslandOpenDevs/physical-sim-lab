// The score table uses the exact same per-load data as the interactive triangle.
import {figure,palettes} from "./study-svg.js";
import {studyData as data,json,asset,buffer} from "./foothold-files.js";
import {focus,opening} from "./public/robots/foothold/state.js";
import {pitches,seeds} from "./public/robots/foothold/protocol.js";
import {byDraw,evaluateMix,mixes} from "./public/robots/foothold/mixture.js";

const source=json("registration.json");
const rows=byDraw(data,source,buffer(asset("registration.bin",source.dataSha256)));
const pair=focus(data,opening);
const words={
  en:["The same 28 readings, two different landings","The outline marks the sole. Bright dots lie on the stone. Faint dots fall below the ledge.",
    "Supported","Predicted","Sensor spacing","Identical heights at 40 mm","When does the best spacing change?",
    "Lowest Brier score in colour · 2 ms · mean of three seeds","Sensor spacing","Centred","25 offsets","20 mm offset","20 mm offset",
    "Equal per placement","Equal per terrain","Only the weighting changes in the last two columns."],
  ko:["센서가 읽은 높이는 같아도 착지 결과는 달라집니다","테두리는 발바닥입니다. 밝은 점은 돌 위를, 흐린 점은 돌 아래를 측정한 곳입니다.",
    "지지 성공","예측값","측정 간격","40 mm 간격에서 높이 28개 일치","어떤 조건에서 측정 간격의 순위가 바뀔까요?",
    "가장 낮은 브라이어 점수를 색으로 표시 · 2 ms · 시드 3개 평균","측정 간격","정렬","25가지 균등","오차 20 mm","오차 20 mm",
    "위치별 균등","지형별 균등","마지막 두 열은 가중치만 다릅니다."],
  ja:["28点の測定値は同じでも、着地の結果は違う","枠は足裏の輪郭です。明るい点は石の上を、薄い点は石より低い面を測った位置です。",
    "支持できた回数","予測値","測定間隔","40 mm間隔では28点すべて一致","どの条件で最適な測定間隔が変わるか",
    "最小のブライアスコアを色で表示 · 2 ms · 3シードの平均","測定間隔","ずれなし","25通りを均等に","ずれ20 mm","ずれ20 mm",
    "地点ごとに均等","地形ごとに均等","最後の2列は重み付けだけが異なります。"],
};
const metrics=[
  ["sites",mixes.exact],["sites",mixes.uniform],["sites",mixes.far],["terrains",mixes.far],
].map(([region,[center,,outer]])=>{
  const scores=seeds.map(seed=>evaluateMix(rows,{region,center,outer,basis:2000,seed}).scores);
  return pitches.map((_,i)=>scores.reduce((a,r)=>a+r[i],0)/scores.length);
});
for(const [lang,t] of Object.entries(words))for(const theme of Object.keys(palettes)){
  const {bg,panel,ink,mute,a,b,line,third,rect,text,dot,path,save}=figure(lang,theme,836,t[0],t[1]);
  const colors=[third,b,a];
  text(34,40,"G1   /   2,588 × 48 × 4 × 2   /   993,792",17,a,720);
  text(34,91,t[0],37,ink,750);
  text(34,128,t[1],20,mute,520);
  for(const i of [0,1]){
    const x=28+i*581,tone=i?b:a,loc=pair.positions[i],scan=pair.scans[i];
    const held=[pair.first,pair.second][i][0];
    rect(x,153,563,274,panel,15);
    text(x+25,195,(i?"B":"A")+"    #"+loc.index,26,tone,760);
    text(x+534,195,t[2]+"   "+held+" / 48",23,ink,710,"end");
    // Crop the stone in the same local frame on both sides, with an 8 mm
    // border around the 240 × 120 mm sensor patch. The underlying geometry
    // and the sample coordinates both come from the displayed study.
    const [x0,x1,y0,y1,h]=pair.g.boxes[0],cx=x+163,cy=306,X=u=>cx+(u-loc.x)*1000,Y=v=>cy-(v-loc.y)*1000;
    const xl=Math.max(cx-128,X(x0)),xr=Math.min(cx+128,X(x1));
    const yt=Math.max(cy-68,Y(y1)),yb=Math.min(cy+68,Y(y0));
    rect(cx-128,cy-68,256,136,bg,4);
    rect(xl,yt,xr-xl,yb-yt,tone,0,.22);
    path([[xl,yb],[xr,yb],[xr,yt]],tone,2);
    path([[-90,35],[90,35],[90,-35],[-90,-35],[-90,35]].map(([u,v])=>[cx+u,cy+v]),ink,1.8,"5 5");
    for(const [u,v,z] of scan.points)dot(X(u),Y(v),z===h?5.8:4.4,z===h?tone:line);
    text(cx,409,t[5],15,mute,575,"middle");
    text(x+322,238,t[4],15,mute,570);
    text(x+533,238,t[3],15,mute,570,"end");
    for(const [j,mm] of pitches.entries()){
      const y=275+j*43,probability=data.predictions["Pitch"+mm+"-1731"][loc.index];
      text(x+322,y,mm+" mm",20,ink,600);
      text(x+533,y,(probability*100).toFixed(1)+"%",23,j===2?tone:ink,700,"end");
    }
    for(let d=0;d<48;d++){
      const flag=pair.draws[d][i];
      rect(x+322+(d%24)*9,380+Math.floor(d/24)*10,7.1,7.1,flag?line:tone,1.8);
    }
  }
  text(34,485,t[6],31,ink,730);
  text(34,520,t[7],19,mute,550);
  rect(28,544,1144,238,panel,15);
  text(54,591,t[8],18,mute,570);
  for(const [idx,mm] of pitches.entries()){
    dot(64,636+idx*52,7,colors[idx]);
    text(84,644+idx*52,mm+" mm",21,colors[idx],700);
  }
  for(const [j,scores] of metrics.entries()){
    const x=333+j*235;
    text(x,575,t[9+j],19,ink,700,"middle");
    text(x,600,t[j===3?14:13],16,mute,570,"middle");
    for(const [i,num] of scores.entries()){
      const winner=num===Math.min(...scores),y=643+i*52;
      if(winner)rect(x-96,y-30,192,44,colors[i],7,.13);
      text(x,y,num.toFixed(5),23,winner?colors[i]:ink,winner?770:535,"middle");
    }
  }
  const setup={en:"Seed 1731   ·   Ankle PD + upright",ko:"시드 1731   ·   발목 PD + 직립 토크",ja:"シード1731   ·   足首PD + 直立トルク"};
  text(34,815,"A / B   ·   "+setup[lang]+"   ·   2 ms",16,mute,570);
  text(1164,815,t[15],17,mute,570,"end");
  save("g1-foothold");
}
