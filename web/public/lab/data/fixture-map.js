// Draw the common coordinate plane, with one focus stop regardless of the
// number of points. The previous and next buttons offer the same navigation.
const el=id=>document.getElementById(id);
const extent=5,span=230,center=138;
function point({a}){return [center+span*(+a.dxMm)/(extent*2),center-span*(+a.dyMm)/(extent*2)];}
export function fixtureMap(move){
  const slider=el("pair-location"),canvas=slider.querySelector("canvas");
  const ctx=canvas.getContext("2d");
  let active=[],current=0,all=[];
  function draw(){
    if(!ctx||!active.length||slider.closest("details")?.hidden)return;
    const palette=getComputedStyle(document.documentElement);
    const color=key=>palette.getPropertyValue("--"+key).trim();
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,276,276);
    ctx.strokeStyle=color("line");ctx.lineWidth=.8;
    ctx.fillStyle=color("muted");
    ctx.font="12px ui-monospace,monospace";
    for(let i=0;i<5;i++){
      const pos=center+span*(i-2)/4,mark=String((i-2)*2.5);
      ctx.beginPath();
      ctx.moveTo(pos,23);ctx.lineTo(pos,253);
      ctx.moveTo(23,pos);ctx.lineTo(253,pos);
      ctx.stroke();
      ctx.textAlign="center";
      if(i%2===0){ctx.fillText(mark,pos,270);ctx.fillText(mark,11,276-pos+4);}
    }
    ctx.textAlign="right";ctx.fillText("X · mm",223,270);
    ctx.textAlign="left";ctx.fillText("Y · mm",23,14);
    ctx.globalAlpha=.25;ctx.fillStyle=color("muted");
    for(const p of all){
      const [x,y]=point(p);
      ctx.fillRect(x-.7,y-.7,1.4,1.4);
    }
    ctx.globalAlpha=active.length>800 ? .6 : 1;ctx.fillStyle=color("a");
    const size=active.length>800?1.55:active.length>50?3.5:5.5;
    for(const p of active){
      const [x,y]=point(p);
      ctx.fillRect(x-size/2,y-size/2,size,size);
    }
    ctx.globalAlpha=1;
    const [x,y]=point(active[current]);
    ctx.lineWidth=1.5;ctx.strokeStyle=color("b");ctx.fillStyle=color("b");
    ctx.beginPath();ctx.moveTo(x,23);ctx.lineTo(x,253);ctx.moveTo(23,y);ctx.lineTo(253,y);ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fillStyle=color("page");ctx.fill();ctx.stroke();
    ctx.fillStyle=color("b");ctx.fillRect(x-3,y-3,6,6);
    ctx.textAlign="right";ctx.fillStyle=color("ink");
    ctx.fillText(active[current].a.dxMm+" / "+active[current].a.dyMm+" mm",253,14);
  }
  function nearest(e){
    const rect=canvas.getBoundingClientRect();
    const x=276*(e.clientX-rect.left)/rect.width,y=276*(e.clientY-rect.top)/rect.height;
    let best=Infinity,index=0;
    active.forEach((p,i)=>{
      const [a,b]=point(p),d=(x-a)**2+(y-b)**2;
      if(d<best){best=d;index=i;}
    });
    return index;
  }
  slider.onclick=e=>{if(active.length){move(nearest(e));slider.focus({preventScroll:true});}};
  slider.onkeydown=e=>{
    const target={ArrowLeft:current-1,ArrowRight:current+1,ArrowUp:current+1,ArrowDown:current-1,
      PageUp:current+10,PageDown:current-10,Home:0,End:active.length-1}[e.key];
    if(!Number.isInteger(target))return;
    e.preventDefault();move(Math.max(0,Math.min(active.length-1,target)));
  };
  window.addEventListener("moss:display",draw);
  return (pairs,group,pos)=>{
    active=group;current=pos;all=pairs;
    slider.setAttribute("aria-valuemax",group.length);
    slider.setAttribute("aria-valuenow",current+1);
    slider.setAttribute("aria-valuetext",(current+1)+" / "+group.length+" · X "+group[current].a.dxMm+" mm · Y "+group[current].a.dyMm+" mm");
    draw();
  };
}
