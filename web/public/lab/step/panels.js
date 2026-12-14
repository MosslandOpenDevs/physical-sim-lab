import {policies,seeds,passes,learned} from "./protocol.js";
import {idOf,outcomes,paired,titles,rowState,titleOf,scenarioName,fixtureAt} from "./analysis.js";
import {sweep,players,clock,signed,fix} from "./selection.js";
import {tr,agreement,crossCases} from "./charts.js";

export const $=id=>document.getElementById(id);
export const num=(n,k=2)=>n===null?"—":n.toFixed(k);
export const pretty=v=>v.toLocaleString("en-US");
export const dot=(...items)=>items.filter(v=>v!==""&&v!=null).join(" · ");
export function text(el,s){
  if(el.textContent!==String(s))el.textContent=s;
}
export function option(select,values,format=x=>x){
  select.replaceChildren(...values.map(v=>new Option(format(v),v)));
}
export function line(body,columns){
  const row=body.insertRow();
  for(const value of columns){
    const cell=row.insertCell();
    if(value instanceof Node)cell.append(value);
    else cell.textContent=value;
  }
  return row;
}
export function key(id,counts,p){
  const elements=titles.map((title,i)=>{
    const span=document.createElement("span");
    const mark=document.createElement("i"),amount=document.createElement("b");
    mark.style.setProperty("--color",p.cells[i]);
    mark.textContent=["•","A","B","+"][i];
    amount.textContent=counts[i];
    span.append(mark,title,amount);
    return span;
  });
  $(id).replaceChildren(...elements);
}
export const describe=(player,side)=>dot(side,tr(titleOf[player.controller]),player.seed,tr(scenarioName[player.scenario]));
export function counts(v,data,p){
  const layers=sweep(v,data.report.layers);
  const [a,b]=layers.map(r=>r.codes);
  const begin=v.index-v.index%256;
  const all=paired(a,b);
  key("legend",paired(a,b,begin,256),p);
  key("counts",all,p);
  const segments=all.map((n,i)=>{
    const div=document.createElement("div");
    div.style.flex=String(n);
    div.style.backgroundColor=p.cells[i];div.hidden=!n;
    return div;
  });
  $("paired").replaceChildren(...segments);
  text($("compareNote"),players(v).map((r,i)=>describe(r,i?"B":"A")).join("   /   "));
  const rows=$("measures").tBodies[0];rows.replaceChildren();
  layers.forEach((r,i)=>{
    const t=r.errorMm;
    line(rows,[i?"B":"A",r.held,num(t.mean,3),num(t.median,3),num(t.p95,3),num(r.peakN.p95),num(r.impulseNs.mean)]).cells[0].className=i?"B":"A";
  });
}
export function matrix(v,data,choose){
  const selector=$("summary");
  const group=data.report.layers[selector.value];
  const body=$("matrix").tBodies[0];body.replaceChildren();
  $("library").href="../data/?set=step&file="+selector.value+".csv#viewer";
  for(const controller of policies){
    const make=seed=>{
      const entry=group[idOf({controller,seed})];
      const button=document.createElement("button");
      button.textContent=pretty(entry.held);
      button.style.setProperty("--share",entry.held/10.24+"%");
      button.setAttribute("aria-label",dot("B",tr(titleOf[controller]),seed,entry.held+" / 1,024"));
      button.setAttribute("aria-pressed",String(controller===v.b&&selector.value===v.rb&&(!seed||seed===v.sb)));
      button.onclick=()=>choose({b:controller,sb:seed??v.sb,rb:selector.value},button);
      return button;
    };
    const trained=passes(controller)>0;
    const row=line(body,[titleOf[controller],passes(controller),...(trained?seeds.map(make):[make(null)])]);
    if(!trained)row.cells[2].colSpan=3;
  }
}
export function recordTable(records,runs){
  const body=$("runtime").tBodies[0];body.replaceChildren();
  for(const [i,side] of ["A","B"].entries()){
    if(!records&&!runs)continue;
    const rows=[];
    if(runs)rows.push(["This browser",runs[i].summary]);
    if(records)rows.push(["Archived WASM",records[i].browser],["Python",records[i].native]);
    for(const [label,r] of rows){
      const row=line(body,[side,label,num(r.shiftX,8),num(r.shiftY,8),num(r.depthMm,5),num(r.marginMm,7),num(r.peakN,4),outcomes[rowState(r)]]);
      row.cells[0].className=side;
      if(!r.held)row.cells[7].className="negative";
    }
  }
}
export function crossTable(v,data,p){
  const row=data.cross[v.cross];
  const at=v.at??row.first,fixture=fixtureAt[row.gridIndex];
  const f=Object.values(data.native.runs);
  const count=n=>pretty(f.reduce((sum,r)=>sum+r[n],0));
  text($("audit"),dot(tr("Different hold verdicts"),count("changedHeld")+" / "+count("rows"),tr("Different final fits"),count("changedSeated")));
  $("case").value=v.cross;
  $("at").value=at;
  $("at").setAttribute("aria-valuetext",clock(1900+at));
  $("loadCase").disabled=false;
  const r=crossCases(row);
  const difference=Math.hypot(...r[0].commandMm.map((n,i)=>n-r[1].commandMm[i]));
  text($("crossInfo"),dot(tr(scenarioName[row.scenario]),tr(titleOf[row.controller]),tr("Seed")+" "+row.seed,
    "X "+signed(fixture.dxMm)+" mm","Y "+signed(fixture.dyMm)+" mm",tr("Command difference")+" "+num(difference*1000,6)+" µm"));
  text($("moment"),clock(1900+at));
  const body=$("exchange").tBodies[0];body.replaceChildren();
  for(const [i,s] of r.entries()){
    const held=!s.seated.includes("0"),ok=s.seated[at]==="1";
    const row=line(body,[(i<2?"WASM":"Python")+" / "+(i%2?"Python":"WASM"),ok?"Fits":"Miss",
      s.gapMm[at]===null?"—":num(s.gapMm[at]*1000,7),[...s.seated].filter(v=>v==="1").length+" / 101",held?"Yes":"No"]);
    if(!ok)row.cells[1].className=row.cells[2].className="negative";
    row.cells[4].className=held?"A":"negative";
  }
  agreement($("agreement"),row,at,p);
}
export function timing(table){
  const rows=$("times").tBodies[0];rows.replaceChildren();
  for(const method of learned){
    const r=table?.results[method];
    line(rows,[titleOf[method],r?num(r.median,4):"—",r?num(r.p95,4):"—"]);
  }
}
export function showCase(v,r){
  return {...v,index:r.gridIndex,a:r.controller,sa:r.seed,ra:r.scenario,b:"Oracle",rb:r.scenario,
    frame:1900+(v.at??r.first),view:"section",metric:"margin",camera:null,zoom:false};
}
