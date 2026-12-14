// Static data graphics are generated from numerical reports for GitHub's
// two color schemes. Keep the same scales and geometry for every language.
import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";

export const palettes={
  dark:["#091520","#122631","#eff6f9","#b0c4d4","#68efcc","#ffb16f","#2c4859","#b2abff","#fb8e92"],
  light:["#edf4f7","#ffffff","#142d3c","#466071","#006c57","#a14303","#d3e2e9","#5051b3","#b53441"],
};
const escape=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const n=x=>Number(Number(x).toFixed(2));
export function figure(lang,theme,height,headline,desc){
  const [bg,panel,ink,mute,a,b,line,third,bad]=palettes[theme];
  const out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 '+height+'" width="1200" height="'+height+'" lang="'+lang+'" role="img" aria-labelledby="title description">',
    '<title id="title">'+escape(headline)+'</title>','<desc id="description">'+escape(desc)+'</desc>',
    '<g font-family="system-ui, sans-serif" style="font-variant-numeric:tabular-nums">'];
  const rect=(x,y,w,h,fill,r=0,opacity=1)=>out.push('<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" rx="'+r+'" fill="'+fill+'" opacity="'+opacity+'"/>');
  const text=(x,y,s,sz,color=ink,weight=600,align="start")=>out.push('<text x="'+n(x)+'" y="'+n(y)+'" font-size="'+sz+'" font-weight="'+weight+'" fill="'+color+'" text-anchor="'+align+'">'+escape(s)+'</text>');
  const dot=(x,y,r,color)=>out.push('<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+r+'" fill="'+color+'"/>');
  const path=(points,color,width,dash="",fill="none",opacity=1)=>out.push('<path d="M'+points.map(p=>p.map(n).join(",")).join(" L")+'" stroke="'+color+'" fill="'+fill+'" stroke-width="'+width+'" stroke-dasharray="'+(dash||"none")+'" opacity="'+opacity+'" stroke-linecap="round" stroke-linejoin="round"/>');
  function save(stem){
    const file=new URL("../docs/"+stem+(lang==="en"?"":"-"+lang)+"-"+theme+".svg",import.meta.url);
    const body=out.join("\n")+"\n</g></svg>\n";
    if(process.argv.includes("--verify"))assert.ok(readFileSync(file,"utf8")===body,file.pathname);
    else writeFileSync(file,body);
  }
  rect(0,0,1200,height,bg,18);
  return {bg,panel,ink,mute,a,b,line,third,bad,rect,text,dot,path,save};
}
