import {offsets,shapes,clearances,seeds,modes,options,counts,resultClass,selectPair,rowId} from "./records.js";
import {aperture} from "./geometry.js";
import {shapeIcon} from "./charts.js";
export const $=id=>document.getElementById(id);
export const copy={
  "probe-joints":"Probe · Joints",
  "probe-both":"Probe · Joints + wrist",
  "straight-joints":"Straight · Joints",
  "straight-both":"Straight · Joints + wrist",
  noShift:"No correction",knownOffset:"Known offset",
  square:"Square",diamond:"Diamond",skew:"Skew",
  held:"Hold passed",interference:"Wall overlap",late:"Late hold",shallow:"Too shallow",outside:"Outside bore",
  primary:"Probe · 250 µs",medium:"Probe · 500 µs",coarse:"Probe · 2 ms",axial:"Straight · 250 µs",
  gain:"Only B held",lost:"Only A held",both:"Both held",neither:"Neither held"
};
export function opts(select,items){
  for(const [key,title] of items)select.add(new Option(title,key));
}
export const tr=s=>window.MossI18n?.t(s)??s;
export const fmt=(x,n=1)=>x==null?"—":x.toFixed(n).replace("-","−");
export const signed=(x,n=1)=>(x>0?"+":"")+fmt(x,n);
export const wrist=freeze=>freeze?"50 ms freeze":"Live wrist";
export const offset=x=>x===0?"0":signed(x);
export function node(tag,text,cls){
  const item=document.createElement(tag);
  if(text!=null)item.textContent=text;
  if(cls)item.className=cls;
  return item;
}
export function setupControls(lanes){
  for(const [i,el] of lanes.entries()){
    const id=i===0?"a":"b";
    el.querySelector("label b").textContent=id.toUpperCase();
    const select=el.querySelector("select");
    select.id=id;select.setAttribute("aria-label",i===0?"Controller A":"Controller B");
    opts(select,options.map(k=>[k,copy[k]]));
  }
  opts($("block"),["primary","medium","coarse","axial"].map(k=>[k,copy[k]]));
  opts($("freeze"),[[0,wrist(0)],[50,wrist(50)]]);
  opts($("c"),clearances.map(c=>[c,c+" mm"]));
  opts($("seed"),seeds.map(s=>[s,s]));
  opts($("channel"),["Fx","Fy","Fz","Tx","Ty","Tz"].map((v,i)=>[i,v+" · "+(i<3?"N":"N·mm")]));
  $("channel").value="2";
  opts($("stratum"),[["all","All 162 pairs"],...shapes.map(f=>[f,copy[f]]),...seeds.map(s=>["s"+s,"Seed "+s]),
    ...clearances.map(c=>["c"+c,c+" mm"])]);
}

const symbols={both:"AB",gain:"B",lost:"A",neither:"–"};
export function renderMap(rows,state,select){
  const {family,x,a,b,c}=state;
  const grid=$("grid"),legend=$("map-stats");
  const chip=(letter,id)=>{
    const badge=node("span",null,"key-"+letter);
    badge.append(node("b",letter.toUpperCase()),node("span",copy[id]));
    return badge;
  };
  $("map-names").replaceChildren(chip("a",a),chip("b",b));
  grid.replaceChildren(node("span","x / mm"),...offsets.map(k=>node("span",offset(k))));
  for(const f of shapes){
    const label=node("div",null,"axis-icon"),icon=node("span");
    shapeIcon(icon,aperture(f,c));label.append(icon,node("b",copy[f]));grid.append(label);
    for(const p of offsets){
      const current={...state,family:f,x:p};
      const pair=selectPair(rows,current),type=resultClass(...pair);
      const button=node("button",symbols[type],type);
      button.dataset.family=f;button.dataset.x=p;
      button.setAttribute("aria-pressed",String(family===f&&x===p));
      button.setAttribute("aria-label",[symbols[type],tr(copy[f]),offset(p)+" mm",tr(copy[type])].join(" · "));
      button.title=button.getAttribute("aria-label");
      button.onclick=()=>select({family:f,x:p});
      grid.append(button);
    }
  }
  const stat=counts(rows,state);
  legend.replaceChildren(...["lost","gain","both","neither"].map(k=>{
    const p=node("p",null,k);p.append(node("b",String(stat[k])),node("span",copy[k]));return p;
  }));
}

export function contrast(rows,block,freeze,subset){
  const pairs=[];
  for(const family of shapes)for(const x of offsets)for(const c of clearances)for(const seed of seeds){
    if(!["all",family,"c"+c,"s"+seed].includes(subset))continue;
    const setting={block,family,x,c,freeze,seed};
    pairs.push(modes.map(id=>rows.get(rowId(setting,id))));
  }
  const held=r=>r.outcome==="held";
  const groups=[0,2].map(i=>{
    const condition=j=>{
      const peak=pairs.map(p=>p[j].peakContactN).sort((a,b)=>a-b);
      return {holds:pairs.filter(p=>held(p[j])).length,p95:peak[Math.ceil(.95*peak.length)-1]};
    };
    const a=condition(i),b=condition(i+1);
    return {a,b,n:pairs.length,net:b.holds-a.holds,
      gains:pairs.filter(p=>!held(p[i])&&held(p[i+1])).map(p=>[p[i],p[i+1]]),
      losses:pairs.filter(p=>held(p[i])&&!held(p[i+1])).map(p=>[p[i],p[i+1]])};
  });
  return {groups,net:groups[1].net-groups[0].net,n:pairs.length};
}

