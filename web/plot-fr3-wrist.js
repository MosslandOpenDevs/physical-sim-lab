// Three matched curves. Each point represents 1,024 trials and one seed.
import {readFileSync} from "node:fs";
import {palettes,figure} from "./study-svg.js";
import {augmented,seeds,delays,delayKey,signature} from "./public/lab/wrist/protocol.js";
import {changes} from "./public/lab/wrist/analysis.js";

const load=file=>JSON.parse(readFileSync(new URL("./public/lab/wrist/data/"+file,import.meta.url)));
const layers={...load("report.json").layers,...load("duration.json").layers};
const words={
  en:["A longer outage changes the ranking","Holds out of 1,024. Both models trained with simulated outages of up to 50 ms.",
    "MLP","Transformer","Seed","Outage at the end of the probe","At 50 ms","At 80 ms","Training with outages · transformer · 50 ms · seed 1731",
    "New holds","Lost holds","Held in both","Neither held"],
  ko:["신호 정지 시간이 길어지면 순위가 바뀝니다","1,024건 중 안착을 유지한 횟수입니다. 두 모델 모두 학습 중 최대 50 ms의 신호 정지를 경험했습니다.",
    "MLP","트랜스포머","시드","접촉 탐색이 끝나기 직전 신호가 멈춘 시간","50 ms 정지","80 ms 정지","신호 정지 학습 전후 비교 · 트랜스포머 · 50 ms 정지 · 시드 1731",
    "새로 성공","새로 실패","모두 유지","모두 실패"],
  ja:["信号が長く止まると順位が逆転","1,024件のうち挿入状態を維持した回数です。両モデルとも学習中に最長50 msの信号停止を経験しました。",
    "MLP","トランスフォーマー","シード","接触探索の終わりに信号が停止した時間","50 ms停止","80 ms停止","信号停止の学習による変化 · トランスフォーマー · 50 ms停止 · シード1731",
    "成功に転じた","失敗に転じた","両方で維持","どちらも失敗"],
};
for(const [lang,t] of Object.entries(words))for(const theme of Object.keys(palettes)){
  const {bg,panel,ink,mute,a,b,line,third,bad,rect,text,dot,path,save}=figure(lang,theme,735,t[0],t[1]);
  text(34,40,"FR3   /   13 × 2 × 3   /   79,872",17,a,720);
  text(33,92,t[0],38,ink,740);
  text(34,130,t[1],20,mute,510);
  dot(45,167,7,a);
  text(62,174,t[2],20);
  rect(158,160,14,14,b,2);
  text(183,174,t[3],20);
  text(1166,174,t[5],18,mute,570,"end");
  for(const [column,seed] of seeds.entries()){
    const x=28+386*column;
    const left=x+54,end=x+342,top=259,bottom=437;
    const X=ms=>left+(end-left)*ms/120;
    const Y=n=>bottom-(bottom-top)*n/1024;
    rect(x,195,372,365,panel,15);
    text(x+21,231,t[4]+" "+seed,22,ink,690);
    for(const n of [0,256,512,768,1024]){
      text(left-9,Y(n)+5,n,15,mute,550,"end");
      path([[left,Y(n)],[end,Y(n)]],line,1.1);
    }
    for(const ms of [0,20,50,80,100,120]){
      if([50,80].includes(ms)){
        rect(X(ms)-9,top,18,bottom-top,mute,3,.12);
        path([[X(ms),top],[X(ms),bottom]],mute,1,"4 4");
      }
      text(X(ms),459,ms,16,ms===50||ms===80?ink:mute,620,"middle");
    }
    const series=augmented.map(method=>delays.map(ms=>layers[delayKey(ms)][signature(method,seed)].held));
    for(const [i,list] of series.entries()){
      const color=i?b:a;
      const points=list.map((n,j)=>[X(delays[j]),Y(n)]);
      path(points,color,3.2,i?"6 5":"");
      for(const [u,v] of points){
        if(i)rect(u-4,v-4,8,8,color,1);
        else dot(u,v,4.5,color);
      }
    }
    for(const [row,index] of [5,8].entries()){
      const y=494+row*32;
      text(x+22,y,t[6+row],17,mute,560);
      dot(x+184,y-6,5.8,a);text(x+198,y,series[0][index],20,a,680);
      rect(x+268,y-12,12,12,b,2);text(x+290,y,series[1][index],20,b,680);
    }
  }
  const {gained,lost,both,neither}=changes(layers,"tail","Attention","AttentionBurst",1731);
  text(34,607,t[8],21,ink,670);
  let start=35;
  for(const [i,n] of [gained,lost,both,neither].entries()){
    const color=[a,bad,third,mute][i],width=1130*n/1024,x=35+i*285;
    rect(start,632,width-2,19,color,2);start+=width;
    rect(x,679,11,18,color,2);
    text(x+22,696,n,24,color,700);
    text(x+78,696,t[9+i],18,ink,560);
  }
  save("fr3-wrist");
}
