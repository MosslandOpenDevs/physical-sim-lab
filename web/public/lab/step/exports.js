import {study,passes,scenarios} from "./protocol.js";
import {titleOf,scenarioName,outcomes,rowState} from "./analysis.js";
import {players,fix,query,target,clock,signed} from "./selection.js";
import {historyPlot,tr} from "./charts.js";

const axes=["X","Y","Z"],joint=["1","2","3","4","5","6","7"];
const fields=[
  "side","controller","seed","scenario","dxMm","dyMm","clearanceMm","timeMs",
  "frame","timeS","phase","depthMm","gapMm","seated","wristForceN","normalSumN",
  "fxN","fyN","fzN","txNmm","tyNmm","tzNmm",...axes.map(d=>"tip"+d+"Mm"),
  ...axes.map(d=>"plugCenter"+d+"Mm"),...Array.from({length:9},(_,i)=>"rotation"+i),
  ...joint.map(i=>"q"+i+"Rad"),...joint.map(i=>"error"+i+"Mrad"),...joint.map(i=>"dq"+i+"RadS"),
  ...axes.map(d=>"strongestContactWorld"+d+"M"),
];
export function traceCSV(fixture,entries){
  const lines=[fields.join(",")];
  for(const {side,player,trace} of entries){
    const {controller,seed,scenario}=player;
    const {dxMm,dyMm,clearanceMm,timeMs}=fixture;
    for(const [frame,s] of trace.entries()){
      const row=[side,controller,seed,scenario,dxMm,dyMm,clearanceMm,timeMs,frame,
        s.time,s.phase,s.depth,s.margin,s.seated,s.forceN,s.load,
        ...s.wrench,...s.tip,...s.center,...s.basis,...s.q,...s.joints,...(s.point??[null,null,null])];
      if(row.length!==fields.length)throw new Error("Wrong trajectory format");
      lines.push(row.join(","));
    }
  }
  return lines.join("\n")+"\n";
}
export function record(v,data,runs,rows,verified){
  const entries=players(v).map((player,i)=>{
    const r=runs[i];
    return {side:i?"B":"A",player,integrationUs:scenarios[player.scenario].us,
      networkCalls:passes(player.controller),networkSha256:r.networkSha256,
      focusWorldM:r.focus,tareSI:r.tare,
      samples:r.window.map(s=>s.slice(0,6)),received:r.values?Array.from(r.values):null,
      estimatesMm:r.path,summary:r.summary,reference:rows?.[i]??null,trace:r.trace};
  });
  return {version:1,study,modelSha256:data.meta.modelSha256,engine:data.meta.engine,
    modelsSha256:data.hashes["models.json"],dataHashes:data.hashes,
    fixture:fix(v),gridIndex:v.index,query:query(v).toString(),selectedFrame:v.frame,
    matched:verified,stepSeconds:.002,sensing:{start:1.88,interval:.01,count:25,lastValidIfFrozen:19},
    hold:{first:1900,last:2000,depthAtLeastMm:24,wallGapAtLeastMm:0},
    units:{depth:"mm",margin:"mm",forceN:"N",load:"N",time:"s",wrench:"N,N,N,N mm,N mm,N mm",
      point:"world m",center:"socket mm",tip:"socket mm",basis:"socket frame, row major",
      q:"7 angles in rad",joints:"7 control target errors in mrad then 7 velocities in rad/s",
      received:"25 wrist samples, then side clearance in mm"},
    entries};
}
export function save(name,content,type){
  const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
  const a=document.createElement("a");a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function savePair(type,v,data,runs,rows,verified){
  const bundle={...record(v,data,runs,rows,verified),url:target(v).href};
  if(type==="csv")save("fr3-step.csv",traceCSV(bundle.fixture,bundle.entries),"text/csv");
  else save("fr3-step.json",JSON.stringify(bundle),"application/json");
}
export function figure(v,views,trials,p,verified){
  const canvas=document.createElement("canvas");
  canvas.width=1920;canvas.height=1460;
  const c=canvas.getContext("2d");
  c.fillStyle=p.page;c.fillRect(0,0,canvas.width,canvas.height);
  const f=fix(v);
  const words=(s,x,y,size=26,color=p.ink,weight=550,width=1750)=>{
    c.fillStyle=color;c.font=weight+" "+size+"px -apple-system,system-ui,sans-serif";
    c.fillText(s,x,y,width);
  };
  words("MOSSLAND   /   FR3   /   "+study+"    •    #"+v.index,62,62,25,p.a,700);
  words(tr("One prediction or sixteen?"),62,138,58,p.ink,700);
  words("X "+signed(f.dxMm)+" mm     Y "+signed(f.dyMm)+" mm     "+tr("Side gap")+" "+f.clearanceMm+" mm     "+
    tr("Contact")+" "+f.timeMs+" ms     •     "+clock(v.frame),62,193,29,p.muted);
  for(const [i,player] of players(v).entries()){
    const x=62+i*912,s=trials[i].trace[v.frame],r=trials[i].summary;
    c.fillStyle=p.panel;c.fillRect(x,230,884,675);
    const name=(i?"B":"A")+"    "+tr(titleOf[player.controller]);
    words(name,x+29,284,36,p.side[i],680,530);
    words(tr(outcomes[rowState(r)]),x+610,284,28,r.held?p.a:p.danger,630,240);
    const seed=player.seed?"     /     "+tr("Seed")+" "+player.seed:"";
    words(tr(scenarioName[player.scenario])+seed,x+29,327,25,p.muted,530,840);
    const img=v.view==="section"?views[i].section:views[i].robot.querySelector("canvas");
    const factor=Math.min(854/img.width,390/img.height);
    c.fillStyle=p.field;c.fillRect(x+14,353,856,398);
    c.drawImage(img,x+(884-img.width*factor)/2,357+(390-img.height*factor)/2,img.width*factor,img.height*factor);
    const terms=[["Tip depth",s.depth.toFixed(3)+" mm"],["Wall gap",s.margin===null?"—":s.margin.toPrecision(4)+" mm"],["Wrist force",s.forceN.toFixed(2)+" N"]];
    terms.forEach(([label,value],j)=>{
      words(tr(label),x+29+288*j,804,22,p.muted,520,255);
      words(value,x+29+288*j,855,30,p.ink,700,255);
    });
  }
  words(tr(({depth:"Depth · mm",forceN:"Force · N",margin:"Wall gap · mm"})[v.metric]),66,971,29,p.ink);
  words("A  ━━━",1450,971,27,p.a);words("B  ┅┅┅",1660,971,27,p.b);
  c.save();c.translate(43,1000);c.scale(2.1,2.1);c.font="500 12px system-ui,sans-serif";c.textBaseline="middle";
  historyPlot({c,w:864,h:141},v,trials,p);c.restore();
  words(tr("A hold requires 24 mm of depth and no wall overlap for the final 200 ms."),62,1350,24,p.muted,500,1250);
  words(tr(verified?"Archive match":"Unverified replay"),1410,1350,24,verified?p.a:p.danger,580,460);
  words(target(v).href,62,1411,20,p.muted,480,1780);
  canvas.toBlob(blob=>{if(blob)save("fr3-step.png",blob);});
}
