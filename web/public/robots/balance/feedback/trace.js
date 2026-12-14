import {palette,exportChart} from "../plot.js";

export const range={start:[0,1000],all:[0,8000],fall:[3200,5200]};
export const events=[3662,4398];
export const names={torque:"Recorded torques",browser:"Original walk",target:"Recorded targets + PD",policy:"Walking policy + PD"};
export const modes=["browser","torque","target","policy"];
export const presets={reference:["browser","torque"],pair:["torque","target"],closed:["target","policy"]};
const t=s=>window.MossI18n.t(s);

export function distance(m){
  if(m===0)return "0 mm";
  if(m<1e-9)return (m*1e12).toPrecision(2)+" pm";
  if(m<1e-6)return (m*1e9).toPrecision(3)+" nm";
  if(m<.001)return (m*1e6).toPrecision(3)+" µm";
  if(m<.1)return (m*1e3).toPrecision(3)+" mm";
  return m.toFixed(3)+" m";
}
export function specFor(runs,view){
  const [from,to]=range[view.window];
  const theme=palette(),metric=view.metric;
  const log=metric==="deltaM";
  const colors=[theme.a,theme.b];
  let max=0;
  const curves=runs.map((run,i)=>{
    const v=run.series[metric].subarray(from/2,1+to/2);
    for(const value of v)if(Number.isFinite(value))max=Math.max(max,value);
    const values=log?Float64Array.from(v,x=>Math.log10(Math.max(1e-12,x))):v;
    return {values,color:colors[i],dashed:i===1};
  });
  const labels=log?[[-12,"≤1 pm"],[-9,"1 nm"],[-6,"1 µm"],[-3,"1 mm"],[0,"1 m"]]:undefined;
  const hi=log?1:metric==="pelvisZ"?1:Math.max(1,Math.ceil(max*1.08));
  return {
    from,to,lo:log?-12:0,hi,seconds:true,labels,threshold:log?-3:metric==="pelvisZ"?.5:null,
    curves,theme,marks:[],events:events.map((ms,i)=>({ms,color:i?theme.bad:theme.muted})),
  };
}
export function figure(studios,runs,view,label,spec){
  const canvas=document.createElement("canvas");
  canvas.width=1840;canvas.height=1450;
  const ctx=canvas.getContext("2d"),c=palette(),i=view.ms/2;
  const string=(s,x,y,size,color,w)=>{
    ctx.fillStyle=color;ctx.font="600 "+size+"px system-ui, sans-serif";
    ctx.fillText(s,x,y,w);
  };
  ctx.fillStyle=c.page;ctx.fillRect(0,0,1840,1450);
  string("MOSSLAND   /   G1   +   MUJOCO 4.1.0",48,60,25,c.a,900);
  string(t("G1 feedback replay"),48,130,49,c.ink,1400);
  string("t = "+(view.ms/1000).toFixed(3)+" s",1510,126,38,c.ink,280);
  for(let j=0;j<2;j++){
    const x=48+j*885,color=j?c.b:c.a;
    string((j?"B":"A")+"   ·   "+t(names[view.sides[j]]),x,203,33,color,840);
    studios.panels[j].capture(ctx,x,230,859,660);
    const s=runs[j].series;
    const summary="z = "+s.pelvisZ[i].toFixed(3)+" m   ·   "+t("Position error")+"   "+distance(s.deltaM[i]);
    string(summary,x,937,28,c.ink,837);
  }
  string(label,48,1010,29,c.ink,1420);
  exportChart(ctx,spec,view.ms,48,1032,1744,315);
  string(t("Recorded simulation")+"   ·   2 ms    /    "+t("No external push"),48,1404,22,c.muted,1070);
  ctx.textAlign="right";string(location.pathname,1792,1404,22,c.muted,680);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error()),"image/png"));
}
