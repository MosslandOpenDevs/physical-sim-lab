// Shared axes for both trials. Use every replay sample, including short load spikes.
export function limits(traces){
  let min=0,max=24,load=1;
  for(const trace of traces)for(const row of trace){
    min=Math.min(min,Math.floor(row.depth*1000));
    max=Math.max(max,Math.ceil(row.depth*1000));
    load=Math.max(load,Math.ceil(row.load));
  }
  return {min,max,load};
}

export function rail(panel,index,delta,visible,scale,lang,seek,overlay){
  if(overlay)scale={...scale,load:Math.max(scale.load,Math.ceil(overlay.limit*1.1))};
  const canvas=panel.select("history"),slider=panel.select("inspect");
  const {lo,hi}=visible,start=lo+delta,end=hi+delta;
  const trace=panel.run.trace,row=trace[index];
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const ratio=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
  }
  const ctx=canvas.getContext("2d"),style=getComputedStyle(canvas);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const x=i=>6+(w-12)*(i-start)/Math.max(1,end-start);
  const ink=style.color,tone=style.getPropertyValue("--tone").trim();
  ctx.font="11px system-ui";
  for(const [base,label,y] of [
    [39,scale.min+"…"+scale.max+" mm",r=>39-23*(r.depth*1000-scale.min)/(scale.max-scale.min)],
    [82,"0…"+scale.load+" N",r=>82-23*r.load/scale.load]
  ]){
    ctx.fillStyle=ink;
    ctx.fillText(label,6,base-27);
    ctx.fillStyle=tone;
    ctx.globalAlpha=.08;
    ctx.fillRect(6,base-23,w-12,24);
    ctx.globalAlpha=1;
    ctx.beginPath();
    for(let i=start;i<=end;i++)ctx.lineTo(x(i),y(trace[i]));
    ctx.strokeStyle=tone;
    ctx.lineWidth=1.6;
    ctx.stroke();
    ctx.lineTo(x(end),base);
    ctx.lineTo(x(start),base);
    ctx.globalAlpha=.22;
    ctx.fill();
    ctx.globalAlpha=1;
    if(overlay&&base===82){
      for(const interval of overlay.intervals){
        if(interval.end<start||interval.start>end)continue;
        const left=x(Math.max(start,interval.start));
        const right=x(Math.min(end,interval.end));
        ctx.fillStyle=interval.sustained?"#ff665e":"#ffce58";
        ctx.globalAlpha=.36;
        ctx.fillRect(left-1,59,right-left+2,23);
        ctx.globalAlpha=1;
        if(interval.sustained)ctx.fillRect(left-1,59,right-left+2,3);
      }
      ctx.strokeStyle=ink;
      ctx.setLineDash([4,3]);
      ctx.lineWidth=1;
      const line=y({load:overlay.limit});
      ctx.beginPath();ctx.moveTo(6,line);ctx.lineTo(w-6,line);ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle=ink;
    ctx.beginPath();
    ctx.arc(x(index),y(row),3.5,0,Math.PI*2);
    ctx.fill();
  }
  ctx.fillStyle=tone;
  for(let i=start;i<=end;i++){
    if(trace[i].load>.05)ctx.fillRect(x(i),86,i===end?1:Math.max(1,x(i+1)-x(i)),3);
  }
  ctx.fillStyle=ink;
  ctx.fillRect(x(index)-.5,15,1,68);
  const time=(index*.002).toFixed(3)+" s";
  ctx.fillText(time,w-6-ctx.measureText(time).width,12);
  slider.min=lo;slider.max=hi;slider.value=index-delta;
  slider.disabled=false;
  slider.setAttribute("aria-label",panel.letter+" · "+["Depth and normal load · seek","삽입 깊이와 접촉 하중 그래프에서 시점 선택","深さと垂直抗力のグラフで時刻を選択"][lang]);
  slider.setAttribute("aria-valuetext",time+", "+(row.depth*1000).toFixed(2)+" mm, "+row.load.toFixed(overlay?3:1)+" N");
  slider.oninput=()=>seek(Number(slider.value));
}
