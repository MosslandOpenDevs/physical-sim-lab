// Draw the signed support difference and the two directions of disagreement
// directly from the published CSV. All six panels share the same scales.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {figure,palettes} from "./study-svg.js";
const [cols,...records]=readFileSync(new URL("./public/robots/foothold/clocks/data/horizons.csv",import.meta.url),"utf8")
  .trimEnd().split("\n");
const selected=records.filter(r=>r.startsWith("all,6,5,")).map(line=>{
  const values=line.split(",");
  return Object.fromEntries(cols.split(",").map((k,i)=>[k,i===3||i===0?values[i]:Number(values[i])]));
});
const series=selected.filter(x=>x.rule==="time");
const votes=selected.filter(x=>x.rule==="votes");
const compare=[series.at(-1),votes[10],votes.at(-1)];
const format=n=>n.toLocaleString("en-US");
const net=r=>r.onlyB-r.onlyA;
assert.equal(series.length,21);
assert.equal(votes.length,21);
assert.ok(selected.every(r=>r.changed===r.onlyA+r.onlyB&&r.trials===124224));
const labels={
  en:["Two milliseconds reverse the lead","Matched drops at a 0.25 ms physics step. Only the torque update interval changes.",
    "Support count difference","B leads","A leads","Pairs with different verdicts","A only","B only","Total",
    "At 600 ms","At least 11 of 21","All 21","Checks every 2 ms from 560 to 600 ms. Each pair uses the same placement and load."],
  ko:["2 ms 차이로 앞서는 쪽이 바뀝니다","물리 계산 간격은 0.25 ms로 고정하고 토크를 갱신하는 주기만 바꿨습니다.",
    "지지 성공 횟수의 차이","B 우세","A 우세","판정이 갈린 횟수","A만 성공","B만 성공","합계",
    "600 ms 한 시점","21회 중 11회 이상","21회 모두","560~600 ms에 2 ms 간격으로 판정했습니다. 각 쌍의 위치와 하중은 같습니다."],
  ja:["2 msの差で優位な側が入れ替わる","物理計算の刻み幅を0.25 msに固定し、トルクの更新周期だけを変えました。",
    "支持条件を満たした回数の差","Bが優位","Aが優位","判定が分かれた回数","Aのみ","Bのみ","合計",
    "600 msの時点","21回中11回以上","21回すべて","560〜600 msの間、2 msごとに判定。各ペアの足の位置と荷重は同じです。"],
};
for(const [lang,t] of Object.entries(labels))for(const theme of Object.keys(palettes)){
  const {panel,bg,ink,mute,a,b,line,text,rect,path,save}=figure(lang,theme,657,t[0],t[1]+" "+t[12]);
  text(34,39,"G1   /   2,588 × 48   /   "+format(series[0].trials),17,a,740);
  text(34,91,t[0],39,ink,770);
  text(34,129,t[1],20,mute,520);
  for(const [i,color] of [a,b].entries()){
    rect(851+i*159,47,145,50,color,10,.13);
    text(923+i*159,80,i?"B  0.25 ms":"A  2 ms",22,color,730,"middle");
  }
  rect(26,156,1148,235,panel,15);
  text(49,193,t[2],23,ink,700);
  text(49,240,t[3],18,b,640);
  text(49,333,t[4],18,a,640);
  const middle=284,step=45.8,start=194;
  for(const [i,r] of series.entries()){
    const x=start+i*step,v=net(r),h=Math.abs(v)*.87,color=v>0?b:a;
    if(i>=19)rect(x-21,172,42,203,color,7,.08);
    rect(x-14,v>0?middle-h:middle,28,h,color,Math.min(4,h/2));
    if(i%5===0||i===19)text(x,369,r.value,17,mute,650,"middle");
    if(i>=19||[4,13].includes(i))text(x,v>0?middle-h-8:middle+h+19,
      (v>0?"B":"A")+"+"+Math.abs(v),16,color,740,"middle");
  }
  text(1159,369,"ms",16,mute,550,"end");
  path([[163,middle],[1134,middle]],line,1.6);
  rect(26,404,1148,202,panel,15);
  text(49,444,t[5],23,ink,710);
  for(const [i,color] of [a,b,mute].entries())text(913+114*i,444,t[6+i],17,color,710,"end");
  const scale=480/Math.max(...compare.map(r=>r.changed));
  for(const [i,r] of compare.entries()){
    const y=479+i*44;
    text(49,y+6,t[9+i],19,ink,620);
    rect(267,y-12,480,24,bg,3);
    rect(267,y-12,r.onlyA*scale,24,a,2);
    rect(267+r.onlyA*scale,y-12,r.onlyB*scale,24,b,2);
    for(const [j,count] of [r.onlyA,r.onlyB,r.changed].entries())
      text(913+114*j,y+7,format(count),22,[a,b,ink][j],j===2?760:620,"end");
  }
  text(35,637,t[12],17,mute,560);
  text(1160,637,"G1   /   560 – 600 ms",16,mute,675,"end");
  save("g1-clocks");
}
