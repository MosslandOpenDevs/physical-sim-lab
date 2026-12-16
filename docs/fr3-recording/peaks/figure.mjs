// Render the measured samples and the four-second peak comparison as static SVG.
import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";

const file=name=>new URL(name,import.meta.url);
function read(name){
  const [head,...rows]=readFileSync(file(name),"utf8").trim().split(/\r?\n/);
  return rows.map(line=>{
    const fields=line.split(",");
    return Object.fromEntries(head.split(",").map((key,i)=>[key,Number(fields[i])]));
  });
}
const sweep=read("example.csv"),samples=read("window.csv");
const trials=[sweep[0],sweep[2]];
const peak=samples.reduce((a,b)=>a.wallBN>b.wallBN?a:b);
assert.deepEqual(trials.map(r=>r.phaseUs),[0,500]);
assert.equal(samples.length,65);
assert.equal(peak.wallBN,trials[1].peakBN);
assert.equal(peak.timeUs,trials[1].peakBUs);
const x=t=>70+(t-samples[0].timeUs)/16000*560;
const y=n=>285-n*.9;
const force=n=>n.toFixed(2);
const sign=n=>(n>0?"+":"−")+force(Math.abs(n));
const languages={
  en:["B · Wall load over 16 ms","Peaks over 4 s","Start","Simulation time (ms)","B peaks between two readings on the 0 µs clock."],
  ko:["B · 16 ms 동안의 벽면 하중","4초간 최대 하중","기록 시작","시뮬레이션 시각 (ms)","0 µs에 기록을 시작하면 B의 피크가 두 측정 시점 사이에 놓입니다."],
  ja:["B · 16 ms 間の壁面荷重","4 秒間の最大荷重","記録開始","シミュレーション時刻（ms）","0 µs から記録すると、B のピークが測定点の間に入ります。"]
};
for(const [lang,[title,table,start,axis,description]] of Object.entries(languages)){
  const ink="#eff6ff",quiet="#aec2d5",teal="#65e8d3",gold="#ffbd76",grid="#31465b",bg="#101d2d";
  const svg=[`<svg xmlns="http://www.w3.org/2000/svg" xml:lang="${lang}" viewBox="0 0 1080 368" width="1080" height="368" role="img" aria-labelledby="title desc">
<title id="title">${title} · ${table}</title>
<desc id="desc">${description}</desc>
<rect width="1080" height="368" rx="18" fill="${bg}"/>
<g fill="${ink}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="17" style="font-variant-numeric:tabular-nums">`];
  function label(a,b,s,attr=""){svg.push(`<text x="${a}" y="${b}" ${attr}>${s}</text>`);}
  const muted=`fill="${quiet}"`,middle='text-anchor="middle"',right='text-anchor="end"';
  const bold='font-weight="700"',heading=bold+' font-size="23"';
  function line(a,b,c,d,shade=grid){
    svg.push(`<path d="M${a} ${b}L${c} ${d}" stroke="${shade}"/>`);
  }
  function marker(a,b,late){
    svg.push(late?`<path d="M${a} ${b-6}l6 6 -6 6 -6 -6Z" fill="${teal}" stroke="${bg}"/>`:
      `<circle cx="${a}" cy="${b}" r="5" fill="${bg}" stroke="${gold}" stroke-width="2.4"/>`);
  }
  label(26,41,title,heading);label(702,41,table+" (N)",heading);line(667,20,667,348);
  line(529,35,559,35,ink);label(570,41,"250 µs",muted);
  for(const k of [0,50,100,150,200]){
    line(70,y(k),630,y(k));
    label(59,y(k)+5,k,right+" "+muted);
  }
  label(35,79,"N",muted+" "+bold);
  for(let ms=2932;ms<=2946;ms+=2){
    line(x(ms*1000),285,x(ms*1000),291);
    label(x(ms*1000),311,ms,middle+" "+muted);
  }
  label(350,344,axis,middle+" "+muted);
  const path=samples.map(s=>x(s.timeUs)+","+y(s.wallBN).toFixed(3)).join(" ");
  svg.push(`<polyline points="${path}" fill="none" stroke="${ink}" stroke-linejoin="round" stroke-width="2.4"/>`);
  for(const row of samples){
    if(row.loggedAt0||row.loggedAt500)marker(x(row.timeUs),y(row.wallBN),!!row.loggedAt500);
  }
  const px=x(peak.timeUs),py=y(peak.wallBN);
  line(px,py-10,px,py-30,teal);line(px,py-30,px+26,py-30,teal);
  label(px+33,py-24,force(peak.wallBN)+" N",bold+` fill="${teal}" font-size="21"`);
  label(702,91,start,muted);line(702,110,1046,110);
  for(const [i,r] of trials.entries()){
    const cx=866+i*125;
    marker(cx-(i?47:35),85,!!i);label(cx+10,91,r.phaseUs+" µs",middle+" "+bold);
    label(cx,157,force(r.peakAN),middle+' font-size="22"');
    label(cx,215,force(r.peakBN),middle+' font-size="22"');
    label(cx,285,sign(r.deltaN),middle+' font-size="25" '+bold+` fill="${r.deltaN>0?teal:gold}"`);
  }
  label(702,157,"A",heading);label(702,215,"B",heading);
  line(702,240,1046,240);label(702,285,"B − A",heading);
  label(702,344,{en:"Recording interval",ko:"기록 간격",ja:"記録間隔"}[lang],muted);
  label(1046,344,"2 ms",right+" "+bold);
  svg.push("</g></svg>");
  const result=svg.join("\n")+"\n";
  if(process.argv.includes("--check"))assert.equal(readFileSync(file("trace-"+lang+".svg"),"utf8"),result);
  else writeFileSync(file("trace-"+lang+".svg"),result);
}
