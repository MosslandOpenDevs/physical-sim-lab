// Deterministic, standalone vector figure for GitHub and presentation slides.
import {readFile,writeFile} from "node:fs/promises";
const {rows}=JSON.parse(await readFile(new URL("./public/lab/study.json",import.meta.url)));
const canvas=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1240 524" width="1240" height="524" role="img" aria-labelledby="title desc">',
  '<title id="title">FR3 insertion load across signed offsets</title>',
  '<desc id="desc">Three plots compare direct and search peak normal loads. Red ticks indicate a higher peak after search.</desc>',
  '<rect width="1240" height="524" fill="#101f2a" rx="14"/>','<g font-family="Arial, sans-serif">'];
const text=(x,y,value,size=17,fill="#b1c6d3",weight=400,align="start")=>
  canvas.push(`<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" text-anchor="${align}">${value}</text>`);
const line=(x,y,x2,y2,color="#36505f",width=1)=>
  canvas.push(`<path d="M${x} ${y} L${x2} ${y2}" stroke="${color}" stroke-width="${width}"/>`);
const white="#edf3f6",a="#72e1d0",b="#ffb878",red="#ff806c";
text(35,50,"FR3   /   Peak normal load by target offset",31,white,700);
text(35,85,"101 offsets per panel   ·   2 ms simulation step   ·   4 s per run",19);
line(900,41,937,41,a,4);text(947,47,"Direct",19,a,600);
line(1043,41,1080,41,b,4);text(1090,47,"Search",19,b,600);
line(900,72,900,86,red,3);text(917,86,"Search exceeds direct by > 0.001 N",17,red);
for(const [panel,time] of [10,20,30].entries()){
  const paired=rows.filter(row=>row.timeMs===time);
  const groups=["Direct","Search"].map(c=>paired.filter(r=>r.controller===c));
  const left=80+panel*390;
  const x=mm=>left+(mm+5)*33;
  const y=n=>390-n*1.34;
  text(left,138,time+" ms",24,white,700);
  let count=0;
  for(const n of [0,40,80,120,160]){
    line(left,y(n),x(5),y(n));
    text(left-9,y(n)+5,n,15,"#9eb4c1",400,"end");
  }
  for(const mm of [-5,-2.5,0,2.5,5]){
    line(x(mm),y(0),x(mm),y(160));
    text(x(mm),431,mm,16,"#9eb4c1",400,"middle");
  }
  groups.forEach((trials,index)=>{
    const points=trials.map(r=>x(r.offset).toFixed(1)+","+y(r.peakN).toFixed(2));
    canvas.push(`<polyline points="${points.join(" ")}" stroke="${index?b:a}" stroke-width="3" fill="none" stroke-linejoin="round"/>`);
  });
  groups[1].forEach((r,i)=>{
    if(r.peakN>groups[0][i].peakN+.001){
      count++;line(x(r.offset),395,x(r.offset),406,red,2.5);
    }
  });
  text(x(5),136,count+" higher peaks",17,red,400,"end");
  text(left,488,"Offset (mm)",17);
}
text(22,160,"N",18,white,700);
canvas.push("</g>","</svg>");
await writeFile(new URL("../docs/fr3-load.svg",import.meta.url),canvas.join("\n")+"\n");
