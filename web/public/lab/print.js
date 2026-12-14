import {relative,signals,stepSeconds} from "./timing.js";
import {tracePlot,colorsForPlot} from "./trace-plot.js";

export function comparisonFigure(panels,time,report,cutaway){
  const canvas=document.createElement("canvas");
  canvas.width=1800;canvas.height=1240;
  const ctx=canvas.getContext("2d");
  const t=window.MossI18n?.t??(text=>text);
  const colors=colorsForPlot();
  const {clock,frame,signal}=time;
  const first=panels[0].selection;
  const rectangle=(x,y,w,h,paint,r=0)=>{
    ctx.fillStyle=paint;
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  };
  function text(label,x,y,size,width,color=colors.ink,weight=500,align="left"){
    ctx.fillStyle=color;
    ctx.font=weight+" "+size+"px system-ui, sans-serif";
    ctx.textAlign=align;
    ctx.fillText(label,x,y,width);
  }
  const badge=clock.event==="elapsed"?(frame*stepSeconds).toFixed(3)+" s":
    t(({contact:"First contact",peak:"Peak load",retry:"First retry"})[clock.event])+"   "+relative(frame,clock);
  rectangle(0,0,1800,1240,colors.page);
  text("MOSSLAND   /   PHYSICAL SIMULATION LAB",64,48,21,690,colors.a,730);
  text("FR3   /   "+document.querySelector("h1").innerText,60,109,46,1100,colors.ink,720);
  text(badge,1740,92,34,550,colors.ink,660,"right");
  const runs=panels.map(p=>p.run);
  for(const [i,p] of panels.entries()){
    const accent=i?colors.b:colors.a;
    const x=60+850*i,at=frame+i*clock.delta;
    const {run,selection}=p,sample=run.trace[at];
    rectangle(x,146,830,584,colors.panel,20);
    rectangle(x+24,168,44,44,accent,8);
    text(p.letter,x+46,200,27,35,colors.page,760,"center");
    const offset=(selection.offset>0?"+":"")+selection.offset+" mm";
    text(t(selection.controller)+"   /   "+offset+"   /   "+selection.timeMs+" ms",x+88,201,28,530,colors.ink,640);
    text((at*stepSeconds).toFixed(3)+" s",x+803,201,27,170,accent,650,"right");
    const gradient=ctx.createRadialGradient(x+415,412,0,x+415,412,445);
    gradient.addColorStop(0,"#394f60");gradient.addColorStop(1,"#101d29");
    rectangle(x+14,230,802,332,gradient,12);
    if(!p.view?.capture(ctx,x+14,230,802,332)){
      rectangle(x+14,230,802,332,colors.field,12);
      text(t("3D view unavailable"),x+415,410,26,630,colors.muted,550,"center");
    }
    const labels=[["Tip depth",(sample.depth*1000).toFixed(2)+" mm"],
      ["Lateral error",(sample.lateral*1000).toFixed(3)+" mm"],["Normal load",sample.load.toFixed(1)+" N"]];
    for(const [j,[name,value]] of labels.entries()){
      text(t(name),x+30+j*265,597,22,244,colors.muted);
      text(value,x+30+j*265,638,34,244,accent,650);
    }
    rectangle(x+25,660,780,1,colors.line);
    text(t("Final")+"   /   "+t(p.state),x+30,703,25,420,colors.ink,650);
    text(t("Peak")+"   "+run.summary.peak.toFixed(1)+" N",x+802,703,24,320,colors.muted,540,"right");
  }
  const info=signals[signal];
  text(t(info.label)+"   /   "+info.unit,64,795,30,525,colors.ink,680);
  const extras=[cutaway?"Cutaway":"Full socket"];
  if(first.friction!==undefined)extras.push(first.tiltDeg+"°","μ "+first.friction);
  if(first.bias!==undefined)extras.push(t("Centroid bias")+" "+first.bias+" mm");
  text(extras.map(t).join("   ·   "),900,794,23,620,colors.muted,550,"center");
  for(const [i,c] of [colors.a,colors.b].entries()){
    const x=1455+i*157;
    ctx.strokeStyle=c;ctx.lineWidth=4;
    ctx.setLineDash(i?[11,7]:[]);ctx.beginPath();ctx.moveTo(x,785);ctx.lineTo(x+65,785);ctx.stroke();
    text(i?"B":"A",x+82,795,27,42,c,710);
  }
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(55,831);
  tracePlot(ctx,1690,282,runs,time,colors,2);
  ctx.restore();
  rectangle(60,1142,1680,1.5,colors.line);
  text(report.engine+"   ·   "+t("2 ms steps")+"   ·   "+t("Simulated contact forces"),62,1196,23,1060,colors.muted);
  text("SHA-256   /   "+report.modelSha256.slice(0,16)+"…",1738,1196,22,550,colors.muted,520,"right");
  return canvas;
}
