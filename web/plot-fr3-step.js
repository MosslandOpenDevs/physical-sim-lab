// Same five controllers, same 1,024 fixtures, three independent fits.
// Both endpoints show total holds, not necessarily the same surviving trials.
import {readFileSync,writeFileSync} from "node:fs";
import {seeds,learned} from "./public/lab/step/protocol.js";
import {paired,checkAnalysis} from "./public/lab/step/analysis.js";

const data=checkAnalysis(JSON.parse(readFileSync(new URL("./public/lab/step/data/report.json",import.meta.url))).layers);
const copy={
  en:["What does a 50 ms freeze cost?","Holds out of 1,024 at a 0.25 ms physics step. Each column uses one training seed.",
    "Full signal","Last five readings frozen","Seed","Direct regression","Flow · 1 step","Flow · 16 steps","MeanFlow","MeanFlow + direction",
    "Direct regression · seed 1731","lost","gained","held in both","held in neither"],
  ko:["신호가 50 ms 멈추면 얼마나 달라질까?","계산 간격 0.25 ms에서 1,024건 중 안착을 유지한 횟수입니다. 열마다 학습 시드가 다릅니다.",
    "정상 신호","마지막 5개 표본 정지","시드","직접 회귀","플로 · 1회","플로 · 16회","MeanFlow","MeanFlow + 방향 손실",
    "직접 회귀 · 시드 1731","정상에서만 유지","정지 때만 유지","모두 유지","모두 실패"],
  ja:["信号が50 ms止まると、結果はどう変わる？","時間刻み0.25 msで、1,024件のうち挿入を維持できた回数です。列ごとに学習シードが異なります。",
    "通常信号","最後の5点を固定","シード","直接回帰","フロー・1回","フロー・16回","MeanFlow","MeanFlow ＋ 方向損失",
    "直接回帰・シード1731","通常時のみ維持","停止時のみ維持","両方で維持","両方で失敗"],
};
const color={
  dark:["#0b1720","#132734","#f0f6f9","#afc4d3","#67eed7","#ffaf67","#2c4a5c","#a3b8ff"],
  light:["#f2f7fa","#ffffff","#122d3d","#445f70","#006755","#9f4308","#d3e2ea","#4850b5"],
};
for(const [lang,labels] of Object.entries(copy))for(const [theme,palette] of Object.entries(color)){
  const [bg,card,ink,mute,full,frozen,grid,shared]=palette;
  const svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 710" width="1200" height="710" lang="'+lang+'" role="img" aria-labelledby="headline explain">',
    '<title id="headline">'+labels[0]+'</title>','<desc id="explain">'+labels[1]+'</desc>',
    '<g font-family="system-ui, sans-serif" style="font-variant-numeric:tabular-nums">'];
  const box=(x,y,w,h,fill,r=0)=>svg.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>');
  const t=(x,y,s,size,fill=ink,weight=600,anchor="start")=>svg.push('<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+s+'</text>');
  const circle=(x,y,r,fill)=>svg.push('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>');
  const axis=[283,587,891],span=246;
  box(0,0,1200,710,bg,18);
  t(34,42,"FR3    /    25 × 6    /    240 ms",17,full,720);
  t(34,93,labels[0],38,ink,720);
  t(34,131,labels[1],21,mute,480);
  box(27,158,1146,390,card,15);
  circle(53,191,7,full);t(69,197,labels[2],17,ink);
  box(46,214,14,14,frozen,2);t(69,227,labels[3],17,ink);
  for(const [column,seed] of seeds.entries()){
    const x=axis[column];
    t(x+span/2,195,labels[4]+" "+seed,21,ink,670,"middle");
    for(const n of [0,512,1024]){
      const a=x+span*n/1024;
      box(a,232,1,295,grid);
      t(a,224,n.toLocaleString("en-US"),15,mute,540,"middle");
    }
  }
  for(const [j,method] of learned.entries()){
    const y=261+j*60;
    t(46,y+7,labels[5+j],lang==="en"?19:18,ink,620);
    for(const [column,seed] of seeds.entries()){
      const id=method+"-"+seed;
      const m=data.clean[id].held,k=data.frozen[id].held;
      const x=axis[column],a=x+span*m/1024,b=x+span*k/1024;
      box(x,y-1,span,2,grid);
      box(Math.min(a,b),y-3,Math.abs(a-b),6,mute,3);
      circle(a,y,8,full);box(b-6,y-6,12,12,frozen,1);
      t(a+14,y+7,m,19,full,700);
      t(b-12,y+7,k,19,frozen,700,"end");
    }
  }
  const id="Regressor-1731";
  const [neither,lost,gained,both]=paired(data.clean[id].codes,data.frozen[id].codes);
  t(34,588,labels[10],20,ink,700);
  let x=35;
  const counts=[lost,gained,both,neither],tones=[full,frozen,shared,mute];
  for(const [i,n] of counts.entries()){
    const w=1130*n/1024;
    box(x,607,w-2,21,tones[i],2);x+=w;
    const z=36+i*282;
    box(z,655,11,18,tones[i],2);
    t(z+22,672,n,24,tones[i],720);
    t(z+81,672,labels[11+i],18,ink,540);
  }
  svg.push("</g></svg>");
  const suffix=lang==="en"?"":"-"+lang;
  writeFileSync(new URL("../docs/fr3-step"+suffix+"-"+theme+".svg",import.meta.url),svg.join("\n")+"\n");
}
