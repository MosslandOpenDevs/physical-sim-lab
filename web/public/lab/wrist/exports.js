import {traceCSV,save} from "../step/exports.js";
import {historyPlot,tr} from "../step/charts.js";
import {rowState,outcomes} from "../step/analysis.js";
import {signed,clock} from "../step/selection.js";
import {signals as cases,study,grid} from "./protocol.js";
import {players,names,query,target,replaced} from "./view.js";
import {plot} from "./wave.js";

export function record(v,info,runs,references,verified){
  return {
    version:1,study,engine:info.meta.engine,modelSha256:info.meta.modelSha256,
    modelsSha256:info.hashes["models.json"],dataHashes:info.hashes,
    fixture:grid[v.index],gridIndex:v.index,selectedFrame:v.frame,
    query:v.b==="Local"?null:query(v).toString(),matched:verified,
    integrationUs:250,stepSeconds:.002,scenario:v.s,
    sensing:{start:1.88,interval:.01,count:25,firstStale:cases[v.s].start,
      length:cases[v.s].length,restored:v.restore},
    hold:{first:1900,last:2000,depthAtLeastMm:24,wallGapAtLeastMm:0},
    units:{time:"s",depth:"mm",margin:"mm",forceN:"N",load:"N",wrench:"N,N,N,N mm,N mm,N mm",
      point:"world m",tip:"socket mm",center:"socket mm",basis:"socket frame, row major",
      q:"7 angles in rad",joints:"7 control target errors in mrad then 7 velocities in rad/s",
      received:"25 wrist samples then side clearance in mm",pooling:"normalized weights of the 25 encoded tokens"},
    entries:players(v).map((p,i)=>{
      const run=runs[i];
      return {
        side:i?"B":"A",restoredIndex:replaced(v,i),player:{controller:p.method,seed:p.seed,scenario:p.scenario},
        networkSha256:run.digest,focusWorldM:run.focus,tareSI:run.tare,
        samples:run.window.map(w=>w.slice(0,6)),received:Array.from(run.input),
        pooling:run.pooling,summary:run.summary,original:references?.[i]??null,trace:run.trace,
      };
    }),
  };
}
export function trace(bundle){
  const csv=traceCSV(bundle.fixture,bundle.entries).trimEnd().split("\n");
  const labels="restoredIndex,commandXmm,commandYmm,receivedFxN,receivedFyN,receivedFzN,receivedTxNmm,receivedTyNmm,receivedTzNmm,pooling";
  csv[0]+=","+labels;
  for(const [i,e] of bundle.entries.entries()){
    const s=e.summary;
    for(let j=0;j<2001;j++){
      const k=(j-940)/5;
      const window=Number.isInteger(k)&&k>=0&&k<25;
      const sensor=window?e.received.slice(k*6,k*6+6):Array(6).fill(null);
      csv[1+i*2001+j]+=","+[e.restoredIndex,s.shiftX,s.shiftY,...sensor,window?e.pooling?.[k]:null].join(",");
    }
  }
  return csv.join("\n")+"\n";
}
export function download(ext,bundle){
  if(ext==="csv")save("fr3-wrist.csv",trace(bundle),"text/csv");
  else save("fr3-wrist.json",JSON.stringify(bundle),"application/json");
}

export function figure(v,views,runs,p,verified){
  const canvas=document.createElement("canvas");
  canvas.width=2100;canvas.height=1296;
  const c=canvas.getContext("2d"),f=grid[v.index];
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const words=(str,x,y,sz,color=p.ink,weight=600,width=1940)=>{
    c.font=weight+" "+sz+"px -apple-system,system-ui,sans-serif";
    c.fillStyle=color;c.fillText(str,x,y,width);
  };
  box(0,0,canvas.width,canvas.height,p.page);
  words("MOSSLAND    /    FR3    /    "+study+"    •    #"+v.index,52,53,23,p.a,720);
  words(tr("When the wrist signal freezes"),50,121,50,p.ink,730,1200);
  const setting=tr(cases[v.s].label)+(v.restore<0?"":"    /    "+tr(v.pair?"Restored on B":"Restored")+" "+clock(940+5*v.restore));
  words(setting,1340,112,30,v.restore<0?p.ink:p.a,620,700);
  words("X "+signed(f.dxMm)+" mm    Y "+signed(f.dyMm)+" mm    •    "+tr("Side gap")+" "+f.clearanceMm+
    " mm    •    "+tr("Contact")+" "+f.timeMs+" ms    •    "+clock(v.frame),52,178,26,p.muted);
  words(tr("Received")+"  /  "+tr("Measured")+"  /  "+tr("Frozen"),1340,178,23,p.muted,550,695);
  for(const [i,player] of players(v).entries()){
    const x=50+635*i,s=runs[i].trace[v.frame],r=runs[i].summary;
    box(x,210,612,616,p.panel);
    const prefix=(i?"B":"A")+"    "+tr(names[player.method])+(v.pair?"   ·   "+tr(i?"Restored":"Frozen"):"");
    words(prefix,x+23,260,29,p.side[i],660,565);
    words(tr(outcomes[rowState(r)]),x+24,301,23,r.held?p.a:p.danger,630,308);
    if(player.seed)words(tr("Seed")+" "+player.seed,x+400,301,22,p.muted,550,170);
    const img=v.view==="section"?views[i].section:views[i].robot.querySelector("canvas");
    const scale=Math.min(592/img.width,365/img.height);
    box(x+10,324,592,368,p.field);
    c.drawImage(img,x+(612-img.width*scale)/2,324+(368-img.height*scale)/2,img.width*scale,img.height*scale);
    const terms=[["Tip depth",s.depth.toFixed(2)+" mm"],["Wrist force",s.forceN.toFixed(1)+" N"],["Final error",r.errorMm.toFixed(3)+" mm"]];
    terms.forEach(([name,value],j)=>{
      words(tr(name),x+20+196*j,738,20,p.muted,520,180);
      words(value,x+20+196*j,781,26,p.ink,670,180);
    });
  }
  box(1320,210,730,920,p.panel);
  c.save();c.translate(1340,230);c.scale(1.68,1.68);
  plot({c,w:410,h:524},v,runs,p);
  c.restore();
  words(tr(({depth:"Depth · mm",forceN:"Force · N",margin:"Wall gap · mm"})[v.metric]),53,872,27,p.ink);
  words("A  ━━━",960,872,24,p.a);words("B  ┅┅┅",1110,872,24,p.b);
  c.save();c.translate(32,901);c.scale(1.75,1.75);c.font="500 12px system-ui,sans-serif";c.textBaseline="middle";
  historyPlot({c,w:728,h:133},v,runs,p);c.restore();
  words(tr("A hold requires 24 mm of depth and no wall overlap for the final 200 ms."),52,1196,23,p.muted,500,1410);
  words(tr(verified?"Archive match":v.b==="Local"?"My commands":"Extra replay"),1540,1196,24,verified?p.a:p.b,630,480);
  words(v.b==="Local"?tr("Local commands are excluded from share links."):target(v).href,52,1255,20,p.muted,470,1980);
  canvas.toBlob(blob=>{if(blob)save("fr3-wrist.png",blob);});
}
