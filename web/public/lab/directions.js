import {palette} from "../ui/colors.js";
import {directionalPairs,pairCsv,setPair} from "./pairs.js";

const el=id=>document.getElementById(id);
const measures={
  depthMm:{unit:" mm",digits:2,low:-1,high:27},
  lateralMm:{unit:" mm",digits:3,low:0,high:6},
  peakN:{unit:" N",digits:1,low:0,high:180},
  attempt:{unit:"",digits:0,low:0,high:2}
};

// The range control sits over the profile so pointer, keyboard and assistive
// technology share one index. A drag previews recorded data until release.
export function setupDirections(query,settings,refresh,download){
  const toggle=el("pair"),panel=el("directions"),measure=el("measure");
  const slider=el("magnitudeSlider"),canvas=el("profile");
  let active=false,pairs=[];
  toggle.hidden=false;
  toggle.disabled=slider.disabled=el("pairsCsv").disabled=true;
  if(Object.hasOwn(measures,query.get("measure")))measure.value=query.get("measure");
  function mode(enabled){
    active=enabled;
    toggle.setAttribute("aria-pressed",String(active));
    panel.hidden=!active;
    el("target").parentElement.hidden=active;
    el("hover").textContent=active?
      "Choose any nonzero offset to replay both signs. The center cell has no opposite.":
      "Choose a cell or use the arrow keys in the map. A and B select the destination.";
    document.querySelectorAll("#compare .offset").forEach((input,i)=>{
      input.min=active&&i===1?".1":"-5";
      input.max=active&&i===0?"-.1":"5";
    });
  }
  function match(selection,magnitude=selection.offset){
    if(!setPair(settings,selection,magnitude))return false;
    el("layer").value=selection.controller;
    return true;
  }
  function plot(){
    if(!active||!pairs.length||!canvas.clientWidth)return;
    const key=measure.value;
    const {unit,digits,low,high}=measures[key];
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr);
    if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr);
    const ctx=canvas.getContext("2d");
    const index=Number(slider.value)-1,selected=pairs[index];
    const start=36,step=(w-start-26)/49;
    const x=i=>start+step*i;
    const y=value=>h-25-(value-low)*(h-36)/(high-low);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.font="12px ui-monospace, monospace";
    ctx.textAlign="left";
    for(let i=0;i<50;i++){
      if(!pairs[i].different)continue;
      ctx.globalAlpha=.15;
      ctx.fillStyle=palette.b;
      ctx.fillRect(x(i)-step/2,5,step,h-26);
      ctx.globalAlpha=1;
    }
    ctx.fillStyle=palette.muted;
    if(unit)ctx.fillText(unit.trim(),1,h/2);
    for(const tick of [low,high]){
      ctx.fillText(tick,1,y(tick)+4);
      ctx.fillRect(start,y(tick),w-start-26,.5);
    }
    ctx.textAlign="center";
    for(const tick of [1,10,20,30,40,50]){
      ctx.fillText((tick/10).toFixed(1)+(tick===50?" mm":""),x(tick-1),h-4);
    }
    ctx.fillStyle=palette.ink;
    ctx.fillRect(x(index)-.75,2,1.5,h-21);
    const format=value=>value.toFixed(digits)+unit;
    for(const side of ["a","b"]){
      const color=palette[side],negative=side==="a";
      ctx.strokeStyle=color;
      ctx.lineWidth=2.5;
      ctx.setLineDash(negative?[]:[6,4]);
      ctx.beginPath();
      pairs.forEach((pair,i)=>ctx.lineTo(x(i),y(pair[side][key])));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(x(index),y(selected[side][key]),negative?6:3,0,2*Math.PI);
      ctx.fillStyle=color;
      ctx.fill();
    }
    const {a,b,magnitude}=selected;
    const label="±"+magnitude.toFixed(1)+" mm";
    el("magnitude").textContent=label;
    el("neg").textContent="A  "+format(a[key]);
    el("pos").textContent="B  "+format(b[key]);
    const difference=b[key]-a[key];
    const rounded=Number(difference.toFixed(digits));
    el("gap").textContent="B − A  "+(rounded>0?"+":"")+format(rounded);
    slider.setAttribute("aria-valuetext",[label,"A",a.state,format(a[key]),"B",b.state,format(b[key])].join(" · "));
  }
  slider.oninput=measure.onchange=plot;
  // Some touch range controls emit input and pointerup but no change event.
  // Commit once on release, keeping the live preview cheap while dragging.
  const commit=()=>{
    const magnitude=Number(slider.value)/10;
    if(active&&magnitude!==settings[1].offset&&match(settings[1],magnitude))refresh();
  };
  slider.onchange=slider.onpointerup=commit;
  slider.onpointercancel=()=>{
    slider.value=Math.round(settings[1].offset*10);
    plot();
  };
  el("pairsCsv").onclick=()=>download(new Blob([pairCsv(pairs)],{type:"text/csv"}),
    "fr3-pairs-"+settings[1].controller+"-"+settings[1].timeMs+"ms.csv");
  toggle.onclick=()=>{
    mode(!active);
    if(active)match(settings[1],Math.abs(settings[0].offset)||3.2);
    refresh();
  };
  el("negative").onclick=()=>{
    mode(false);
    settings.forEach((item,i)=>Object.assign(item,{controller:"Direct",timeMs:20,offset:i?-3.3:-3.2}));
    el("layer").value="Direct";
    refresh(true);
  };
  new ResizeObserver(plot).observe(canvas);
  window.addEventListener("moss:display",plot);
  const magnitude=Number(query.get("pair"));
  if(magnitude>=.1&&magnitude<=5&&match(settings[1],magnitude))mode(true);
  return {
    get active(){return active;},match,clear:()=>mode(false),
    render(rows){
      toggle.disabled=slider.disabled=el("pairsCsv").disabled=false;
      if(!active)return;
      const {offset,controller,timeMs}=settings[1];
      pairs=directionalPairs(rows,controller,timeMs);
      el("differenceCount").textContent=pairs.filter(p=>p.different).length+"/50";
      el("seatCount").textContent=pairs.filter(p=>p.seatChanged).length+"/50";
      slider.value=Math.round(offset*10);
      plot();
    },
    params(params){
      if(!active)return;
      params.set("pair",settings[1].offset);
      params.set("measure",measure.value);
    }
  };
}
