import {$,text,num,dot,line,key,option} from "../step/panels.js";
import {signed,fields,updateFixture} from "../step/selection.js";
import {tr,map,tileAt} from "../step/charts.js";
import {paired,outcomes,rowState} from "../step/analysis.js";
import {rank,different,id,changes} from "./analysis.js";
import {grid,cases,signals,extended,augmented} from "./protocol.js";
import {names,players,layersFor,controls} from "./view.js";

function button(title,click){
  const b=document.createElement("button");b.type="button";b.textContent=title;b.onclick=click;return b;
}
export const describe=(v,i)=>{
  const f=grid[i];
  return dot("#"+i,"X "+signed(f.dxMm),"Y "+signed(f.dyMm),f.clearanceMm+" mm",f.timeMs+" ms");
};
const pairText=v=>dot("A "+tr(names[v.a]),"B "+tr(names[v.b]),tr(signals[v.s].label),tr("Seed")+" "+v.seed);
export function maps(read,choose,reopen){
  let layers,palette,hover=null;
  function draw(){
    if(!layers?.every(Boolean))return;
    const v=read(),n=hover??v.index;
    tiles.forEach(({root,canvas},j)=>{
      root.classList.toggle("active",Math.floor(v.index/256)===j);
      const index=256*j+v.index%256;
      map(canvas,{index},layers,palette,hover===null?null:256*j+hover%256);
      const phrase=dot(describe(v,index),"A "+tr(outcomes[layers[0].codes[index]]),"B "+tr(outcomes[layers[1].codes[index]]));
      canvas.setAttribute("aria-label",dot(tr("Offset map"),phrase));
    });
    text($("hover"),dot(describe(v,n),"A "+tr(outcomes[layers[0].codes[n]]),"B "+tr(outcomes[layers[1].codes[n]])));
  }
  const tiles=Array.from({length:4},(_,j)=>{
    const root=document.createElement("section"),h=document.createElement("h3");
    const f=grid[j*256];text(h,dot(f.clearanceMm+" mm",f.timeMs+" ms"));
    const canvas=document.createElement("canvas");
    canvas.tabIndex=0;canvas.setAttribute("role","application");
    const numbers=document.createElement("div");numbers.className="row pairLabel";
    root.append(h,canvas,numbers);$("maps").append(root);
    canvas.onclick=e=>{
      const n=tileAt(e,{index:j*256});
      if(n!==null){hover=null;choose({index:n},true);}
    };
    canvas.onpointermove=e=>{
      if(e.pointerType==="touch")return;
      hover=tileAt(e,{index:j*256});draw();
    };
    canvas.onpointerleave=()=>{hover=null;draw();};
    canvas.onkeydown=e=>{
      if(e.key==="Enter"||e.key===" "){
        e.preventDefault();choose({index:j*256+read().index%256},true);return;
      }
      const d={ArrowUp:16,ArrowDown:-16,ArrowRight:1,ArrowLeft:-1}[e.key];
      if(!d)return;
      e.preventDefault();
      const offset=read().index%256,n=offset+d;
      if(n<0||n>=256||Math.abs(d)===1&&Math.floor(offset/16)!==Math.floor(n/16))return;
      hover=null;choose({index:j*256+n},false);
    };
    return {root,canvas,numbers};
  });
  $("reopen").onclick=reopen;
  for(const [k,[,values]] of Object.entries(fields)){
    const el=$(k);
    option(el,values,n=>k==="x"||k==="y"?signed(n):n);
    el.onchange=()=>choose({index:updateFixture(read(),k,Number(el.value))},false);
  }
  function update(data,local,p){
    const v=read();palette=p;hover=null;
    for(const [k,[name]] of Object.entries(fields))$(k).value=grid[v.index][name];
    text($("position"),describe(v,v.index));text($("conditions"),pairText(v));
    text($("mapInfo"),tr("Selected position")+" · #"+v.index);
    if(!data)return;
    layers=layersFor(v,data.layers,local,data.repair);
    $("ordinaryMap").hidden=v.pair;$("pairMap").hidden=!v.pair;
    if(v.pair)text($("conditions"),dot(tr(names[v.a]),tr("Seed")+" "+v.seed,tr("Restored on B"),(1.88+v.restore*.01).toFixed(3)+" s"));
    const valid=layers.every(Boolean);
    $("mapPending").hidden=valid;$("mapView").hidden=!valid;
    for(const [name,direction] of [["next",0],["onlyA",-1],["onlyB",1]]){
      const index=different(...layers,v.index,direction);
      const e=$(name);e.disabled=index===null;
      e.onclick=()=>{if(index!==null)choose({index,restore:v.pair?v.restore:-1},true);};
    }
    if(!valid)return;
    const [a,b]=layers;
    key("counts",paired(a.codes,b.codes),palette);
    tiles.forEach(({numbers},j)=>{
      const [,x,y,both]=paired(a.codes,b.codes,j*256,256);
      const left=document.createElement("span"),right=document.createElement("span");
      left.className="A";right.className="B";
      text(left,"A  "+(x+both)+" / 256");text(right,"B  "+(y+both)+" / 256");
      numbers.replaceChildren(left,right);
    });
    draw();
  }
  return {draw,update};
}
const columns={held:"Holds",error:"Mean error · mm",peak:"P95 peak · N"};
export function board(read,choose){
  option($("sort"),Object.keys(columns),k=>columns[k]);
  let info=null;
  function update(data){
    if(data)info=data;
    if(!info)return;
    const v=read(),layers=info.layers;
    const extra=extended(v.s);
    const title=dot(tr(signals[v.s].label),tr("Seed")+" "+v.seed);
    $("onlyExtended").hidden=!extra;
    text($("activeCase"),title);text($("pairedCaption"),title);
    const active=(extra?augmented:controls).map(method=>({method,stats:layers[v.s][id({method,seed:v.seed})]}));
    const scores=$("scores");
    const head=scores.tHead,body=scores.tBodies[0];
    head.replaceChildren();body.replaceChildren();
    const r=head.insertRow();
    const namesOfCases=Object.keys(cases);
    if(extra)namesOfCases.push(v.s);
    for(const title of ["Rank","Controller",...namesOfCases.map(k=>signals[k].label),columns.error,columns.peak]){
      const th=document.createElement("th");th.scope="col";text(th,title);r.append(th);
    }
    r.cells[2+namesOfCases.indexOf(v.s)].className="active";
    for(const {rank:n,method,stats} of rank(active,$("sort").value)){
      const controls=namesOfCases.map(s=>{
        const total=layers[s][id({method,seed:v.seed})].held;
        const b=button(total,()=>choose({s,b:method,restore:-1},true));
        b.style.setProperty("--share",total/10.24+"%");
        b.setAttribute("aria-label",dot(tr(names[method]),tr(signals[s].label),total+" / 1024"));
        b.setAttribute("aria-pressed",String(method===v.b&&s===v.s));
        return b;
      });
      const row=line(body,[n,names[method],...controls,num(stats.errorMm.mean,3),num(stats.peakN.p95,1)]);
      row.cells[2+namesOfCases.indexOf(v.s)].className="active";
      if(v.a===method||v.b===method)row.cells[1].className=v.a===method?"A":"B";
    }
    const contrasts=$("contrasts").tBodies[0];contrasts.replaceChildren();
    for(const [a,b] of extra?[augmented]:[["Dense","DenseBurst"],["Attention","AttentionBurst"],augmented,["Dense","Attention"]]){
      const m=changes(layers,v.s,a,b,v.seed);
      const compare=button("Compare",()=>{
        const i=different(layers[v.s][id({method:a,seed:v.seed})],layers[v.s][id({method:b,seed:v.seed})],v.index);
        choose({a,b,index:i??v.index,restore:-1},true);
      });
      const title=tr(names[a])+" → "+tr(names[b]);
      compare.setAttribute("aria-label",dot(tr("Compare"),title));
      compare.setAttribute("aria-pressed",String(v.a===a&&v.b===b));
      line(contrasts,[title,m.gained,m.lost,signed(m.delta,0),m.both,m.neither,compare]);
    }
  }
  $("sort").onchange=()=>update();
  return update;
}
export function measurements(v,runs,references){
  const body=$("measurements").tBodies[0];body.replaceChildren();
  const isExtra=v.restore>=0,isPersonal=v.b==="Local";
  text($("classification"),isExtra?"One reading restored":isPersonal?"My commands":"Original test");
  text($("aim"),"◇  "+signed(-grid[v.index].dxMm)+", "+signed(-grid[v.index].dyMm)+" mm");
  text($("resultNote"),isExtra?"The last row shows what happened before the single replacement.":
    "Peak force covers the full four seconds. Depth and wall gap refer to the final position.");
  $("attribution").hidden=!players(v).some(p=>p.method.startsWith("Attention"));
  const summaries=runs?runs.map(r=>r.summary):references;
  if(!summaries)return;
  const row=(label,read)=>line(body,[label,...summaries.map(r=>r?read(r):"—")]);
  row("X correction · mm",r=>signed(r.shiftX,3));
  row("Y correction · mm",r=>signed(r.shiftY,3));
  row("Correction error · mm",r=>num(r.errorMm,3));
  row("Peak force · N",r=>num(r.peakN,2));
  row("Tip depth · mm",r=>num(r.depthMm,3));
  row("Wall gap · mm",r=>num(r.marginMm,4));
  row("Final outcome",r=>outcomes[rowState(r)]);
  if(isExtra&&references)line(body,["Before replacement",...references.map(r=>outcomes[rowState(r)])]);
}
