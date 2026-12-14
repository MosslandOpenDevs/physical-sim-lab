// Regenerate the localized, self-contained SVGs directly from the trial rows.
import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {loadFiles} from "./fr3-weights.js";
import {parseResults,groupResults,keyOf} from "./public/lab/probe/results.js";
import {policies} from "./public/lab/transfer/protocol.js";

const {asset}=loadFiles("transfer");
const steps=[2000,1000,500,250];
const tables=["scores","dt-1000us","dt-500us","dt-250us"].map(name=>
  groupResults(parseResults(String(asset(name+".csv"))),policies));
for(const table of tables){
  assert.equal(table.length,1024);
  assert.ok(table.every((row,i)=>keyOf(row.Repeat)===keyOf(tables[0][i].Repeat)));
}
const families=["Wrench","Joints","Fusion"];
const titles={
  en:["Which corrections survive a change of step?",
    "Holds across 1,024 matched settings. The 0.25 ms step was excluded from training and validation.",
    "Trained at 2 ms","Trained at 2, 1 and 0.5 ms","Input","Force + torque","Joints","All signals",
    "Held at 0.25 ms","16 × 16 offsets at 0.375 mm clearance per side and a 13 ms contact time constant.",
    "Joints","All signals","Fixed","Mixed","Only the highlighted squares held for the full 200 ms. X increases to the right and Y downward."],
  ko:["적분 간격이 바뀌어도 안착을 유지할 수 있을까요?",
    "동일한 1,024개 조건에서 안착을 유지한 횟수입니다. 0.25 ms는 학습과 검증에 사용하지 않았습니다.",
    "2 ms로 고정해 학습","2, 1, 0.5 ms를 섞어 학습","입력","힘·토크","관절","전체 신호",
    "0.25 ms에서 안착을 유지한 위치","한쪽 틈새 0.375 mm, 접촉 시정수 13 ms에서 위치 오차 16 × 16개를 비교합니다.",
    "관절","전체 신호","고정","혼합","색이 있는 칸은 마지막 200 ms 동안 안착을 유지한 위치입니다. X는 오른쪽, Y는 아래쪽으로 커집니다."],
  ja:["積分刻みが変わっても挿入を維持できる？",
    "共通の1,024条件で挿入を維持できた回数です。0.25 msは学習にも検証にも使っていません。",
    "2 msに固定して学習","2、1、0.5 msを混ぜて学習","入力","力・トルク","関節","全信号",
    "0.25 msで挿入を維持できた位置","片側のすきま0.375 mm、接触の時定数13 msで16 × 16通りの位置ずれを比較します。",
    "関節","全信号","固定","混合","色付きのマスは最後の200 msの間、挿入を維持できた位置です。Xは右向き、Yは下向きに増加します。"],
};
const themes={
  dark:{ink:"#f0f7fb",muted:"#b2c4d3",bg:"#0b1823",card:"#172c3b",line:"#365061",special:"#1c3b4d",a:"#66dfc5",b:"#ffbb7b"},
  light:{ink:"#142737",muted:"#425a6b",bg:"#ffffff",card:"#edf3f7",line:"#c1d1dc",special:"#dfedf6",a:"#00715d",b:"#aa4b08"},
};
function make(lang,scheme){
  const c=themes[scheme],s=titles[lang];
  const document=[
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="982" viewBox="0 0 1200 982" role="img" aria-labelledby="title desc" lang="'+lang+'">',
    '<title id="title">'+s[0]+'</title>','<desc id="desc">'+s[1]+'</desc>',
    '<g font-family="system-ui,sans-serif">',
  ];
  function text(x,y,label,size=18,color=c.ink,weight=550,align="start"){
    document.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+
      '" text-anchor="'+align+'">'+label+'</text>');
  }
  function block(x,y,w,h,color,r=2){
    document.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+color+'" rx="'+r+'"/>');
  }
  block(0,0,1200,982,c.bg,16);
  text(36,43,"FR3   /   20 CHANNELS   /   MUJOCO 4.1.0",16,c.a,750);
  text(36,88,s[0],34,c.ink,750);
  text(36,124,s[1],18,c.muted);
  block(38,156,22,12,c.a);
  text(72,169,s[2],18,c.a,670);
  block(391,156,22,12,c.b);
  text(425,169,s[3],18,c.b,670);
  text(36,222,s[4],17,c.muted);
  for(const [i,us] of steps.entries()){
    const x=207+242*i;
    text(x+110,222,us/1000+" ms",19,c.ink,680,"middle");
    for(const [j,input] of families.entries()){
      const y=242+j*85;
      if(i===0)text(36,y+42,s[5+j],19,c.ink,640);
      block(x,y,226,73,i===3?c.special:c.card,8);
      for(const [k,key] of [input,input+"Mix"].entries()){
        const count=tables[i].filter(group=>group[key].held).length;
        const dy=y+16+k*28,color=k?c.b:c.a;
        block(x+14,dy,145,12,c.line);
        block(x+14,dy,Number((145*count/1024).toFixed(2)),12,color,1);
        text(x+209,dy+12,count,17,color,700,"end");
      }
    }
  }
  block(36,514,1128,1,c.line);
  text(36,558,s[8],26,c.ink,740);
  text(36,591,s[9],18,c.muted);
  const rows=tables[3].filter(({Repeat:r})=>r.clearanceMm===.375&&r.timeMs===13);
  assert.equal(rows.length,256);
  for(const [i,key] of ["Joints","JointsMix","Fusion","FusionMix"].entries()){
    const x=40+294*i,color=i%2?c.b:c.a;
    const label=s[10+Math.floor(i/2)]+" · "+s[12+i%2];
    text(x,643,label,17,c.ink,660);
    text(x+238,643,rows.filter(g=>g[key].held).length+" / 256",16,color,680,"end");
    for(const group of rows){
      const row=group[key],col=2*(row.dxMm+3.75),r=2*(row.dyMm+3.75);
      block(x+15*col,664+15*r,13,13,row.held?color:c.line,1.5);
    }
  }
  text(36,951,s[14],17,c.muted);
  document.push("</g></svg>");
  const file=lang==="en"?"fr3-transfer-"+scheme:"display/transfer-"+lang;
  writeFileSync(new URL("../docs/"+file+".svg",import.meta.url),document.join("\n")+"\n");
}
make("en","dark");
make("en","light");
make("ko","light");
make("ja","dark");
