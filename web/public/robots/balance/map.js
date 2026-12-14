import {angles,category,impulses,key,phases,support} from "./protocol.js";
import {fixtures,pick} from "./selection.js";

const t=text=>window.MossI18n.t(text);
const categories={both:"Both upright",a:"Only A upright",b:"Only B upright",neither:"Both fell",invalid:"Unstable"};
const $=id=>document.getElementById(id);
const svg=(tag,attrs,text)=>{
  const item=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [key,value] of Object.entries(attrs))item.setAttribute(key,value);
  if(text)item.textContent=text;
  return item;
};
const position=(angle,radius)=>{
  const rad=angle*Math.PI/180;
  return [-Math.sin(rad)*radius,-Math.cos(rad)*radius];
};
const arc=(angle,radius)=>position(angle,radius).map(x=>x.toFixed(3)).join(",");
export function pathAt(angle,j){
  const from=angle-11.25,to=angle+11.25;
  const hi=j*4.25+20,lo=hi-17;
  return "M"+arc(from,hi)+"A"+hi+","+hi+" 0 0 0 "+arc(to,hi)+
    "L"+arc(to,lo)+"A"+lo+","+lo+" 0 0 1 "+arc(from,lo)+"Z";
}
export function categorize(view,records){
  return angles.flatMap(angle=>impulses.map(j=>{
    const rows=pick({...view,angle,j},records);
    return {angle,j,verdict:category(...rows)};
  }));
}
const desc=({angle,j,verdict})=>angle+"° · "+j+" N·s · "+t(categories[verdict]);
const same=(x,y)=>x.angle===y.angle&&x.j===y.j;
const byStep=(list,n,i)=>list[(list.indexOf(n)+i+list.length)%list.length];
export function mapArrow(selected,key){
  switch(key){
    case "ArrowLeft":return {angle:byStep(angles,selected.angle,1)};
    case "ArrowRight":return {angle:byStep(angles,selected.angle,-1)};
    case "ArrowUp":return {j:Math.min(32,selected.j+4)};
    case "ArrowDown":return {j:Math.max(4,selected.j-4)};
    case "Home":return {j:4};
    case "End":return {j:32};
    default:return null;
  }
}

export function drawMap(view,records,choose){
  const wheel=svg("svg",{viewBox:"-190 -183 380 366",role:"group","aria-label":t("Push direction and impulse")});
  const sectors=categorize(view,records);
  const chosen=sectors.find(row=>same(row,view));
  const counts={both:0,a:0,b:0,neither:0};
  const read=row=>$("readout").textContent=desc(row);
  for(const row of sectors){
    const {angle,j,verdict}=row;
    const on=same(view,row);
    counts[verdict]=(counts[verdict]??0)+1;
    const sector=svg("path",{d:pathAt(angle,j),"data-case":verdict,"data-angle":angle,"data-j":j,
      role:"button","aria-pressed":String(on),"aria-label":desc(row),tabindex:on?0:-1});
    sector.addEventListener("pointerenter",()=>read(row));
    sector.addEventListener("click",()=>choose({angle,j},"dial",false));
    sector.addEventListener("keydown",event=>{
      const shift=mapArrow(row,event.key);
      const select=["Enter"," "].includes(event.key);
      if(!shift&&!select)return;
      event.preventDefault();
      choose(shift??{angle,j},"dial",true);
    });
    wheel.append(sector);
    if(verdict!=="both"){
      const [x,y]=position(angle,j*4.25+11.5);
      const symbol=svg("text",{x,y,class:"mark"},({a:"A",b:"B",neither:"×"})[verdict]??"?");
      symbol.setAttribute("aria-hidden","true");
      wheel.append(symbol);
    }
  }
  for(const angle of [0,45,90,135,180,225,270,315]){
    const [x,y]=position(angle,angle%90===0?171:175);
    wheel.append(svg("text",{class:"bearing",x,y},angle+"°"));
  }
  wheel.append(svg("path",{class:"active",d:pathAt(chosen.angle,chosen.j),"aria-hidden":"true"}));
  wheel.append(svg("path",{class:"direction",d:"M0 -14L9 9L0 5L-9 9Z",
    transform:"rotate("+(-chosen.angle)+")","aria-hidden":"true"}));
  wheel.addEventListener("pointerleave",()=>read(chosen));
  $("dial").replaceChildren(wheel);
  read(chosen);
  document.querySelector("#compass .legend").replaceChildren(...Object.entries(counts).map(([verdict,n])=>{
    const cell=document.createElement("span");
    cell.dataset.case=verdict;
    const value=document.createElement("b");
    value.textContent=n;
    cell.append(t(categories[verdict]),value);
    return cell;
  }));
}

export function drawRail(view,records,choose){
  const rows=fixtures(view);
  const timing=view.mode==="timing";
  $("phase-select").hidden=!timing;
  $("rail-note").textContent=t(timing?
    "Select a time in either row. Each cell gives the phase in ms, the loaded foot just before the push and the eight-second outcome. A cross marks a fall.":
    "Select either row to set the same start time for both pushes. Each cell gives the phase in ms, the loaded foot and the eight-second outcome. A cross marks a fall.");
  $("rails").replaceChildren(...rows.map((fixture,i)=>{
    const side=i?"B":"A";
    const lane=document.createElement("div");
    lane.className="rail "+side.toLowerCase();
    const tag=document.createElement("b");
    tag.textContent=side;
    lane.append(tag);
    const grid=document.createElement("div");
    grid.className="steps";
    grid.setAttribute("role","group");
    grid.setAttribute("aria-label",side+" · "+fixture.durationMs+" ms");
    for(const phaseMs of phases){
      const row=records.get(key({...fixture,phaseMs}));
      const current=phaseMs===fixture.phaseMs;
      const foot=support(row.leftN,row.rightN);
      const label=t(foot);
      const verdict=row.fallTime!==null?"Fall":"No fall";
      const load=Math.round(Math.max(row.leftN,row.rightN))+" N";
      const button=document.createElement("button");
      const title=side+" · "+phaseMs+" ms · "+label+" · "+load+" · "+t(verdict);
      button.setAttribute("aria-pressed",String(current));
      button.setAttribute("aria-description",title);
      button.title=title;
      button.tabIndex=current?0:-1;
      button.dataset.phase=phaseMs;
      button.dataset.fall=String(row.fallTime!==null);
      const span=document.createElement("span");
      span.textContent=t(({"Left foot":"L foot","Right foot":"R foot","Both feet":"Both","Neither foot":"None"})[foot])+
        (row.fallTime===null?" ·":" ×");
      button.append(phaseMs+" ",span);
      const move=(p,keyboard)=>choose({[i&&timing?"b":"a"]:p},"rails ."+side.toLowerCase(),keyboard);
      button.addEventListener("click",event=>move(phaseMs,event.detail===0));
      button.addEventListener("keydown",event=>{
        const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1};
        if(!Object.hasOwn(steps,event.key))return;
        event.preventDefault();
        move(byStep(phases,phaseMs,steps[event.key]),true);
      });
      grid.append(button);
    }
    lane.append(grid);
    return lane;
  }));
}
