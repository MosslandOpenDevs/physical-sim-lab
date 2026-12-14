import {readFile,writeFile} from "node:fs/promises";
import {readTrials} from "./public/lab/feedback/data.js";
import {policies} from "./public/lab/feedback/policy.js";
import {frictionLevels,tilts,offsets,aggregate} from "./public/lab/stress/metrics.js";

const rows=[];
for(const friction of frictionLevels){
  const file="sweep-"+Math.round(friction*100)+".csv";
  rows.push(...readTrials(String(await readFile(new URL("./public/lab/stress/"+file,import.meta.url)))));
}
const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="677" viewBox="0 0 1240 677" role="img" aria-labelledby="title desc">',
  '<title id="title">FR3 final hold by commanded tilt and offset</title>',
  '<desc id="desc">Three matrices show the 0.20 second final hold classification at friction 0.5 and a 25 ms time constant. Bars on the right show held proportions across all friction and time settings for each tilt.</desc>',
  '<rect width="1240" height="677" rx="14" fill="#101f2a"/>','<g font-family="Arial, sans-serif">'];
const white="#edf3f6",muted="#a8bdcb",teal="#72e1d0",amber="#ffb878",slate="#344957";
const text=(x,y,label,size=17,color=muted,weight=400,align="start")=>svg.push(
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${align}">${label}</text>`);
const box=(x,y,w,h,color)=>svg.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`);
text(35,49,"FR3   /   Does the plug stay seated?",32,white,700);
text(35,82,"Each square represents one simulated trial. A hold requires 0.20 s of uninterrupted seating at the end.",18);
box(38,110,15,15,teal);text(63,124,"Held");
box(147,110,15,15,amber);text(172,124,"Seated for less than 0.20 s");
box(418,110,15,15,slate);text(443,124,"Failed at 4 s");
text(35,166,"Policy",16,muted,600);
text(217,166,"Tilt",16,muted,600,"end");
text(246,166,"Wrist offset (mm)   /   μ = 0.50   /   25 ms",16,muted,600);
text(935,166,"Held across all μ and times",16,muted,600);
for(const [j,name] of policies.entries()){
  const subset=rows.filter(r=>r.controller===name);
  const y=190+144*j;
  text(35,y+44,name,23,white,700);
  text(35,y+74,aggregate(subset).held+" / "+subset.length,17);
  for(const [i,tilt] of tilts.entries()){
    const cases=subset.filter(r=>r.tiltDeg===tilt);
    const slice=cases.filter(r=>r.friction===.5&&r.timeMs===25);
    const top=y+22*i;
    text(217,top+15,tilt+"°",16,muted,400,"end");
    for(const [k,r] of slice.entries())box(246+9*k,top,8,19,r.held?teal:r.seated?amber:slate);
    const {held,n}=aggregate(cases);
    box(935,top+3,188,13,slate);box(935,top+3,188*held/n,13,teal);
    text(1195,top+15,(100*held/n).toFixed(1)+"%",16,white,400,"end");
  }
}
for(const index of [0,15,35,55,70])text(250+index*9,621,offsets[index].toFixed(2),15,muted,400,"middle");
text(35,654,"Mossland Physical Simulation Lab   /   6,390 rollouts   ·   2 ms integration   ·   4 s per trial",16);
svg.push("</g>","</svg>");
await writeFile(new URL("../docs/fr3-stress.svg",import.meta.url),svg.join("\n")+"\n");
