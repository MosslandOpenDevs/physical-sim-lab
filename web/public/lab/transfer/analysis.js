// The probe runs before the policy can move the arm, so A and B share
// every entry in this field. The marks at the right identify the input mask.
import {channels,unit,precision} from "../probe/charts.js";
import {clockStep,stride,stepSeconds} from "../probe/physics.js";
import {steps} from "../probe/controls.js";

const el=id=>document.getElementById(id);
const labels={Joints:"Joints only",Wrench:"Force + torque",Fusion:"All signals"};
const signed=(x,digits)=>(x>0?"+":"")+x.toFixed(digits);
const uses=(model,i)=>model.startsWith("Fusion")||model.startsWith(i<6?"Wrench":"Joints");
function append(parent,tag,value,style){
  const child=document.createElement(tag);
  if(style)child.className=style;
  if(value!==null)child.textContent=value;
  parent.append(child);
  return child;
}

function field(runs,state,pick){
  const signals=runs[0].window;
  const parent=el("field"),fragment=document.createDocumentFragment(),buttons=[];
  append(fragment,"b","ms","tick");
  for(let col=0;col<25;col++)append(fragment,"b",col%6===0?col*10:"","tick");
  append(fragment,"b","A","a");
  append(fragment,"b","B","b");
  for(let row=0;row<20;row++){
    const name=channels[row+1];
    const peak=Math.max(1e-10,...signals.map(x=>Math.abs(x[row])));
    append(fragment,"b",name,"channel");
    for(let col=0;col<25;col++){
      const i=row*25+col;
      const v=signals[col][row];
      const time=(clockStep+stride*col)*stepSeconds;
      const message=name+" · "+time.toFixed(3)+" s · "+signed(v,precision(row+1))+" "+unit(row+1);
      const other=runs[1].window[col][row];
      if(Math.abs(v-other)>1e-6)throw new Error("The sensing windows do not match");
      const button=append(fragment,"button",null,"read");
      button.title=message;
      button.setAttribute("aria-label",message);
      button.tabIndex=i===0?0:-1;
      button.style.setProperty("--strength",Math.round(100*Math.abs(v)/peak)+"%");
      button.dataset.sign=v>=0?"+":"-";
      button.setAttribute("aria-pressed","false");
      button.onkeydown=event=>{
        const delta={ArrowLeft:col?-1:0,ArrowRight:col<24?1:0,ArrowDown:25,ArrowUp:-25,Home:-col,End:24-col}[event.key];
        if(delta===undefined)return;
        event.preventDefault();
        const destination=buttons[i+delta];
        if(destination){
          button.tabIndex=-1;
          destination.tabIndex=0;
          destination.focus();
        }
      };
      button.onclick=()=>{
        const last=parent.querySelector('button[tabindex="0"]');
        if(last)last.tabIndex=-1;
        button.tabIndex=0;
        pick(row+1,clockStep+stride*col);
        el("sensor-value").textContent=message;
      };
      buttons.push(button);
    }
    for(const [i,policy] of state.policies.entries()){
      const active=uses(policy,row);
      const flag=append(fragment,"span",active?"●":"·",active?(i?"b":"a"):"inactive");
      flag.setAttribute("aria-label",(i?"B":"A")+" · "+name+" · "+(active?"Used":"Hidden"));
    }
  }
  parent.replaceChildren(fragment);
  let previous=-1;
  return (frame,channel)=>{
    const col=Math.floor((frame-clockStep)/stride);
    const index=channel&&frame>=clockStep&&frame<=clockStep+24*stride?(channel-1)*25+col:-1;
    if(index===previous)return;
    if(previous!==-1){
      buttons[previous].classList.remove("highlight");
      buttons[previous].setAttribute("aria-pressed","false");
    }
    if(index!==-1){
      buttons[index].classList.add("highlight");
      buttons[index].setAttribute("aria-pressed","true");
      el("sensor-value").textContent=buttons[index].title;
    }else el("sensor-value").textContent="Pick a signal";
    previous=index;
  };
}

