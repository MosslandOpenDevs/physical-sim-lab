import {scanPlot,history,tr,percent,locationText,dot} from "./plots.js";
import {policy,count} from "./panels.js";
import {outcomes,code,summary,study} from "./protocol.js";
import {url,metrics} from "./state.js";
import {download} from "./record.js";

export function poster(v,data,detail,runs,p,images){
  const el=document.createElement("canvas");
  el.width=2100;el.height=1420;
  const c=el.getContext("2d");
  const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  function words(s,x,y,size,col=p.ink,weight=620,max=1970){
    c.font=weight+" "+size+"px system-ui,sans-serif";c.fillStyle=col;
    c.textAlign="left";c.textBaseline="alphabetic";c.fillText(s,x,y,max);
  }
  fill(0,0,2100,1420,p.page);
  words("MOSSLAND    /    "+study+"    /    #"+v.d,50,49,24,p.a,720);
  words(tr("Can the foot find support?"),48,119,52,p.ink,730,1260);
  words(dot(tr("Time"),v.ms+" ms",tr("Yaw"),detail.site.yaw+"°"),1390,60,28,p.muted,600,645);
  const [m,mu,r,dir]=data.spec.draws[v.d];
  words(dot(m.toFixed(1)+" kg","μ "+mu.toFixed(2),(m*r*9.81).toFixed(1)+" N",Math.round(dir*180/Math.PI)+"°"),
    1390,111,30,p.ink,620,645);
  for(const [i,img] of images.entries()){
    const x=48+1014*i,cfg=detail.pair[i],n=[detail.first,detail.second][i][0],tone=p.side[i];
    const sample=detail.positions[i],f=runs[i].trace[v.ms*1000/cfg.us];
    fill(x,156,990,688,p.panel);
    words(dot(i?"B":"A",locationText(sample)),x+24,208,32,tone,720,620);
    words(tr(outcomes[code(detail.draws[v.d][i])]),x+716,208,31,runs[i].summary.flags?p.bad:p.a,730,246);
    words(dot(policy(cfg),cfg.us/1000+" ms",tr("Supported"),count(n)),x+24,255,26,p.muted,560,935);
    const scale=Math.min(950/img.width,451/img.height);
    fill(x+20,278,950,451,p.surface);
    c.drawImage(img,x+495-img.width*scale/2,503.5-img.height*scale/2,img.width*scale,img.height*scale);
    const markers=[["Travel",(f.endSlideM*1000).toFixed(1)+" mm"],["Load tilt",(f.tilt*180/Math.PI).toFixed(1)+"°"],
      ["Normal force",f.normalN.toFixed(1)+" N"],["Support triangle",(f.area*1e6).toFixed(1)+" mm²"]];
    markers.forEach(([t,value],j)=>{
      words(tr(t),x+28+j*238,774,22,p.muted,550,222);words(value,x+28+j*238,816,29,p.ink,660,224);
    });
  }
  words(tr(metrics[v.metric]),52,906,29,p.ink,645,731);
  words("A  ━━━",780,906,26,p.a);words("B  ┅┅┅",937,906,26,p.b);
  c.save();c.translate(36,944);c.scale(2.05,2.05);
  history({c,w:533,h:168},v,runs,p);c.restore();
  words(dot(tr("Height samples"),v.pitch+" mm",tr("Different heights"),detail.changed+"/"+detail.scans[0].points.length),
    1180,906,28,p.ink,630,843);
  for(let i=0;i<2;i++){
    const x=1180+i*442,site=detail.positions[i];
    c.save();c.translate(x,956);c.scale(1.48,1.48);
    c.beginPath();c.rect(0,0,282,150);c.clip();
    scanPlot({c,w:282,h:150},detail,i,p);
    c.restore();
    words(dot(tr("Predicted"),percent(detail.predictions[i])),x,1227,25,p.side[i],635,420);
    words(dot(tr("Observed"),percent(summary(data,2000,3,site.index)[0]/48)),x,1272,25,p.ink,575,420);
  }
  words(dot(detail.method,tr("Ankle PD + upright"),"2 ms",tr("Seed"),v.seed),1180,1320,22,p.muted,590,845);
  words(tr("Left ankle and virtual load"),53,1332,24,p.muted,520,1060);
  words(url(v).href,53,1381,20,p.muted,470,1980);
  el.toBlob(blob=>{if(blob)download("g1-foothold.png",blob);},"image/png");
}