export function findings(rows,state,activate,play){
  $("flips").hidden=true;
  const {block,freeze}=state;
  $("block-title").replaceChildren(node("span",copy[block]),node("span","·"),node("span",wrist(freeze)));
  const subset=$("stratum").value;
  const {groups,net,n}=contrast(rows,block,freeze,subset);
  const slopes=groups.map((g,i)=>{
    const el=node("article");el.append(node("h3",i?"Probing demonstrations":"Straight demonstrations"));
    for(const [label,d,color] of [["Joints",g.a,"a"],["Joints + wrist",g.b,"b"]]){
      const bar=node("div",null,"bar key-"+color),track=node("div"),line=node("i");
      line.style.width=(100*d.holds/g.n)+"%";track.append(line);
      bar.append(node("span",label),track,node("b",d.holds+" / "+g.n));
      el.append(bar);
    }
    const delta=node("p"),peaks=node("p");
    delta.append(node("strong",signed(g.net,0)));
    for(const [title,list] of [["Gained",g.gains],["Lost",g.losses]]){
      const button=node("button");
      button.append(node("span",title)," "+list.length+" ↘");
      button.disabled=!list.length;
      button.setAttribute("aria-expanded","false");
      button.setAttribute("aria-controls","flips");
      button.onclick=()=>{
        const open=button.getAttribute("aria-expanded")!=="true";
        document.querySelectorAll("#slopes button").forEach(b=>b.setAttribute("aria-expanded","false"));
        button.setAttribute("aria-expanded",String(open));
        const tray=$("flips");tray.hidden=!open;
        if(!open)return;
        const head=node("p");
        head.append(node("strong",i?"Probing demonstrations":"Straight demonstrations")," · ",node("span",title)," "+list.length);
        tray.replaceChildren(head);
        for(const [a,b] of list){
          const item=node("button");
          item.append(node("span",copy[a.family])," "+offset(a.xMm)+" / "+a.clearanceMm+" mm · ",node("span","Seed "+a.seed));
          item.onclick=()=>play(a,b);
          tray.append(item);
        }
      };
      delta.append(button);
    }
    peaks.append(node("span","Wall load P95")," "+fmt(g.a.p95)+" → "+fmt(g.b.p95)+" N");
    el.append(delta,peaks);return el;
  });
  $("slopes").replaceChildren(...slopes);
  $("contrast").replaceChildren(node("strong","Contrast in holds"),
    node("b",signed(net,0)+" / "+n),node("span","Probe change minus straight change"));
  const body=$("robustness");
  body.replaceChildren();
  for(const k of ["primary","medium","coarse","axial"]){
    const row=node("tr",null,k===block?"active":"");
    const cell=node("th"),button=node("button",copy[k]);
    cell.scope="row";cell.append(button);row.append(cell);button.onclick=()=>activate(k);
    button.setAttribute("aria-pressed",String(block===k));
    for(const t of [0,50]){
      const n=contrast(rows,k,t,subset).net;
      row.append(node("td",signed(n,0),k===block&&freeze===t?"active":""));
    }
    body.append(row);
  }
}

export function explainInputs(pair,packet,state){
  const channel=Number($("channel").value);
  const freeze=state.freeze,used=pair.some(r=>r.signals==="both");
  const key=$("channel-key");key.replaceChildren(node("span","Raw wrist"));
  if(freeze&&used)key.append(node("span","Delivered to the model","frozen"));
  if(!used)key.append(node("span","Unused in this pair"));
  $("freeze-toggle").textContent=freeze?"Restore live wrist":"Freeze the last 50 ms";
  $("input-cards").replaceChildren(...pair.map((r,i)=>{
    const p=node("p");
    const heading=node("strong",null,i?"key-b":"key-a");
    heading.append(i?"B · ":"A · ",node("span",copy[state[i?"b":"a"]]));
    p.append(heading);
    const label=r.reference?(r.reference==="knownOffset"?"Reads the true offset.":"No learned shift."):
      r.signals==="joints"?"Six wrist channels masked.":freeze?"Last five readings repeated.":"All 25 wrist readings used.";
    p.append(node("span",label));
    if(packet&&r.signals==="both"){
      const last=packet[(freeze?19:24)*20+channel];
      p.append(node("code","2.120 s  →  "+fmt(last,4)+(channel<3?" N":" N·mm")));
    }
    return p;
  }));
}