function aim(runs,state){
  const {dxMm,dyMm,clearanceMm:c}=state.fixture;
  const residual=([x,y])=>[x+dxMm,y+dyMm];
  const errors=runs.map(r=>residual([r.summary.shiftX,r.summary.shiftY]));
  const seeds=runs.map(r=>r.predictions.map(residual));
  const bound=Math.max(.1,c,...errors.flat().map(Math.abs),...seeds.flat(2).map(Math.abs));
  const span=Math.ceil(bound*10)/10;
  const scale=112/span;
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 342 302");
  svg.setAttribute("role","img");
  svg.setAttribute("aria-label","Residual correction error, X and Y in millimetres");
  function mark(name,values,style,text){
    const elem=document.createElementNS(svg.namespaceURI,name);
    for(const [key,value] of Object.entries(values))elem.setAttribute(key,value);
    elem.setAttribute("class",style);
    if(text)elem.textContent=text;
    svg.append(elem);
  }
  const x=value=>171+value*scale,y=value=>151+value*scale;
  for(let i=-4;i<=4;i++){
    const pos=i*span/4;
    mark("line",{x1:x(pos),y1:y(-span),x2:x(pos),y2:y(span)},i?"rule":"axis");
    mark("line",{x1:x(-span),y1:y(pos),x2:x(span),y2:y(pos)},i?"rule":"axis");
  }
  const side=2*scale*c;
  mark("rect",{x:x(-c),y:y(-c),width:side,height:side},"clearance");
  for(const sign of [-1,1]){
    mark("text",{x:x(sign*span),y:289},"scale",signed(sign*span,1));
    mark("text",{x:24,y:y(sign*span)+4},"scale",signed(sign*span,1));
  }
  mark("text",{x:x(0),y:289},"scale","X / mm");
  mark("text",{x:x(0),y:19},"scale","Y / mm ↓");
  const list=el("error-list");
  list.replaceChildren();
  for(const [i,[ex,ey]] of errors.entries()){
    const style=i?"b":"a",name=i?"B":"A";
    for(const [sx,sy] of seeds[i]){
      mark("line",{x1:x(sx),y1:y(sy),x2:x(ex),y2:y(ey)},"spoke "+style);
      mark("circle",{cx:x(sx),cy:y(sy),r:3.8},"seed "+style);
    }
    if(i)mark("rect",{x:x(ex)-5,y:y(ey)-5,width:10,height:10},"mean "+style);
    else mark("circle",{cx:x(ex),cy:y(ey),r:7.6},"mean "+style);
    const nearLeft=x(ex)<65,nearRight=x(ex)>277;
    const offset=nearLeft?14:nearRight?-14:i?15:-15;
    mark("text",{x:x(ex)+offset,y:y(ey)+(i?17:-10)},"name "+style,name);
    const label=append(list,"div",null,style);
    append(label,"b",name);
    append(label,"span","X "+signed(ex,3)+" · Y "+signed(ey,3));
    append(label,"b",Math.hypot(ex,ey).toFixed(3)+" mm");
  }
  mark("path",{d:"M 165 151 h 12 M 171 145 v 12"},"target");
  el("aim").replaceChildren(svg);
}

async function overview(state,refresh){
  const parent=el("pairs");
  let data;
  try{
    const response=await fetch("data/overview.json");
    if(!response.ok)throw new Error();
    data=await response.json();
  }catch{
    parent.textContent="Summary unavailable. The individual trials are still accessible.";
    return ()=>{};
  }
  const choices=[];
  function describe(us,policy){
    const counts=data[us].pairs[policy];
    el("pair-count").textContent=us/1000+" ms · "+labels[policy]+" · Only A held · "+counts.onlyFixed+
      " · Only B held · "+counts.onlyMixed+" · Both held · "+counts.both+" · Neither held · "+counts.neither;
  }
  append(parent,"b","Physics step","col-header");
  for(const label of Object.values(labels))append(parent,"b",label,"col-header");
  for(const us of steps){
    const row=append(parent,"b",us/1000+" ms","row-header");
    if(us===250)append(row,"span","Unseen");
    for(const [policy,label] of Object.entries(labels)){
      const values=data[us].pairs[policy];
      const cell=append(parent,"button",null,"bar-pair");
      cell.dataset.us=us;
      cell.dataset.input=policy;
      cell.setAttribute("aria-description",label+" · "+us/1000+" ms · A "+values.fixed+" / 1024 · B "+values.mixed+" / 1024");
      for(const [i,n] of [values.fixed,values.mixed].entries()){
        if(i)cell.append(" ");
        const bar=append(cell,"span",null,i?"b":"a");
        const track=append(bar,"i",null);
        track.style.setProperty("--percent",100*n/1024+"%");
        append(bar,"b",n);
      }
      cell.title="Only A held · "+values.onlyFixed+" · Only B held · "+values.onlyMixed+
        " · Both held · "+values.both+" · Neither held · "+values.neither;
      cell.onclick=()=>{
        state.step=us;
        state.policies=[policy,policy+"Mix"];
        refresh();
        el("comparison").scrollIntoView({block:"start"});
      };
      choices.push({us,policy,cell});
    }
  }
  function sync(){
    let selected;
    for(const {us,policy,cell} of choices){
      const active=state.step===us&&state.policies[0]===policy&&state.policies[1]===policy+"Mix";
      cell.setAttribute("aria-pressed",String(active));
      if(active)selected=policy;
    }
    if(selected)describe(state.step,selected);
    else el("pair-count").textContent="Select a pair to compare hold counts.";
  }
  sync();
  return sync;
}

export function setup(state,refresh,seek){
  let update=()=>{},sync=()=>{};
  overview(state,refresh).then(render=>{sync=render;});
  return {
    clear(){
      update=()=>{};
      for(const id of ["aim","error-list","field"])el(id).replaceChildren();
      el("sensor-value").textContent="—";
      sync();
    },
    show(runs){
      update=field(runs,state,(channel,frame)=>{
        state.channel=channel;
        el("channel").value=channel;
        state.inspect=true;
        seek(frame);
      });
      el("sensor-value").textContent="Pick a signal";
      aim(runs,state);
    },
    track(frame,channel){update(frame,channel);},
  };
}
