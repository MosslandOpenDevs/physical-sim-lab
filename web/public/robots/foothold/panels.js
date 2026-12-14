import {args,key,seeds,predictorName,policyName,modes,terrainName,summary,sitesOf,locate,angles,flag} from "./protocol.js";
import {group,metrics,speeds,preset,pick,next} from "./state.js";
import {tr,pretty,percent,dot,locationText,prepare,mapPlot,scanPlot,auditPlot,calibration,cellAt} from "./plots.js";
import {download} from "./record.js";
import {$,one,text,twin,element,options,point,pressed} from "./widgets.js";

export const policy=c=>tr(policyName[modes[c.k]]);
const describe=c=>dot(policy(c),c.us/1000+" ms");
export const score=n=>n==null?"—":n.toFixed(4);
const both=["Neither","A only","B only","Both"];
export const count=n=>n+" / 48";
export function instruments(data,read,choose){
  const scans=twin("window",document.querySelector(".scans"));
  const maps=[$("leftMap"),$("rightMap")],draws=[];
  const inspection=data.contacts.examples[0];
  let detail,colors,region;
  const rows={};
  for(const method of args){
    const row=element($("performance"),"tr");
    const button=element(element(row,"td"),"button",predictorName[method]);
    button.onclick=()=>choose({method,pitch:method.startsWith("Pitch")?Number(method.slice(5)):40});
    rows[method]={button,cells:["brier","mae","auc","ece"].map(key=>({key,node:element(row,"td")}))};
  }
  for(let d=0;d<48;d++){
    const btn=element($("dots"),"button");
    btn.onclick=()=>choose({d});
    draws.push(btn);
  }
  function menu(){
    options("mode",Object.keys(group),k=>group[k]);
    options("metric",Object.keys(metrics),k=>metrics[k]);
    options("rate",speeds,r=>r+"×");
    options("controller",[0,1,2,3],k=>policyName[modes[k]]);
    options("dt",[2000,1000],n=>n/1000+" ms");
    for(const id of ["seed","modelSeed","shiftSeed"])options(id,seeds);
    for(const id of ["terrain","mapTerrain"])options(id,Object.keys(data.terrains),k=>terrainName[k]);
    for(const id of ["yaw","mapYaw"])options(id,angles,a=>a+"°");
    for(const name of args)text(rows[name].button,predictorName[name]);
  }
  function load(v,f){
    const counts=f.counts;
    draws.forEach((btn,j)=>{
      const [a,b]=f.draws[j],n=+!a+2*!b;
      const title=dot("#"+j,tr(both[n]));
      btn.dataset.code=n;
      text(btn,["×","A","B","✓"][n]);
      btn.setAttribute("aria-label",title);btn.title=title;pressed(btn,v.d===j);
    });
    $("key").replaceChildren();
    both.forEach((word,i)=>element($("key"),"span",tr(word)+" "+counts[i]));
    $("split").disabled=!f.list.some(d=>d!==v.d);
    const [m,mu,r,angle]=data.spec.draws[v.d];
    text("draw","#"+v.d+"    "+m.toFixed(1)+" kg");
    text("conditions",dot("μ "+mu.toFixed(2),(r*m*9.81).toFixed(1)+" N",(angle*180/Math.PI).toFixed(0)+"°"));
    $("conditions").title=tr("Friction, horizontal push and direction from world X");
  }
  function scansPanel(v,f,p){
    const size=f.scans[0].values.length;
    text("evidence",f.changed?dot(tr("Different heights"),f.changed+" / "+size):dot(tr("Identical heights"),size+" / "+size));
    text("patch",dot("240 × 120 mm",tr(predictorName[v.method])));
    scans.forEach((node,i)=>{
      const loc=f.positions[i],obs=summary(data,2000,3,loc.index)[0]/48,estimate=f.predictions[i];
      text(one(node,".location"),dot(i?"B":"A",locationText(loc)));
      text(one(node,".network"),tr(predictorName[v.method])+(args.indexOf(v.method)>2?"   /   "+tr("Seed")+" "+v.seed:""));
      scanPlot(prepare(one(node,"canvas")),f,i,p);
      text(one(node,".guess"),percent(estimate));
      text(one(node,".observed"),percent(obs));
      text(one(node,".error"),percent(Math.abs(estimate-obs)));
    });
    for(const btn of document.querySelectorAll("[data-pitch]"))pressed(btn,Number(btn.dataset.pitch)===v.pitch);
    $("example").disabled=!examples(v).length;
  }
  function examples(v){
    const main=data.positions[v.a].terrain;
    const order=[main,...Object.keys(data.terrains).filter(g=>g!==main)];
    return order.flatMap(g=>data.report.sampling[g][v.pitch].examples);
  }
  function describeSite(i){
    const v=read(),f=detail;
    const rates=f.pair.map(c=>summary(data,c.us,c.k,i)[0]);
    const estimate=data.predictions[f.method][i];
    const lines=[locationText(data.positions[i]),(v.mode==="sites"?tr("Observed"):"A")+" "+count(rates[0])];
    if(v.mode!=="sites")lines.push("B "+count(rates[1]));
    lines.push(tr("Predicted")+" "+percent(estimate));
    text("cell",dot(...lines));
  }
  function redrawMaps(hover){
    const v=read();
    for(const [i,node] of maps.entries())mapPlot(prepare(node),data,v,detail,i,colors,hover);
  }
  function mapsPanel(v,f){
    text("firstMap",dot("A",describe(f.pair[0])));
    text("firstCount",dot("#"+v.a,count(f.first[0])));
    const probability=v.mode==="sites";
    text("secondMap",probability?dot(tr("Predicted"),tr(predictorName[v.method])):dot("B",describe(f.pair[1])));
    text("secondCount",probability?dot("#"+v.b,percent(f.predictions[1])):dot("#"+v.a,count(f.second[0])));
    text("mapGuide",probability?"Choose a tile or use the arrow keys. The second map always predicts support with ankle PD and upright torque at 2 ms.":
      "Choose a tile to move both feet. The two maps show measured support counts.");
    for(const node of maps)node.dataset.strip=String(f.g.x.length===1||f.g.y.length===1);
    pressed($("mapA"),v.aim==="a");pressed($("mapB"),v.aim==="b");
    $("mapB").disabled=!probability;
    if(region!==f.g.name+f.site.yaw){
      const sites=sitesOf(data,v.a);
      options("site",sites.map(t=>t.index),i=>locationText(data.positions[i]));
      region=f.g.name+f.site.yaw;
    }
    $("site").value=v[v.aim];
    redrawMaps(null);describeSite(v[v.aim]);
  }
  function changeSite(i){
    const v=read();
    if(Number.isInteger(i)&&data.positions[i])choose({[v.mode==="sites"?v.aim:"a"]:i});
  }
  maps.forEach(node=>{
    function hit(e){
      const {g,site}=detail;
      const cursor=cellAt(node,g,...point(e));
      return cursor?locate(g,site.yaw,cursor.ix,cursor.iy):null;
    }
    node.onclick=e=>changeSite(hit(e));
    node.onpointermove=e=>{
      if(e.pointerType!=="mouse")return;
      const i=hit(e);
      if(i!==null){redrawMaps(i);describeSite(i);}
    };
    node.onpointerleave=()=>{redrawMaps(null);describeSite(read()[read().aim]);};
    node.onkeydown=e=>{
      const deltas={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
      if(!Object.hasOwn(deltas,e.key))return;
      e.preventDefault();
      const v=read(),g=detail.g,c=data.positions[v[v.aim]],[x,y]=deltas[e.key];
      changeSite(locate(g,c.yaw,Math.max(0,Math.min(g.x.length-1,c.ix+x)),Math.max(0,Math.min(g.y.length-1,c.iy+y))));
    };
  });
  const regionKey=(v,f)=>v.scale==="all"?"all":f.g.name;
  function scores(v,f,p){
    const which=regionKey(v,f);
    const layer=data.report.metrics[which][2000],result=layer[f.method];
    text("scope",dot(tr(which==="all"?"All terrains":terrainName[which]),pretty(result.sites)+" × 48",
      tr(policyName.AnkleUpright),"2 ms"));
    text("baseRate",dot(tr("Observed"),pretty(result.held)+" / "+pretty(result.sites*48),percent(result.held/(result.sites*48))));
    for(const method of args){
      const stats=layer[key(method,v.seed)],{button,cells}=rows[method];
      pressed(button,v.method===method);
      for(const {node,key} of cells)text(node,score(stats[key]));
    }
    calibration(prepare($("calibration")),result,p);
    text("finding",dot(tr(predictorName[v.method]),tr("Average prediction")+" "+percent(result.mean),
      tr("Observed")+" "+percent(result.held/(result.sites*48))));
  }
  function audit(p){
    for(const [id,pts,target] of [["native",inspection.nativePoints,"nativeValue"],["wasm",inspection.frame.points,"webValue"]]){
      auditPlot(prepare($(id)),pts,inspection.frame,p);
      const area=id==="native"?inspection.saved.triangleM2:inspection.wasm.triangleM2;
      text(target,dot(tr("Points")+" "+pts.length,(area*1e6).toFixed(2)+" mm²"));
    }
  }
  function rank(locations,high){
    const v=read(),f=detail,which=f.pair[v.aim==="b"?1:0];
    const score=site=>{
      if(high)return summary(data,which.us,which.k,site)[0];
      return Math.abs(data.predictions[f.method][site]-summary(data,2000,3,site)[0]/48);
    };
    let best=-1,index;
    for(const loc of locations){
      const s=score(loc.index);
      if(s>best){best=s;index=loc.index;}
    }
    return index;
  }
  $("showError").onclick=()=>{
    const v=read(),all=v.scale==="all"?data.positions:data.positions.filter(s=>s.terrain===detail.g.name);
    const i=rank(all,false);
    choose({a:i,b:i,mode:"sites",aim:"b",k:3,us:2000,d:0},true);
  };
  $("best").onclick=()=>changeSite(rank(sitesOf(data,read().a),true));
  $("worst").onclick=()=>changeSite(rank(sitesOf(data,read().a),false));
  $("metricsCSV").onclick=()=>{
    const results=data.report.metrics;
    const lines=["terrain,stepUs,method,sites,held,mean,brier,mae,auc,ece"];
    for(const [g,periods] of Object.entries(results))for(const [us,items] of Object.entries(periods)){
      for(const [method,r] of Object.entries(items))lines.push([g,us,method,r.sites,r.held,r.mean,r.brier,r.mae,r.auc,r.ece].join(","));
    }
    download("g1-estimates.csv",lines.join("\n")+"\n","text/csv");
  };
  $("example").onclick=()=>{
    const v=read(),items=examples(v);
    const previous=items.findIndex(([a,b])=>v.a===a&&v.b===b);
    const [a,b]=items[(previous+1)%items.length];
    const d=Array.from({length:48},(_,i)=>i).find(i=>{
      const at=site=>flag(data,2000,3,site,i);
      return !at(a)!==!at(b);
    })??0;
    choose({a,b,d,k:3,mode:"sites",us:2000,aim:"b",method:"Pitch"+v.pitch},true);
  };
  $("mapA").onclick=()=>choose({aim:"a"});
  $("mapB").onclick=()=>choose({aim:"b"});
  $("site").onchange=e=>changeSite(Number(e.target.value));
  $("split").onclick=()=>choose({d:next(detail.list,read().d)});
  for(const btn of document.querySelectorAll("[data-pitch]")){
    btn.onclick=()=>choose({pitch:Number(btn.dataset.pitch),method:"Pitch"+btn.dataset.pitch});
  }
  for(const id of ["terrain","mapTerrain"])$(id).onchange=e=>{
    const v=read(),s=preset(data,v,e.target.value,detail.site.yaw);
    choose(s);
  };
  for(const id of ["yaw","mapYaw"])$(id).onchange=e=>{
    const v=read(),yaw=Number(e.target.value);
    choose({a:pick(data,v.a,yaw),b:pick(data,v.b,yaw)});
  };
  for(const id of ["seed","modelSeed","shiftSeed"])$(id).onchange=e=>choose({seed:Number(e.target.value)});
  for(const [id,prop] of Object.entries({mode:"mode",controller:"k",dt:"us",view:"view",metric:"metric",rate:"rate",scale:"scale"})){
    $(id).onchange=e=>choose({[prop]:["k","us","rate"].includes(prop)?Number(e.target.value):e.target.value});
  }
  function show(v,f,p){
    detail=f;colors=p;
    for(const [id,val] of Object.entries({mode:v.mode,controller:v.k,dt:v.us,view:v.view,metric:v.metric,rate:v.rate,
      scale:v.scale,yaw:f.site.yaw,mapYaw:f.site.yaw,terrain:f.g.name,mapTerrain:f.g.name,seed:v.seed,modelSeed:v.seed,
      shiftSeed:v.seed}))$(id).value=val;
    $("dtLabel").hidden=v.mode==="step";
    $("controllerLabel").hidden=["ankle","upright"].includes(v.mode);
    load(v,f);scansPanel(v,f,p);mapsPanel(v,f);scores(v,f,p);audit(p);
  }
  return {menu,show};
}
