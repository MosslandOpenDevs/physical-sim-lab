import {asset} from "../g1/assets.js";
import {terrainName,seeds,pitches} from "./protocol.js";
import {checkScores} from "./registration.js";
import {byDraw,mixes,evaluateMix,winningRegions,sensitivityCSV} from "./mixture.js";
import {download} from "./record.js";
import {tr,prepare,dot,text as label,path} from "./plots.js";
import {$,options,element,text,pressed,point} from "./widgets.js";

const ink=p=>[p.aux,p.b,p.a];
const clamp=x=>Math.round(Math.max(0,Math.min(100,x)));
const geometry=(w,h)=>{
  const span=Math.min(w-44,(h-84)*1.79);
  const x=w/2,top=42,base=h-42;
  const position=([middle,left,right])=>[x+(right-left)*span/200,base-(base-top)*middle/100];
  const read=(u,v)=>{
    const center=clamp((base-v)*100/(base-top));
    const outer=Math.min(100-center,clamp((100-center)/2+(u-x)*100/span));
    return {center,outer};
  };
  return {position,read,top,base,span,x};
};
function dotAt(c,x,y,size,fill,edge,width=1){
  c.beginPath();c.arc(x,y,size,0,2*Math.PI);
  c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke();}
}
function triangle(target,result,p){
  if(!target)return;
  const {c,w,h}=target,{position,x,base,top,span}=geometry(w,h);
  const colors=ink(p),weights=result.weights;
  const corners=[mixes.exact,mixes.near,mixes.far];
  const fields=winningRegions(result.corners);
  for(const [i,polygon] of fields.entries()){
    if(!polygon.length)continue;
    const pts=polygon.map(position);
    c.globalAlpha=p.light?.27:.34;
    path(c,pts,"",0,colors[i]);c.globalAlpha=1;
    path(c,[...pts,pts[0]],colors[i],1.5);
  }
  c.globalAlpha=.38;
  for(let j=1;j<10;j++){
    const n=j*10;
    for(let k=0;k<3;k++){
      const segment=[1,2].map(other=>{
        const weights=[0,0,0];
        weights[k]=n;weights[(k+other)%3]=100-n;
        return position(weights);
      });
      path(c,segment,p.muted,j===5?1.35:.7,"",[2,4]);
    }
  }
  c.globalAlpha=1;
  const marker=position(weights);
  for(let i=0;i<3;i++){
    const [u,v]=position(corners[i]);
    const scores=result.corners.map(row=>row[i]);
    const best=scores.indexOf(Math.min(...scores));
    dotAt(c,u,v,6,colors[best],p.surface,2);
    const message=(i?10*i+" mm":tr("Centred"))+" · "+weights[i]+"%";
    label(c,message,i?(i===1?6:w-6):x,i?base+24:top-25,p.ink,w<420?12:14,
      i===0?"center":i===1?"left":"right",680,i?w*.47:w-10);
    // Annotate only regions with enough room for a label inside the triangle.
    if(fields[i].length){
      const pts=fields[i].map(position);
      const midpoint=pts.reduce(([a,b],[x,y])=>[a+x/pts.length,b+y/pts.length],[0,0]);
      const [a,b]=midpoint;
      const distances=pts.map(([x1,y1],j)=>{
        const [x2,y2]=pts[(j+1)%pts.length];
        return Math.abs((x2-x1)*(y1-b)-(y2-y1)*(x1-a))/Math.max(.001,Math.hypot(x2-x1,y2-y1));
      });
      if(Math.min(...distances)>29&&Math.hypot(a-marker[0],b-marker[1])>41)
        label(c,pitches[i]+" mm",a,b,p.ink,14,"center",750);
    }
  }
  dotAt(c,marker[0],marker[1],9,p.page,p.ink,2.5);
  dotAt(c,marker[0],marker[1],4.5,colors[result.order.first]);
}
function differences(target,result,p,selected){
  if(!target)return;
  const {c,w,h}=target,{order,omit}=result;
  const colors=ink(p);
  const values=omit.map(y=>y[order.second]-y[order.first]);
  const pt=n=>(n>0?"+":"")+n.toFixed(6);
  const left=78,right=w-11;
  const x=i=>left+(right-left)*i/(values.length-1);
  const hi=Math.max(result.high,0),lo=Math.min(result.low,0);
  const top=18,base=h-28;
  const y=n=>base-(base-top)*(n-lo)/Math.max(1e-12,hi-lo);
  path(c,[[x(selected),top-6],[x(selected),base+5]],p.ink,1.1,"",[2,2]);
  for(const v of [lo,hi]){
    path(c,[[left-3,y(v)],[right,y(v)]],p.line);
    label(c,pt(v),left-10,y(v),p.muted,11,"right",600,65);
  }
  if(y(0)-top>16&&base-y(0)>16)label(c,"0",left-10,y(0),p.muted,11,"right");
  path(c,[[left-3,y(0)],[right,y(0)]],p.muted,1.5,"",[4,3]);
  for(const [i,v] of values.entries()){
    const tone=colors[v>=0?order.first:order.second];
    c.globalAlpha=.37;
    path(c,[[x(i),y(0)],[x(i),y(v)]],tone,Math.max(1.2,(right-left)/110));
    c.globalAlpha=1;
    dotAt(c,x(i),y(v),Math.min(3.9,(right-left)/103),tone);
    if(i===selected)dotAt(c,x(i),y(v),5.5,tone,p.ink,2);
    if([0,11,23,35,47].includes(i))label(c,"#"+i,x(i),h-11,p.muted,11,"center");
  }
}
export function mixPanel(data,read,choose,share){
  let rows,result,p,lastLanguage,loading=false;
  const regions={sites:"Equal per placement",terrains:"Equal per terrain",...terrainName};
  const inputs=["center","outer"];
  const cards=pitches.map((pitch,i)=>{
    const el=element($("mixScores"),"div");
    const title=element(el,"span",pitch+" mm");
    const value=element(el,"b");
    const note=element(el,"span");
    return {el,title,value,note};
  });
  function update(next){
    p=next;
    const v=read(),lang=document.documentElement.lang;
    if(lastLanguage!==lang){
      options("weighting",Object.keys(regions),k=>regions[k]);options("mixSeed",seeds);
      lastLanguage=lang;
    }
    $("weighting").value=v.region;$("basis").value=v.basis;$("mixSeed").value=v.seed;
    for(const button of document.querySelectorAll("[data-mix]")){
      const [center,,outer]=mixes[button.dataset.mix];
      pressed(button,v.center===center&&v.outer===outer);
    }
    if(!rows)return;
    result=evaluateMix(rows,v);
    const {weights,scores,order,consistent,low,high}=result;
    $("mixResults").hidden=false;$("mixCSV").disabled=false;
    $("mixInfo").dataset.state="ready";$("mixInfo").hidden=true;
    for(const id of inputs){
      $(id).value=v[id];text(id+"Pct",v[id]+"%");
    }
    text("weightRemainder","10 mm · "+weights[1]+"%");
    cards.forEach(({el,title,value,note},i)=>{
      const best=Math.abs(scores[i]-scores[order.first])<1e-12;
      el.dataset.best=String(best);
      el.style.setProperty("--tone",ink(p)[i]);
      text(value,scores[i].toFixed(6));
      text(note,best?order.tie?"Tied":"Lowest Brier score":"+"+(scores[i]-scores[order.first]).toFixed(6));
    });
    const margin="Brier ("+pitches[order.second]+" mm) − Brier ("+pitches[order.first]+" mm)";
    text("advantage",dot(margin,order.delta.toFixed(6)));
    text("consistent",dot(tr("Same winner"),consistent+" / 48"));
    const describe=dot(margin,tr("Range"),low.toFixed(7)+" … "+high.toFixed(7));
    const values=result.omit[v.d];
    const gap=values[order.second]-values[order.first];
    const [m,mu]=data.spec.draws[v.d];
    const detail=dot("#"+v.d,m.toFixed(1)+" kg","μ "+mu.toFixed(2),"Δ "+(gap>0?"+":"")+gap.toFixed(7));
    text("omitted",detail);
    $("jackknife").setAttribute("aria-valuenow",String(v.d));
    $("jackknife").setAttribute("aria-valuetext",detail);
    $("jackknife").title=describe;
    $("triangle").setAttribute("aria-label",dot(tr("Choose a mixture of sensor offsets"),
      tr("Centred")+" "+weights[0]+"%","10 mm "+weights[1]+"%","20 mm "+weights[2]+"%"));
    triangle(prepare($("triangle")),result,p);
    differences(prepare($("jackknife")),result,p,v.d);
  }
  async function load(){
    if(rows||loading)return;
    loading=true;
    $("mixInfo").dataset.state="pending";text("mixInfo","Loading recorded estimates…");
    try{
      const get=path=>asset("../foothold/data/"+path,data.digest(path));
      const [raw,index]=await Promise.all([get("registration.bin"),get("registration.json")]);
      const table=JSON.parse(new TextDecoder().decode(index));
      checkScores(table,data.digest("report.json"));
      if(table.dataSha256!==data.digest("registration.bin")||table.flagsSha256!==data.digest("flags.bin"))
        throw new Error("Score files disagree");
      rows=byDraw(data,table,raw);
      update(p);
    }catch{
      $("mixInfo").dataset.state="error";text("mixInfo","Could not load scores. Select a preset to retry.");
    }finally{loading=false;}
  }
  function set({center,outer}){
    const v=read();v.center=center;v.outer=outer;
    if(!rows)load();
    update(p);share();
  }
  const node=$("triangle");
  const selectPoint=e=>{
    const [u,v]=point(e);
    set(geometry(node.clientWidth,node.clientHeight).read(u,v));
  };
  node.onpointerdown=e=>{
    if(e.button!==0)return;
    node.setPointerCapture(e.pointerId);selectPoint(e);
  };
  node.onpointermove=e=>{if(node.hasPointerCapture(e.pointerId))selectPoint(e);};
  node.onpointerup=()=>share();
  node.onkeydown=e=>{
    const v=read(),step=e.shiftKey?10:1;
    let center=v.center,outer=v.outer;
    if(e.key==="ArrowUp")center=clamp(center+step);
    else if(e.key==="ArrowDown")center=clamp(center-step);
    else if(e.key==="ArrowRight"){outer=clamp(outer+step);center=Math.min(center,100-outer);}
    else if(e.key==="ArrowLeft")outer=clamp(outer-step);
    else return;
    e.preventDefault();set({center,outer:Math.min(outer,100-center)});
  };
  for(const field of inputs){
    $(field).oninput=e=>{
      const other=field==="center"?"outer":"center",n=+e.target.value;
      set({[field]:n,[other]:Math.min(100-n,read()[other])});
    };
    $(field).onchange=()=>share();
  }
  for(const button of document.querySelectorAll("[data-mix]")){
    button.onclick=()=>{const [center,,outer]=mixes[button.dataset.mix];set({center,outer});};
  }
  $("weighting").onchange=e=>choose({region:e.target.value});
  $("basis").onchange=e=>choose({basis:+e.target.value});
  $("mixSeed").onchange=e=>choose({seed:+e.target.value});
  $("flip").onclick=()=>choose({region:read().region==="sites"?"terrains":"sites",basis:2000,center:0,outer:100});
  $("mixCSV").onclick=()=>download("g1-weighting.csv",sensitivityCSV(result),"text/csv");
  const loadIndex=n=>choose({d:Math.max(0,Math.min(47,n))});
  $("jackknife").onclick=e=>loadIndex(Math.round(47*(point(e)[0]-78)/(e.currentTarget.clientWidth-89)));
  $("jackknife").onkeydown=e=>{
    const d=read().d;
    const keys={ArrowRight:d+1,ArrowLeft:d-1,ArrowUp:d+1,ArrowDown:d-1,Home:0,End:47};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();loadIndex(keys[e.key]);}
  };
  $("decisive").onclick=()=>{
    const {first,second}=result.order;
    const margins=result.omit.map(y=>y[second]-y[first]);
    loadIndex(margins.indexOf(Math.min(...margins)));
  };
  if(typeof IntersectionObserver==="function"){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load();}
    },{rootMargin:"520px"});
    observer.observe($("mix"));
  }else setTimeout(load,0);
  return {update};
}
