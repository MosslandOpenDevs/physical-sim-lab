// Exact vertical cut through the lowest point and centre of one Go2 collision
// primitive. Model coordinates are metres and the floor is z=0. Report the
// geometric separation independently of whether MuJoCo emitted a contact.
export function slice(kind,size,centre,matrix){
  const [w,h]=size,up=matrix.slice(6),eps=1e-12;
  // Lowest point in local coordinates. At a tie use the middle of a face.
  let local;
  if(kind==="box")local=Array.from(up,(n,j)=>Math.abs(n)<eps?0:-Math.sign(n)*size[j]);
  else if(kind==="cylinder"){
    const scale=Math.hypot(up[0],up[1]);
    local=[scale>eps?-w*up[0]/scale:0,scale>eps?-w*up[1]/scale:0,Math.abs(up[2])<eps?0:-h*Math.sign(up[2])];
  }else if(kind==="sphere")local=Array.from(up,n=>-w*n);
  else throw new Error("Unsupported primitive");
  const offset=[0,1,2].map(i=>local.reduce((s,n,j)=>s+n*matrix[i*3+j],0));
  const point=offset.map((v,i)=>v+centre[i]);
  const len=Math.hypot(offset[0],offset[1]);
  const [dx,dy]=len>eps?[-offset[0]/len,-offset[1]/len]:[1,0];
  const along=local.map((_,i)=>dx*matrix[i]+dy*matrix[i+3]);
  // Intersect a world-vertical line at section coordinate x with the primitive.
  function span(x){
    let lo=-Infinity,hi=Infinity;
    const origin=local.map((p,i)=>p+along[i]*x);
    for(let j=kind==="box"?0:kind==="cylinder"?2:3;j<3;j++){
      const r=kind==="box"?size[j]:h, v=up[j],o=origin[j];
      if(Math.abs(v)<eps){
        if(Math.abs(o)>r+eps)return null;
      }else{
        const a=(-r-o)/v,b=(r-o)/v;
        lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
      }
    }
    if(kind!=="box"){
      let a=0,b=0,c=-w*w;
      for(let i=0;i<(kind==="sphere"?3:2);i++){
        a+=up[i]*up[i];b+=up[i]*origin[i];c+=origin[i]**2;
      }
      if(a<eps){
        if(c>eps)return null;
      }else{
        const disc=b*b-a*c;
        if(disc<-eps)return null;
        const delta=Math.sqrt(Math.max(0,disc));
        lo=Math.max(lo,(-b-delta)/a);hi=Math.min(hi,(-b+delta)/a);
      }
    }
    if(hi<lo-eps)return null;
    return [point[2]+lo,point[2]+hi];
  }
  return {point,span,gapMm:point[2]*1000};
}

export function crossSection({mujoco,model,data},index){
  const m=mujoco.mjtGeom,t=model.geom_type[index];
  const kind=t===m.mjGEOM_SPHERE.value?"sphere":t===m.mjGEOM_CYLINDER.value?"cylinder":
    t===m.mjGEOM_BOX.value?"box":null;
  const s=index*3,r=index*9;
  return slice(kind,model.geom_size.slice(s,s+3),data.geom_xpos.slice(s,s+3),data.geom_xmat.slice(r,r+9));
}

export function inspectTarget({model,mujoco},pair){
  const marked=pair.map(run=>run.row).filter(row=>row.nonFootMs!==null)
    .sort((a,b)=>a.nonFootMs-b.nonFootMs);
  if(marked.length){
    const {firstGeom:index,firstBody:name,nonFootMs:ms}=marked[0];
    return {index,name,ms,nonFoot:true};
  }
  const first=pair[0].row.firstFootMs;
  const name=["FL","FR","RL","RR"].find(f=>pair[0].row["first"+f+"Ms"]===first);
  return {index:mujoco.mj_name2id(model,mujoco.mjtObj.mjOBJ_GEOM.value,name),name,ms:first,nonFoot:false};
}

// Match both scales. Position axis at x=0 and show the model’s inclusion band.
export function drawCut(canvas,section,extent,accent,opts={}){
  const dpr=opts.dpr??Math.min(2,window.devicePixelRatio||1);
  const w=opts.width??Math.round(canvas.clientWidth*dpr),h=opts.height??Math.round(canvas.clientHeight*dpr);
  if(!w||!h)return;
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  const c=canvas.getContext("2d"),floor=Math.round(h*.74);
  const px=h/extent,mid=Math.round(w*.48);
  const y=mm=>Math.round(floor-mm*px);
  c.clearRect(0,0,w,h);
  c.fillStyle="#112433";c.fillRect(0,0,w,h);
  c.fillStyle="#233a4a";c.fillRect(0,floor,w,h-floor);
  c.fillStyle="#405667";
  for(let x=0;x<w;x+=Math.ceil(dpr*10))c.fillRect(x,floor+3*dpr,Math.ceil(dpr),dpr*4);
  const margin=opts.marginMm??1;
  c.fillStyle="#eda84126";if(margin>0)c.fillRect(0,y(margin),w,Math.max(1,floor-y(margin)));
  c.fillStyle=accent+"77";
  const outline=[];
  for(let x=0;x<w;x+=2){
    const bounds=section.span((x-mid)/(1000*px));
    if(!bounds)continue;
    const high=y(bounds[1]*1000),low=y(bounds[0]*1000);
    c.fillRect(x,high,2,low-high);
    outline.push([x,low]);
  }
  c.beginPath();
  for(const xy of outline)c.lineTo(...xy);
  c.strokeStyle=accent;c.lineWidth=1.25*dpr;c.stroke();
  c.fillStyle="#a0b5c3";c.fillRect(0,floor,w,dpr);
  c.strokeStyle="#ffc475";c.lineWidth=dpr;c.setLineDash([dpr*5,dpr*3]);
  c.beginPath();c.moveTo(0,y(margin));c.lineTo(w,y(margin));c.stroke();c.setLineDash([]);
  const top=y(section.gapMm);
  c.strokeStyle="white";c.lineWidth=1.3*dpr;
  c.beginPath();c.moveTo(mid,floor);c.lineTo(mid,top);c.moveTo(mid-6*dpr,floor);c.lineTo(mid+6*dpr,floor);c.stroke();
  c.fillStyle="#fff";c.beginPath();c.arc(mid,top,3*dpr,0,2*Math.PI);c.fill();
  const bar=[.25,.5,1,2,5,10,20,50,100,200,500].find(n=>n*px>=dpr*18)??500;
  c.textBaseline="middle";c.font=600+" "+Math.round(dpr*11)+"px system-ui";
  const length=bar*px;
  c.fillRect(9*dpr,h-10*dpr,length,1.5*dpr);
  c.fillText(bar+" mm",length+17*dpr,h-10*dpr);
  if(y(margin)>15*dpr&&floor-y(margin)>10*dpr){
    c.fillStyle="#ffc475";c.fillText(margin+" mm",10*dpr,(floor+y(margin))*.5);
  }
}
