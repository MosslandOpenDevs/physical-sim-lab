// The same SVG coordinates drive pointer input and the printed figures.
// All numeric inputs are drawn from the edition's checked records.
export function drawings({d,lab,t,escape,s,num,plus}) {
  const f=x=>Math.round(x*100)/100;
  const color=key=>"var(--"+key+")";
  const rect=(x,y,w,h,ink,r=0)=>'<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" rx="'+f(r)+'" fill="'+color(ink)+'"/>';
  const line=(x,y,u,v,ink="line",width=1,dash="")=>'<path d="M'+f(x)+' '+f(y)+'L'+f(u)+' '+f(v)+'" stroke="'+color(ink)+'" stroke-width="'+width+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const label=(x,y,val,anchor="middle",ink="muted",size=13)=>'<text x="'+f(x)+'" y="'+f(y)+'" text-anchor="'+anchor+'" font-size="'+size+'" fill="'+color(ink)+'">'+escape(String(val))+'</text>';
  const curve=(xx,ink,w=2,dash="")=>'<path d="M'+xx.map(([x,y])=>f(x)+" "+f(y)).join("L")+'" stroke="'+color(ink)+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" fill="none"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const mark=(x,y,ink,r=3,border=0)=>'<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'" fill="'+color(ink)+'" stroke="'+color("paper")+'" stroke-width="'+border+'"/>';
  const svg=(h,body,alt="",name="",w=656)=>'<svg class="plot '+name+'" viewBox="0 0 '+w+' '+h+'" '+
    (alt?'role="img" aria-label="'+escape(alt)+'"':'aria-hidden="true"')+'>'+body+'</svg>';
  function axis({x0,x1,y0,y1,x,y,xt,yt,xf=String,yf=String,unit="",xu="ms"}){
    let a="";
    for(const n of yt)a+=line(x0,y(n),x1,y(n))+label(x0-9,y(n)+4,yf(n),"end");
    for(const n of xt)a+=label(x(n),y1+20,xf(n));
    a+=label(1,y0-10,unit,"start","ink")+label(655,y1+20,xu,"end","ink");
    return a;
  }
  function grid({key,cols,rows,left,top,width,height,sizeY,aria,ariaValue,body}){
    const chosen=s[key]-1,w=width/cols,h=height/rows;
    const x=left+w*(chosen%cols),y=top+h*Math.floor(chosen/cols);
    const outline=(ink,n)=>'<rect x="'+f(x-.5)+'" y="'+f(y-.5)+'" width="'+f(w+1)+'" height="'+f(h+1)+'" fill="none" rx="2" stroke="'+color(ink)+'" stroke-width="'+n+'"/>';
    body+=outline("paper",5)+outline("ink",2.4);
    return '<div class="tiles" data-grid="'+key+'" data-xy="'+[left,top,width,height,cols,rows].join(",")+
      '" tabindex="0" role="slider" aria-label="'+escape(aria)+'" aria-valuetext="'+escape(ariaValue)+
      '" aria-valuemin="1" aria-valuemax="'+(cols*rows)+'" aria-valuenow="'+(chosen+1)+'">'+svg(sizeY,body)+'</div>';
  }
  function landing(value){
    const left=35,top=10,w=9.4,h=13.5;
    let z="";
    d.poses.forEach(([a,c],i)=>{
      const x=left+i%65*w,y=top+Math.floor(i/65)*h;
      const ink=a===null?c===null?"dim":"bright":a===c?"soft":a<c?"a":"b";
      z+=rect(x+.55,y+.65,w-1.1,h-1.3,ink,1.15);
      if(ink==="b"||ink==="dim")z+=line(x+2,y+h-3,x+w-2,y+3,"paper",1.3);
      if(ink==="bright")z+=mark(x+w/2,y+h/2,"dark",2.7);
    });
    for(let j=0;j<12;j+=1)if(j%2===0||j===11)z+=label(23,top+(j+.5)*h+4,36+4*j,"end");
    for(let k=-32;k<=32;k+=8)z+=label(left+(k+32.5)*w,top+12*h+18,plus(k)+"°");
    return grid({key:"pose",cols:65,rows:12,left,top,width:65*w,height:12*h,
      sizeY:196,aria:t.mapLabel,ariaValue:value,body:z});
  }
  function deadlines(){
    const diffs=lab.differences(),x=m=>44+(m-600)*3.52,y=v=>55-5.7*v;
    let z=axis({x0:40,x1:616,y0:24,y1:148,x,y,
      xt:[600,620,640,660,680,700,720,740,760],yt:[4,0,-8,-16],yf:plus,unit:"C − A"});
    for(let m=600;m<=760;m+=2){
      const delta=diffs[m/2];
      z+=rect(x(m)-2.7,Math.min(y(0),y(delta)),5.4,Math.abs(y(0)-y(delta)),delta>0?"b":"a",1);
    }
    if(s.deadline>=600&&s.deadline<=760){
      z+=line(x(s.deadline),20,x(s.deadline),150,"ink",1.6,"3 2");
      z+=mark(x(s.deadline),y(diffs[s.deadline/2]),"ink",4,1);
    }
    z+=label(x(672),21,"672 · +4","middle","b")+label(x(686)+27,143,"686 · −16","start","a");
    return svg(174,z,t.deltaPlot);
  }
  function gap({points,event}){
    const [,threshold,,,flag]=event,x=m=>56+(m-1730)*18.25,y=v=>35+670*(1.15-v);
    let z=axis({x0:54,x1:613,y0:31,y1:180,x,y,xt:[1730,1736,1742,1748,1754,1760],
      yt:[1.15,1.1,1.05,1,.95],yf:v=>v.toFixed(2),unit:"mm"});
    z+=line(54,y(threshold),613,y(threshold),"danger",1.8,"6 3")+label(613,y(threshold)-6,threshold.toFixed(3),"end","danger");
    z+=line(x(flag),24,x(flag),180,"muted",1.2,"3 3")+label(x(flag),16,flag+" ms","middle","ink");
    for(const k of [2,1]){
      const ink=k===1?"a":"b";
      z+=curve(points.map(p=>[x(p[0]),y(p[k])]),ink,k===1?2:3,k===1?"4 5":"");
      for(const p of points)z+=mark(x(p[0]),y(p[k]),ink,k===1?2.9:3.4,.7);
    }
    z+=mark(x(flag),y(event[6]),"danger",5,1.25);
    return svg(208,z,t.gapPlot);
  }
  function base(row){
    const x=m=>53+1.36*(m-row.from),y=v=>20+(850-v)*.41;
    let z=axis({x0:49,x1:599,y0:25,y1:180,x,y,xt:[0,60,120,180,240,300,360,400].map(n=>row.from+n),
      yt:[800,700,600,500],unit:"mm"});
    z+=rect(51,23,x(row.exit)-51,y(500)-23,"wash");
    z+=line(49,y(500),599,y(500),"danger",1.6,"6 3")+line(x(row.exit),23,x(row.exit),180,"muted",1.4,"4 3");
    z+=curve(row.baseMm.map((v,i)=>[x(row.from+2*i),y(v)]),"a",3);
    z+=mark(x(row.exit),y(row.baseMm[60]),"b",4.7,1.1)+label(x(row.exit),15,row.exit+" ms","middle","b");
    if(row.fall){
      z+=mark(x(row.fall),y(row.baseMm.at(-1)),"danger",5,1.2)+label(x(row.fall)+8,155,row.fall+" ms","start","danger");
    }
    return svg(207,z,t.baseGraph);
  }
  function sockets(){
    let z="";
    for(const [k,angles] of [[0,90],[45,135],[0,60]].entries()){
      const normals=angles.map(theta=>[Math.cos(theta*Math.PI/180),Math.sin(theta*Math.PI/180)]);
      const half=normals.map(([u,v])=>5*(Math.abs(u)+Math.abs(v))+.7);
      const [[a,b],[p,q]]=normals,det=a*q-b*p;
      const x=108+220*k,y=88,scale=6.35;
      const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
        const l=i*half[0],r=j*half[1];
        return f(x+scale*(q*l-b*r)/det)+","+f(y-scale*(a*r-p*l)/det);
      });
      z+=rect(x-102,4,204,169,"wash",9)+'<polygon points="'+points.join(" ")+'" fill="'+color("paper")+'" stroke="'+color("a")+'" stroke-width="2.4"/>';
      z+=rect(x-5*scale,y-5*scale,10*scale,10*scale,"plug",1);
      for(const [i,[u,v]] of normals.entries()){
        const len=scale*half[i],p=x+len*u,q=y-len*v;
        z+=line(p,q,p+17*u,q-17*v,"ink",2);
        for(const j of [-1,1])z+=line(p+17*u,q-17*v,p+11*u+4*j*v,q-11*v+4*j*u,"ink",2);
      }
      z+=label(x,196,t[d.conditions.families[k]]+" · "+angles.join("° / ")+"°","middle","ink",14);
    }
    return svg(203,z,t.shapesAlt);
  }
  function matrix(value,rows){
    const left=115,top=32,w=29.7,h=21.5;
    let z="";
    for(let i=0;i<9;i++){
      const mid=top+(i+.5)*h;
      if(i%3===1)z+=label(0,mid+5,t[d.conditions.families[Math.floor(i/3)]],"start","ink",13);
      z+=label(left-8,mid+4,d.conditions.seeds[i%3],"end","muted",12);
      if(i%3===0&&i)z+=line(0,mid-h/2,left+w*18,mid-h/2,"muted",1);
    }
    for(const [k,c] of [.4,.7].entries()){
      z+=label(left+(k+.5)*w*9,20,c.toFixed(1)+" mm","middle","ink",15);
      for(let i=0;i<9;i+=2){
        const at=left+(k*9+i+.5)*w+(i===0?5:i===8?-5:0);
        z+=label(at,top+h*9+17,plus(d.conditions.offsets[i]),"middle","muted",12);
      }
    }
    z+=line(left+9*w,5,left+9*w,226,"ink",1.4);
    z+=label(left-7,20,t.seed,"end")+label(0,top+h*9+17,"x · mm","start");
    rows.forEach((row,i)=>{
      const x=left+i%18*w,y=top+Math.floor(i/18)*h,v=lab.outcome(row);
      z+=rect(x+1.2,y+1.2,w-2.4,h-2.4,["dim","b","danger","a"][v],2.5);
      if(v)z+=label(x+w/2,y+h/2+5,["","+","−","="][v],"middle","symbol",15);
    });
    return grid({key:"cell",cols:18,rows:9,left,top,width:w*18,height:h*9,sizeY:249,
      aria:t.outcomes,ariaValue:value,body:z});
  }
  // The full time grid is visible even when the final 2 ms are excluded.
  function signal(){
    const x=i=>48+8.57*i,y=v=>23+(280-v)*.92;
    let z=axis({x0:x(0),x1:x(64),y0:24,y1:164,x,y,xt:[0,8,16,24,32,40,48,56,64],
      yt:[150,180,210,240,270],xf:v=>3984+v/4,unit:"N"});
    const points=d.trace.slice(-64).map((v,i)=>[x(i),y(v)]);
    z+=curve(points,"muted",1.75);
    if(s.trim)z+=rect(x(56),20,x(64)-x(56),145,"veil")+line(x(56),16,x(56),162,"danger",2,"4 4");
    for(let i=s.phase/250;i<(s.trim?56:64);i+=s.every/250)z+=mark(...points[i],"a",3.6,.9);
    z+=label(x(57)-11,y(d.trace.at(-7))+5,"264.448 N","end","ink",16)+
      label(x(56)-8,y(d.trace.at(-8))-12,"147.527 N","end","ink",14);
    return svg(191,z,t.signalLabel);
  }
  function pulse(){
    let z="";
    d.trace.slice(-24).forEach((v,i)=>{
      const x=4+i*28,y=94-(v-135)*.64;
      z+=line(x,97,x,y,i===16?"a":i===17?"b":"muted",i===16||i===17?4:1.25);
      z+=mark(x,y,i===16?"a":i>=17?"b":"muted",i===16||i===17?5:2.5);
    });
    return svg(101,z,"","pulse");
  }
  function spectrum({ranges}){
    const x=i=>49+.84*i,y=v=>161-135*Math.log10(1+v)/2;
    let z=axis({x0:47,x1:596,y0:26,y1:162,x,y,xt:[1,100,200,300,400,500,600],
      yt:[0,1,3,10,30,100],unit:"N",xu:""});
    for(const k of [1,10])z+=line(47,y(k),596,y(k),k===1?"b":"danger",1.4,"4 4");
    for(const [i,v] of ranges.entries()){
      const rank=648-i;
      z+=mark(x(rank),y(v.width),v.width>10?"danger":v.width>1?"b":"a",1.65);
    }
    const val=ranges.at(-s.rank).width;
    z+='<g class="screen">'+line(x(s.rank),20,x(s.rank),163,"muted",1.15,"3 3")+
      mark(x(s.rank),y(val),"ink",5.5,1.5)+'</g>';
    return svg(191,z,t[s.metric==="miss"?"sortedMiss":"sortedLabel"],"rank-plot");
  }
  function strips({rows,item}){
    // In each row-number bin keep each category present. The three tracks
    // overlap in membership, so the exact counts are printed separately.
    const bins=216,tracks=Array.from({length:bins},()=>[0,0,0]);
    for(const r of rows){
      const q=tracks[Math.floor((r[0]-1)/24)];
      q[0]++;
      if(r[4]!==r[5]||r[6]!==r[7])q[1]++;
      if(r[8]!==r[9])q[2]++;
    }
    const left=15,width=625;
    let z="";
    for(let k=0;k<3;k++){
      const ink=["a","b","danger"][k],y=15+49*k;
      z+=label(left,y,t[["matched","changedSet","changedSplit"][k]],"start","ink",14);
      z+=rect(left,y+7,width,18,"wash");
      for(let j=0;j<bins;j++){
        if(!tracks[j][k])continue;
        z+=rect(left+j*width/bins,y+7,width/bins+.08,18,ink);
      }
    }
    const x=left+width*(item[0]-.5)/5184;
    for(const top of [0,49,98])z+=line(x,top+4,x,top+22,"ink",1.6);
    z+=line(x,138,x,144,"ink",1.6);
    for(const n of [1,1000,2000,3000,4000,5184])z+=label(left+width*(n-1)/5183,158,num(n),n===1?"start":n===5184?"end":"middle");
    return svg(166,z,t.pairLabel);
  }
  function qr(bits,alt){
    let p="";
    for(const [y,row] of bits.entries())for(const [x,c] of [...row].entries())if(c==="1")p+="M"+x+" "+y+"h1v1h-1z";
    return '<svg viewBox="0 0 '+bits.length+' '+bits.length+'" class="qr" role="img" shape-rendering="crispEdges" aria-label="'+escape(alt)+'"><rect width="100%" height="100%" fill="#fff"/><path d="'+p+'" fill="#000"/></svg>';
  }
  return {landing,deadlines,gap,base,sockets,matrix,signal,pulse,spectrum,strips,qr};
}
