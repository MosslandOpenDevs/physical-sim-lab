import {palette} from "../../ui/colors.js";
import {link} from "./controls.js";
import {names,coordinates,timed,downloadName,heading,gapLabel} from "./profile.js";
import {streams,study} from "../transfer/protocol.js";
import {aperture,channels,graph,spanFor,gapSpan,unit} from "./charts.js";

export function download(name,type,content){
  const blob=content instanceof Blob?content:new Blob([content],{type});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
export function traceCsv(state,runs){
  const rows=["case,controller,clearanceMm,timeMs,stepUs,dxMm,dyMm,frame,timeS,phase,depthMm,marginMm,"+
    "tipXmm,tipYmm,fit,forceN,fxN,fyN,fzN,txNmm,tyNmm,tzNmm,normalLoadN,contactX_m,contactY_m,contactZ_m,"+
    "q1Rad,q2Rad,q3Rad,q4Rad,q5Rad,q6Rad,q7Rad"+(timed?","+streams.slice(6).join(","):"")];
  const {clearanceMm,timeMs,dxMm,dyMm}=state.fixture;
  runs.forEach((run,i)=>{
    run.trace.forEach((s,frame)=>rows.push([i?"B":"A",state.policies[i],clearanceMm,timeMs,state.step,dxMm,dyMm,
      frame,s.time,s.phase,s.depth,s.margin,s.tip[0],s.tip[1],s.seated,s.forceN,...s.wrench,s.load,
      ...(s.point??[null,null,null]),...s.q,...(s.joints??[])].join(",")));
  });
  return rows.join("\r\n")+"\r\n";
}
export function runJson(state,runs){
  return JSON.stringify({version:1,engine:"MuJoCo WASM 4.1.0",view:link(state),
    model:"fr3-probe.mjb",modelSha256:runs[0].modelSha256,fixture:state.fixture,
    controlStepSeconds:.002,solverStepUs:state.step,windowSampleSeconds:.01,
    ...(timed?{study,sensingStartSeconds:1.88,sampleAt:"start of control tick",
      finalReading:"4 s endpoint is for display only",windowChannels:streams}:
      {triggerN:5,sampleAt:"reported at end of control tick"}),
    units:{tip:"mm, socket frame",center:"mm, socket frame",basis:"row-major plug orientation in socket frame",
      depth:"mm",margin:"mm",forceN:"N",load:"N, sum of normal loads",point:"m, world frame",
      tare:"raw stationary bias, N and N m",wrench:"tared Fx Fy Fz in N, Tx Ty Tz in N mm",
      q:"rad",time:"s",shiftX:"mm",shiftY:"mm",predictions:"mm",impulseNs:"N s",
      triggerTime:"s",peakTime:"s",...(timed?{window:"see windowChannels",
        joints:"target minus angle in mrad (1…7), then velocity in rad/s (1…7)"}:
        {window:"same channels as wrench, starting at 5 N trigger"})},
    runs:runs.map(({summary,window,modelHashes,predictions,tare,trace},i)=>({
      case:i?"B":"A",controller:state.policies[i],modelHashes,summary,window,predictions,tare,trace}))});
}

function surface(w,h,paint){
  const canvas=document.createElement("canvas");
  Object.assign(canvas.style,{width:w+"px",height:h+"px",position:"fixed",left:"-4000px",top:0});
  document.body.append(canvas);
  try{paint(canvas);return canvas;}
  finally{canvas.remove();}
}
export function saveFigure(state,runs,cards){
  const t=window.MossI18n?.t??(s=>s);
  const canvas=document.createElement("canvas");
  canvas.width=1800;canvas.height=1250;
  const ctx=canvas.getContext("2d");
  const fill=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const label=(s,x,y,width,size=27,color=palette.ink,weight=500)=>{
    ctx.fillStyle=color;ctx.font=weight+" "+size+"px system-ui, sans-serif";
    ctx.fillText(s,x,y,width);
  };
  const {clearanceMm,timeMs,dxMm,dyMm}=state.fixture;
  const theme=getComputedStyle(document.documentElement);
  const bg=theme.getPropertyValue("--page"),paper=theme.getPropertyValue("--panel");
  fill(bg,0,0,1800,1250);
  label(t(heading),64,64,1190,37,palette.ink,750);
  label((state.frame*.002).toFixed(3)+" s  ·  "+t({cut:"Cutaway",top:"Top view",gap:"Closest wall",arm:"Full arm"}[state.view]),
    1360,62,370,25,palette.muted);
  label([coordinates(dxMm,dyMm),t("Clearance per side")+" "+gapLabel(clearanceMm)+" mm",
    t("Time constant")+" "+timeMs+" ms",t("Physics step")+" "+state.step/1000+" ms"].join("     /     "),
    64,120,1672,27,palette.muted);
  const projection=state.view==="top"||state.view==="gap";
  runs.forEach((run,i)=>{
    const x=64+846*i;
    const color=i?palette.b:palette.a;
    const s=run.trace[state.frame];
    fill(paper,x,154,826,574);
    label((i?"B":"A")+"   "+t(names[state.policies[i]]),x+24,201,474,29,color,700);
    label(cards[i].get(".badge").textContent,x+500,201,300,24);
    const view=projection?surface(826,345,canvas=>aperture(canvas,s,clearanceMm,state.view,gapSpan(runs,state.frame))):
      cards[i].get(".viewport canvas");
    const width=Math.min(826,345*view.width/view.height);
    const height=Math.min(345,826*view.height/view.width);
    fill("#122839",x,224,826,345);
    ctx.drawImage(view,x+(826-width)/2,224+(345-height)/2,width,height);
    if(state.view==="cut"){
      const inset=surface(180,180,canvas=>aperture(canvas,s,clearanceMm,"inset"));
      ctx.drawImage(inset,x+648,240,160,160);
    }
    for(const [j,metric] of ["Tip depth","Fit margin","Force norm"].entries()){
      label(t(metric),x+24+265*j,621,245,23,palette.muted);
      label(cards[i].dd[j].textContent,x+24+265*j,680,245,33,color,650);
    }
  });
  fill(paper,64,754,1672,382);
  const signal=channels[state.channel]+"  /  "+unit(state.channel);
  label(signal,98,810,410,30,palette.ink,650);
  runs.forEach(({summary},i)=>{
    label((i?"B":"A")+"   "+t("Peak")+" |F|   "+summary.peakN.toFixed(1)+" N",690+520*i,810,500,25,i?palette.b:palette.a);
  });
  const plot=surface(810,145,canvas=>graph(canvas,runs,state.channel,spanFor(runs,state.inspect),state.frame));
  ctx.drawImage(plot,86,825,1628,290);
  label("Mossland Physical Simulation Lab    /    MuJoCo WASM 4.1.0    /    "+t("Simulated contact forces"),
    64,1189,1660,24,palette.muted);
  label("fr3-probe.mjb    SHA-256   "+runs[0].modelSha256,64,1227,1660,19,palette.muted);
  canvas.toBlob(blob=>download(downloadName+".png","image/png",blob));
}
