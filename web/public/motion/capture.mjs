// Screen coordinates use image edges as 0 and 1. The third component is
// optical depth relative to the hip centre, with positive values away.
const localVision=globalThis.motionBundle;
const lib=localVision?'':new URL('./data/library/',import.meta.url).href;
const manifest={
  persons:['https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/float16/1/efficientdet_lite2.tflite','sha256-XU6+wQKbyZB66tuee0rJyx2moZ0BrTdSEKmuGLoXMwI='],
  pose_landmarker_lite: ['https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task','sha256-WZKeHR7pUodzXd2DOxnPSsRtKbx6/du/Z1PEWWkNV0o='],
  pose_landmarker_full: ['https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task','sha256-UTSjqtJ6WLk9oAiNQx82baNitE48z740YrOCeoOQEbE='],
  hand_landmarker: ['https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task','sha256-+8KjAIDDxVcJO13fwzRpgTLrNBBEzO4yLM+LzzYHzeE='],
  face_landmarker: ['https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task','sha256-ZBhOIpsmMQe8K4BMZiXbE0H/K7cxh0sLzC/mVE4Lyf8='],
};
const fileset=()=>localVision?.files||{
  wasmLoaderPath:lib+'wasm/vision_wasm_internal.js',
  wasmBinaryPath:lib+'wasm/vision_wasm_internal.wasm'
};
async function weights(name){
 if(localVision)return {modelAssetPath:localVision.models[name]};
 const [url,integrity]=manifest[name];
 const response=await fetch(url,{integrity,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok)throw new Error('Model unavailable');
 return {modelAssetBuffer:new Uint8Array(await response.arrayBuffer())};
}
const fix=v=>Number.isFinite(v)?Math.round(v*10000)/10000:0;
const clamp=(s,a=0,b=1)=>Math.max(a,Math.min(b,s));
const gap=(p,q,r)=>Math.hypot((p[0]-q[0])*r,p[1]-q[1]);
const anchor=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const confidence=(p)=>Math.min(p.visibility??1,p.presence??1);
const pairXY=(p)=>[p.x,p.y];

function solvePairs(subjects,records,loss,limit){
  // Minimum total cost with an explicit penalty for missing assignments.
  let best=Infinity,bestIndices=[];
  const used=new Set(),costs=subjects.map(x=>records.map(y=>loss(x,y)));
  function search(row,subtotal,indices){
    if(subtotal>=best)return;
    if(row===subjects.length){best=subtotal;bestIndices=indices;return;}
    for(let j=0;j<records.length;j++){
      if(used.has(j))continue;
      const c=costs[row][j];
      if(c>=limit) continue;
      used.add(j);search(row+1,subtotal+c,indices.concat(j));used.delete(j);
    }
    search(row+1,subtotal+limit,indices.concat(-1));
  }
  search(0,0,[]);return bestIndices.map(j=>records[j]);
}

export function makeRig(points,xyz,r){
 const body=points.map((p,k)=>[fix(p.x),fix(p.y),fix(xyz[k].z),fix(confidence(p))]);
 const hip=anchor(body[23],body[24]), shoulder=anchor(body[11],body[12]);
 const sizes=[];
 for(const [i,j] of [[11,12],[11,23],[12,24],[23,25],[24,26],[13,11],[14,12],[25,27],[26,28]]){
   const a=xyz[i],b=xyz[j],dist=gap(body[i],body[j],r);
   if(Math.min(body[i][3],body[j][3])>.55&&dist>.047)
     sizes.push(Math.hypot(a.x-b.x,a.y-b.y)/dist);
 }
 sizes.sort((a,b)=>a-b);
 const metre=clamp(sizes.length?sizes[sizes.length>>1]:.47/Math.max(.1,gap(hip,shoulder,r)),.36,8);
 return {body,unit:fix(metre),mid:anchor(hip,shoulder),shoulder,hip,brows:null,palms:[null,null]};
}

export function wardrobe(ctx,body){
 const w=ctx.canvas.width,h=ctx.canvas.height;
 const px=ctx.getImageData(0,0,w,h).data;
 const mix=(a,b,k)=>a.map((v,j)=>v*(1-k)+b[j]*k);
 const patch=(x,y)=>{
  const k=(Math.round(clamp(y)*(h-1))*w+Math.round(clamp(x)*(w-1)))*4;
  return [px[k],px[k+1],px[k+2]];
 };
 const observations=[];
 const left=body[11],right=body[12],ls=body[23],rs=body[24];
 for(const d of [.09,.2,.33,.47]){
  const a=mix(left,ls,d),b=mix(right,rs,d);
  for(const width of [.13,.25,.34,.66,.75,.87]){
   const [x,y]=mix(a,b,width);
   if(x<0||x>1||y<0||y>1)continue;
   // Disregard a hand or forearm crossing the sample point.
   const onArm=[13,14].some(i=>{
    const u=body[i],v=body[i+2];
    if(Math.min(u[3],v[3])<.43)return false;
    const dx=v[0]-u[0],dy=v[1]-u[1];
    const t=clamp(((x-u[0])*dx+(y-u[1])*dy)/(dx*dx+dy*dy+.00001));
    return gap(mix(u,v,t),[x,y],w/h)<.13*gap(left,right,w/h);
   });
   if(onArm)continue;
   observations.push(patch(x,y));
  }
 }
 if(observations.length<4)return null;
 const distance=(a,b)=>a.reduce((acc,c,k)=>acc+Math.abs(c-b[k]),0);
 const rank=observations.map(c=>[observations.reduce((sum,r)=>sum+Math.min(180,distance(c,r)),0),c]).sort((a,b)=>a[0]-b[0]);
 return rank[0][1];
}

function colour(ctx,entity){
 const sample=anchor(entity.mid,entity.shoulder),width=ctx.canvas.width,height=ctx.canvas.height;
 const rgb=ctx.getImageData(Math.floor(clamp(sample[0])*(width-9)),Math.floor(clamp(sample[1])*(height-9)),9,9).data;
 const c=[0,0,0];
 for(let p=0;p<rgb.length;p+=4)for(let j=0;j<3;j++)c[j]+=rgb[p+j];
 return c.map(v=>Math.round(v/81));
}
// Use a coarse colour and outline outside the face oval to style the headpiece.
function headpiece(ctx,face,old){
 const w=ctx.canvas.width,h=ctx.canvas.height;
 const pixels=ctx.getImageData(0,0,w,h).data;
 const width=Math.abs(face[454].x-face[234].x),height=Math.abs(face[152].y-face[10].y);
 if(height*h<16||width*w<13||face[10].y<height*.06)return old;
 const colour=(x,y)=>{
  const i=4*(Math.round(clamp(x)*(w-1))+Math.round(clamp(y)*(h-1))*w);
  return [pixels[i],pixels[i+1],pixels[i+2]];
 };
 const swatches=[];
 for(const hStep of [.045,.095,.16])for(const offset of [-.30,-.21,0,.21,.30]){
  swatches.push(colour(face[10].x+offset*width,face[10].y-height*hStep));
 }
 const rgb=[0,1,2].map(k=>swatches.map(c=>c[k]).sort((a,b)=>a-b)[6]);
 const error=(a,b)=>Math.hypot(...a.map((c,k)=>c-b[k]));
 const support=swatches.filter(c=>error(rgb,c)<79).length;
 if(support<5||Math.min(...rgb)>214)return old;
 const centre=(face[234].x+face[454].x)*.5;
 const tails=[-1,1].map(side=>{
  let n=0;
  for(const dist of [.54,.62,.71]){
   for(const down of [.46,.64,.82,1,1.11]){
    const px=colour(centre+side*dist*width,face[10].y+height*down);
    if(error(rgb,px)<91)n++;
   }
  }
  return n/15;
 });
 const sample=clamp(1.42*(tails[0]+tails[1])*.5-.24);
 const blend=(a,b)=>a==null?b:(a*.84+b*.16);
 return {tone:rgb.map((c,k)=>Math.round(blend(old?.tone[k],c))),cover:fix(blend(old?.cover,sample))};
}

const range=(p,q,r)=>gap(p.mid,q.mid,r)*(p.unit+q.unit)*.5;
const tintDistance=(p,q)=>Math.hypot(...p.map((v,k)=>v-q[k]))/255;
const joints=[11,12,23,24];
const coreScore=x=>joints.reduce((n,k)=>n+x.body[k][3],0);
function samePose(a,b,r){
 if(range(a,b,r)>.14)return false;
 const good=[0,11,12,23,24,25,26,13,14,15,16].filter(j=>Math.min(a.body[j][3],b.body[j][3])>.42);
 return good.length>=5&&good.filter(j=>gap(a.body[j],b.body[j],r)*a.unit<.082).length>=good.length*.86;
}
function continuity(a,b,r,now){
 const dt=now-b.seconds,dtFree=Math.min(dt,.28);
 const pred=b.mid.map((x,j)=>x+dtFree*b.v[j]);
 const error=gap(a.mid,pred,r)*b.unit;
 const scale=Math.abs(Math.log(a.unit/b.unit));
 const shape=gap(a.shoulder,b.shoulder.map((x,j)=>x+dtFree*b.v[j]),r)*b.unit;
 if(error>Math.min(1.05,.35+dt*2.93)||scale>1.05)return Infinity;
 const colour=a.swatch&&b.tint?tintDistance(a.swatch,b.tint):0;
 return error+.12*scale+.16*shape+Math.min(.29,colour*(a.close?.14:.32))+.16*dt;
}

// Keep hypotheses for short gaps, but emit only observed bodies. A swatch
// is a weak cue and is not updated from an overlapping torso.
export class Correspondence{
 constructor(){this.next=0;this.previous=[]}
 step(input,now,r){
  const older=this.previous.filter(x=>x.seconds<=now&&now-x.seconds<.68).slice(-8);
  const fresh=[];
  for(const a of input.slice().sort((a,b)=>coreScore(b)-coreScore(a))){
   if(!fresh.some(b=>samePose(a,b,r)))fresh.push(a);
  }
  fresh.sort((a,b)=>a.mid[0]-b.mid[0]);
  for(const a of fresh)a.close=fresh.some(b=>a!==b&&range(a,b,r)<.46);
  const from=solvePairs(fresh,older,(a,b)=>continuity(a,b,r,now),.82);
  fresh.forEach((a,k)=>{
   const b=from[k];
   a.key=b?.key??++this.next;
   a.seconds=now;a.trim=b?.trim;
   const tint=a.swatch||b?.tint||[115,112,130];
   a.tint=!b?tint:a.close?b.tint:tint.map((c,i)=>Math.round(.83*b.tint[i]+.17*c));
   a.v=a.mid.map((x,i)=>{
    if(!b)return 0;
    const delta=Math.max(.028,now-b.seconds);
    const t=clamp(delta*7,.30,.68);
    return clamp(b.v[i]*(1-t)+(x-b.mid[i])*t/delta,-2,2);
   });
   if(b)a.unit=fix(.29*a.unit+.71*b.unit);
   a.recent=b?.recent?.slice()||[null,null];
   a.held=[false,false];
  });
  this.previous=older.filter(x=>!from.includes(x)).concat(fresh);
  return fresh;
 }
}

// Rotate the forearm towards the top of a square crop. The network
// receives real pixels. Missing palms are never inferred from the crop alone.
function searchPalms(image,work,detector,group,wide,cap){
 const w=image.videoWidth||image.width,h=image.videoHeight||image.height,r=w/h;
 const options=group.flatMap(a=>[0,1].map(side=>({a,wrist:a.body[15+side],side})));
 const pending=options.filter(p=>{
  const {a,wrist}=p;
  if(wrist[3]<.54||wrist[0]<0||wrist[1]<0||wrist[0]>1||wrist[1]>1||h/a.unit<96)return false;
  if(wide.some(hand=>gap(pairXY(hand[0]),wrist,r)*a.unit<.14))return false;
  return !options.some(q=>q!==p&&q.wrist[3]>.36&&gap(q.wrist,wrist,r)*a.unit<.13);
 });
 const found=[];
 const ctx=work.getContext('2d',{alpha:false,willReadFrequently:true}),n=work.width;
 for(const {a,wrist,side} of pending.sort((u,v)=>v.wrist[3]-u.wrist[3]).slice(0,cap)){
   const elbow=a.body[13+side];
   const fingers=[17,19,21].map(k=>a.body[k+side]).filter(p=>p[3]>.42);
   const centre=fingers.length?fingers.reduce((v,p)=>[v[0]+p[0]/fingers.length,v[1]+p[1]/fingers.length],[0,0]):wrist;
   const long=gap(wrist,centre,r)*a.unit;
   if(long>.26||long<.01&&elbow[3]<.58)continue;
   const aim=long>.03?centre:[wrist[0]+(wrist[0]-elbow[0])*.25,wrist[1]+(wrist[1]-elbow[1])*.25];
   const up=-Math.PI/2-Math.atan2((aim[1]-wrist[1])*h,(aim[0]-wrist[0])*w);
   const x=(aim[0]*.7+wrist[0]*.3)*w,y=(aim[1]*.7+wrist[1]*.3)*h;
   const span=clamp(.32+.94*long,.32,.54)*h/a.unit;
   ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#717174';ctx.fillRect(0,0,n,n);
   ctx.save();ctx.translate(n/2,n/2);ctx.rotate(up);ctx.scale(n/span,n/span);
   ctx.drawImage(image,-x,-y);ctx.restore();
   const co=Math.cos(up),si=Math.sin(up);
   for(const points of detector.detect(work).landmarks){
    if(points.length!==21)continue;
    const hand=points.map(p=>({
     x:(x+span*((p.x-.5)*co+(p.y-.5)*si))/w,
     y:(y+span*((p.y-.5)*co-(p.x-.5)*si))/h,z:p.z*span/w
    }));
    const palm=gap(pairXY(hand[0]),pairXY(hand[9]),r)*a.unit;
    if(palm<.028||palm>.173||gap(pairXY(hand[0]),wrist,r)*a.unit>.103)continue;
    found.push(hand);break;
   }
 }
 return found;
}

function wristCost(hand,{x,side},ratio){
 const wrist=x.body[15+side],elbow=x.body[13+side];
 const d=gap(wrist,pairXY(hand[0]),ratio)*x.unit;
 if(wrist[3]<.32||d>.19||elbow[3]<.24&&wrist[3]<.55)return Infinity;
 let penalty=0,n=0;
 for(const [j,p] of [[17,20],[19,8],[21,4]]){
  const guess=x.body[j+side];
  if(guess[3]<.44)continue;
  n++;penalty+=gap(guess,pairXY(hand[p]),ratio)*x.unit;
 }
 return d+(.37*(n?penalty/n:0))+.035*(1-wrist[3]);
}

// Keep a wrist-relative shape briefly after a missing detection. Discard
// close ties and expire hints from their original observation time.
export function attachHands(cast,hands,now,ratio,initial=hands.length){
 for(const a of cast)a.rescanned=[false,false];
 const targets=cast.flatMap(x=>[0,1].map(side=>({x,side})));
 for(const a of targets){
  const wrist=a.x.body[15+a.side];
  a.blocked=wrist[3]<.35||targets.some(b=>{
   if(a===b)return false;
   const other=b.x.body[15+b.side];
   return other[3]>.37&&gap(wrist,other,ratio)*a.x.unit<.068;
  });
 }
 const fit=hands.map(hand=>targets.map(t=>t.blocked?Infinity:wristCost(hand,t,ratio)));
 const assn=solvePairs(hands,targets,(hand,target)=>{
  const costs=fit[hands.indexOf(hand)],score=costs[targets.indexOf(target)];
  if(costs.some((d,k)=>targets[k]!==target&&d<score+.026))return Infinity;
  return score;
 },.213);
 for(const [i,target] of assn.entries()){
  if(!target)continue;
  const {x,side}=target,points=hands[i],base=points[0];
  const pose=points.map(p=>[fix((p.x-base.x)*ratio),fix(p.y-base.y),fix(p.z*ratio)]);
  x.palms[side]=pose;x.rescanned[side]=i>=initial;
  x.recent[side]={pose,now,unit:x.unit,wrist:x.body[15+side]};
 }
 for(const {x,side,blocked} of targets){
  if(x.palms[side])continue;
  const last=x.recent[side],w=x.body[15+side];
  if(blocked||!last||now-last.now>.14||now<=last.now||w[3]<.55||gap(w,last.wrist,ratio)*x.unit>.26){
   x.recent[side]=null;continue;
  }
  x.held[side]=true;
  x.palms[side]=last.pose.map(p=>p.map(c=>fix(c*last.unit/x.unit)));
 }
}


// Additional image passes can isolate overlapping people. Rotate the crop
// itself, then put the detections back in the original pixel coordinates.
export function distinctActors(list,ratio,cap){
 const keypoints=[0,11,12,23,24,25,26];
 const keep=[];
 const strength=a=>coreScore(a)+.38*a.body[0][3]+.12*(a.body[25][3]+a.body[26][3])+(a.support??0);
 for(const candidate of [...list].sort((a,b)=>strength(b)-strength(a))){
  const {mid,shoulder,hip,unit,body}=candidate;
  if(coreScore(candidate)<2.05||mid[0]<0||mid[0]>1||mid[1]<-.03||mid[1]>1.04)continue;
  if(gap(shoulder,hip,ratio)<.069||gap(shoulder,hip,ratio)*unit<.17)continue;
  if(keep.some(prev=>{
   const scale=Math.min(prev.unit,unit);
   const torso=gap(mid,prev.mid,ratio)*scale;
   if(torso<.204)return true;
   const upper=gap(shoulder,prev.shoulder,ratio)*scale;
   const base=gap(hip,prev.hip,ratio)*scale;
   if(Math.min(upper,base)<.134&&torso<.39)return true;
   const overlap=keypoints.filter(k=>body[k][3]>.43&&prev.body[k][3]>.43&&
    gap(body[k],prev.body[k],ratio)*scale<.18);
   return overlap.length>=4;
  }))continue;
  keep.push(candidate);
  if(keep.length===cap)break;
 }
 return keep;
}

function viewsFor(rigs,track,t,r,seq,fast){
 const candidates=[];
 const offer=(u,v,size,xspan,turn=0)=>{
  if(u<.03||u>.97||v<.02||v>.98)return;
  if(candidates.some(q=>Math.abs(q[4]-turn)<.15&&gap(q,[u,v],r)<size*.1))return;
  candidates.push([u,v,size,xspan,turn]);
 };
 const previous=track.filter(a=>t-a.seconds<.50).sort((a,b)=>b.seconds-a.seconds);
 for(const p of previous){
  const dt=Math.min(.17,t-p.seconds);
  const m=p.mid.map((x,j)=>x+p.v[j]*dt);
  if(rigs.some(a=>gap(m,a.mid,r)*p.unit<.25))continue;
  const tip=Math.atan2((p.hip[0]-p.shoulder[0])*r,p.hip[1]-p.shoulder[1]);
  const width=clamp(2.27/p.unit,.42,1.25);
  offer(m[0],m[1],width,width*.53,Math.abs(tip)<.38?0:tip);
 }
 const main=rigs[0];
 if(main){
   const [x,y]=main.mid;
   const side=clamp(2.24/main.unit,.49,1.17);
   const dy=main.hip[1]-main.shoulder[1];
   const direction=main.shoulder[0]-main.hip[0];
   const flat=Math.abs(direction*r)>Math.abs(dy)*1.3;
   if(flat||y>.62)offer(x,Math.max(.19,y-.38*side),side*.93,side*.48);
   if(!fast&&y<.36&&!flat){
     offer(x,Math.min(.80,y+.43*side),side*.99,.52*side,Math.PI/2);
     offer(x,Math.min(.80,y+.43*side),side*.99,.52*side,-Math.PI/2);
   }
   const order=seq%2?[1,-1]:[-1,1];
   for(const k of order){
     const offset=side*(seq%3?.27:.42);
     offer(x+offset*k/r,y+side*.032,side,side*.51,0);
   }
   if(!fast&&!flat&&y<.52)offer(x,Math.min(.81,y+side*.37),side,.54*side,seq%2?Math.PI/2:-Math.PI/2);
 }else{
   for(const x of [.50,.27,.73])offer(x,.51,1.08,.75);
 }
 return candidates.slice(0,fast?1:4);
}

function inspectWindow(canvas,image,task,view){
 const width=image.videoWidth||image.width,height=image.videoHeight||image.height;
 const [x,y,scale,band,angle]=view;
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 const side=canvas.width,zoom=side/(scale*height);
 const lens=band/scale*side;
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#85837f';ctx.fillRect(0,0,side,side);
 ctx.save();ctx.beginPath();ctx.rect((side-lens)/2,0,lens,side);ctx.clip();
 ctx.translate(side/2,side/2);ctx.rotate(angle);ctx.scale(zoom,zoom);
 ctx.drawImage(image,-x*width,-y*height);ctx.restore();
 const detect=task.detect(canvas);
 const co=Math.cos(angle),si=Math.sin(angle);
 const locate=p=>({...p,x:x+((p.x-.5)*co+(p.y-.5)*si)*scale*height/width,y:y+((p.y-.5)*co-(p.x-.5)*si)*scale});
 const picks=[];
 for(const [i,marks] of detect.landmarks.entries()){
  const shoulder=anchor(pairXY(marks[11]),pairXY(marks[12]));
  if(Math.abs(shoulder[0]-.5)>.45*band/scale)continue;
  const rig=makeRig(marks.map(locate),detect.worldLandmarks[i],width/height);
  if(gap(rig.mid,[x,y],width/height)<.285*scale)picks.push(rig);
 }
 return picks;
}

// Require separate person boxes before looking for an additional torso in
// a cropped image. A recent split permits a search during a brief overlap.
export function supportRegions(results,r){
 const boxes=[];
 for(const row of results){
   const {originX:x,originY:y,width:w,height:h}=row.boundingBox;
   if(Math.max(w,h)<.28||row.categories[0].score<.21)continue;
   const anchor=[(x+w/2)/r,y+h/2];
   if(boxes.some(q=>gap(anchor,q,r)<.14*Math.max(w,h)))continue;
   const horizontal=w>h*1.27;
   const d=Math.max(w,h);
   boxes.push([...anchor,d*1.28,Math.min(d*1.17,Math.min(w,h)*1.21),horizontal?Math.PI/2:0]);
 }
 return boxes;
}

// Preserve vertical resolution in panoramic recordings. Combine detections
// in camera coordinates and drop bodies clipped by an interior tile seam.
function locatePeople(finder,frame,tile,panorama){
 const h=frame.videoHeight||frame.height,w=frame.videoWidth||frame.width;
 const rows=[];
 function collect(picture,offset,stretch){
  for(const {categories,boundingBox:b} of finder.detect(picture).detections){
   if(!b)continue;
   if(offset>0&&b.originX<4)continue;
   if(picture===tile&&offset+tile.width*stretch<w-2&&b.originX+b.width>tile.width-4)continue;
   const k=stretch/h;
   rows.push({categories,boundingBox:{originX:offset/h+b.originX*k,originY:b.originY*k,width:b.width*k,height:b.height*k}});
  }
 }
 if(!panorama||w/h<=2.08||w/h>6)collect(frame,0,1);
 else{
  const n=Math.min(4,Math.ceil(w/h/1.72));
  const edge=Math.max(h*1.56,w/n*1.18);
  tile.width=Math.round(320*edge/h);tile.height=320;
  const ctx=tile.getContext('2d',{alpha:false});
  for(let i=0;i<n;i++){
   const offset=i*(w-edge)/(n-1);
   ctx.drawImage(frame,offset,0,edge,h,0,0,tile.width,320);
   collect(tile,offset,h/320);
  }
  rows.sort((a,b)=>b.categories[0].score-a.categories[0].score);
 }
 return supportRegions(rows,w/h);
}

// Sample colours in a regular grid. Disregard uniform exposure changes
// and motion confined to one part of the picture.
export function sceneBoundary(current,previous){
 if(!previous||!current.length||previous.length!==current.length)return false;
 const deltas=Array.from(current,(v,i)=>v-previous[i]);
 const offset=[0,1,2].map(k=>{
  const channel=deltas.filter((_,i)=>i%3===k).sort((a,b)=>a-b);
  return channel[channel.length>>1];
 });
 let jumps=0,total=0;
 for(let i=0;i<deltas.length;i+=3){
  const step=(Math.abs(deltas[i]-offset[0])+Math.abs(deltas[i+1]-offset[1])+Math.abs(deltas[i+2]-offset[2]))/3;
  jumps+=Number(step>29);total+=Math.min(118,step);
 }
 return jumps*3>current.length*.57&&total*3>current.length*42;
}
function grid(ctx){
 const data=ctx.getImageData(0,0,256,144).data;
 const view=new Uint8Array(12*8*3);
 let n=0;
 for(let y=9;y<144;y+=18)for(let x=12;x<252;x+=20)for(let j=0;j<3;j++){
   const i=(y*256+x)*4+j;
   view[n++]=(data[i-16]+data[i+16]+data[i-4096]+data[i+4096])>>2;
 }
 return view;
}

export class MotionReader{
  constructor(){this.identity=new Correspondence();this.tasks=[];this.seq=0;}
  async load({level='full',actors=3,hands=true}={}){
    const task=await import(localVision?.module||lib+'vision_bundle.mjs');
    const files=fileset();
    const open=async(model,Class,overrides)=>{
      const t=await Class.createFromOptions(files,{runningMode:'VIDEO',baseOptions:await weights(model),...overrides});
      this.tasks.push(t);return t;
    };
    this.review=-1;this.since=-10;this.subjects=[];
    if(!localVision){
      try{
        this.finder=await task.ObjectDetector.createFromOptions(files,{
          baseOptions:await weights('persons'),maxResults:5,scoreThreshold:.21,categoryAllowlist:['person']
        });
        this.tasks.push(this.finder);
      }catch{this.finder=null}
    }
    this.strip=typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1):document.createElement('canvas');
    this.fast=level==='lite';this.cycle=0;this.actors=actors;
    this.work=typeof OffscreenCanvas==='function'?new OffscreenCanvas(320,320):document.createElement('canvas');
    this.work.width=this.work.height=320;
    this.pose=await open('pose_landmarker_'+level,task.PoseLandmarker,{runningMode:'IMAGE',numPoses:actors,minPoseDetectionConfidence:.26,minTrackingConfidence:.45,minPosePresenceConfidence:.4});
    if(hands){
      this.gesture=await open('hand_landmarker',task.HandLandmarker,{runningMode:'IMAGE',numHands:4,minHandDetectionConfidence:.31,minHandPresenceConfidence:.43});
      this.mimic=await open('face_landmarker',task.FaceLandmarker,{outputFaceBlendshapes:true,numFaces:actors,minFaceDetectionConfidence:.42,minFacePresenceConfidence:.42});
    }
    const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(256,144):document.createElement('canvas');
    c.width=256;c.height=144;this.screen=c.getContext('2d',{alpha:false,willReadFrequently:true});
  }
  read(image,seconds){
    const ms=this.seq=Math.max(this.seq+1,100+Math.round(seconds*1000));
    const r=(image.videoWidth||image.width)/(image.videoHeight||image.height);
    this.screen.drawImage(image,0,0,256,144);
    const stamp=grid(this.screen);
    const cut=sceneBoundary(stamp,this.stamp);
    this.stamp=stamp;
    if(cut){
      this.review=-1;this.since=-10;this.subjects=[];
      this.identity.previous=[];
    }
    const obs=this.pose.detect(image);
    const rigs=obs.landmarks.map((p,i)=>makeRig(p,obs.worldLandmarks[i],r))
      .filter(x=>x.body.filter(p=>p[3]>.42).length>=6);
    if(this.finder&&seconds>=this.review){
      this.subjects=locatePeople(this.finder,image,this.strip,!this.fast);
      if(this.subjects.length>1)this.since=seconds;
      this.review=seconds+(this.fast?.75:.31);
    }
    const budget=this.finder?(seconds-this.since<1.4?Math.min(this.actors,Math.max(2,this.subjects.length)):1):this.actors;
    let candidates=distinctActors(rigs,r,budget);
    if(budget>1&&this.finder&&(candidates.length<budget||!this.fast)){
      const search=viewsFor(candidates,this.identity.previous,seconds,r,this.cycle++,this.fast);
      for(const box of this.subjects){
        if(!candidates.some(a=>gap(a.mid,box,r)<box[2]*.109))search.unshift(box);
      }
      if(this.subjects.length>1&&!this.fast){
        for(const b of this.subjects){
          if(!search.includes(b))search.unshift(b);
        }
      }
      const recent=this.identity.previous.filter(x=>seconds-x.seconds<.38);
      const rank=rig=>{
        rig.swatch??=wardrobe(this.screen,rig.body)??colour(this.screen,rig);
        const proximity=Math.min(.76,...recent.map(q=>continuity(rig,q,r,seconds)));
        const penalties=this.subjects.map(b=>Math.hypot((rig.mid[0]-b[0])*r/(b[4]?b[2]:b[3]),(rig.mid[1]-b[1])/(b[4]?b[3]:b[2])));
        const nearBox=Math.min(.48,...penalties);
        rig.support=-(this.subjects.length>1?1.46:.55)*nearBox-1.06*proximity;
      };
      const pool=rigs.slice();
      pool.forEach(rank);
      for(const lens of search.slice(0,this.fast?1:5)){
        const extra=inspectWindow(this.work,image,this.pose,lens);
        extra.forEach(rank);pool.push(...extra);
        candidates=distinctActors(pool,r,budget);
        if(candidates.length===budget&&candidates.every(v=>v.support>-.43))break;
      }
    }
    if(!candidates.length)candidates=rigs.slice(0,1);
    for(const x of candidates)x.swatch??=wardrobe(this.screen,x.body)??colour(this.screen,x);
    const set=this.identity.step(candidates,seconds,r);
    if(set.length&&this.gesture){
      const wide=this.gesture.detect(image).landmarks;
      const palms=searchPalms(image,this.work,this.gesture,set,wide,this.fast?1:4);
      attachHands(set,wide.concat(palms),seconds,r,wide.length);
      const result=this.mimic.detectForVideo(image,ms);
      const near=solvePairs(result.faceLandmarks,set,(p,x)=>gap(pairXY(p[1]),x.body[0],r)*x.unit,.19);
      near.forEach((x,index)=>{
        if(!x)return;
        const face=result.faceLandmarks[index],coef=result.faceBlendshapes[index].categories;
        const val=name=>coef.find(e=>e.categoryName===name)?.score??0;
        x.trim=headpiece(this.screen,face,x.trim);
        const eyes=anchor(pairXY(face[33]),pairXY(face[263]));
        const width=Math.max(.004,face[263].x-face[33].x);
        x.brows=[val('eyeBlinkLeft'),val('eyeBlinkRight'),val('jawOpen'),(val('mouthSmileLeft')+val('mouthSmileRight'))/2,val('browInnerUp'),clamp(2.4*(face[1].x-eyes[0])/width,-1.2,1.2),Math.atan2(face[33].y-face[263].y,width*r),clamp((face[1].y-eyes[1])/(r*width)-.31,-.68,.68)].map(fix);
      });
    }
    return {s:fix(seconds),cut,focus:!!this.finder,cast:set.map(({body,unit,tint,key,palms,brows,trim,held,rescanned})=>({key,body,unit,tint,palms,brows,trim,held,rescanned}))};
  }
  destroy(){for(const task of this.tasks)task.close();this.tasks=[];this.stamp=null;this.identity=new Correspondence();}
}


// Individual crops keep a second subject visible when the full-image pose
// detector merges both bodies. The assignment expires after brief occlusion.
export class Ensemble {
  async load({detector}={}){
    if(!(detector instanceof Uint8Array))throw new TypeError('Pass EfficientDet Lite2 model bytes');
    const {ObjectDetector,PoseLandmarker}=await import(lib+'vision_bundle.mjs');
    const files=fileset();
    this.box=await ObjectDetector.createFromOptions(files,{
      baseOptions:{modelAssetBuffer:detector},categoryAllowlist:['person'],scoreThreshold:.24,maxResults:4});
    this.solver=await PoseLandmarker.createFromOptions(files,{baseOptions:await weights('pose_landmarker_full'),numPoses:1,minPoseDetectionConfidence:.23,minPosePresenceConfidence:.3});
    this.c=document.createElement('canvas');this.c.width=384;this.c.height=384;
    this.g=this.c.getContext('2d',{willReadFrequently:true,alpha:false});
    this.serial=0;this.last=[];
  }
  read(image,s){
    const obs=this.box.detect(image);
    const w=image.width,h=image.height,r=w/h,actors=[];
    for(const row of obs.detections){
      const box=row.boundingBox;
      const m=Math.max(box.width,box.height);
      if(m<h*.29)continue;
      const a=box.originX+box.width/2,b=box.originY+box.height/2;
      const cropH=m*1.29, k=384/cropH;
      const x=box.originX-box.width*.09,y=box.originY-box.height*.12;
      this.g.fillStyle='#8b8984';this.g.fillRect(0,0,384,384);
      this.g.drawImage(image,x,y,box.width*1.18,box.height*1.24,192+(x-a)*k,192+(y-b)*k,box.width*1.18*k,box.height*1.24*k);
      const frame=this.solver.detect(this.c);
      if(!frame.landmarks.length)continue;
      const rel=frame.landmarks[0].map(p=>({...p,x:(a+(p.x-.5)*cropH)/w,y:(b+(p.y-.5)*cropH)/h}));
      const obj=makeRig(rel,frame.worldLandmarks[0],r);
      if(Math.abs(obj.mid[0]*w-a)>box.width*.53)continue;
      const rgb=colour(this.g,{mid:[.5,.50],shoulder:[.5,.34]});
      obj.tint=rgb;obj.marker=s;
      obj.score=fix(row.categories[0].score);
      if(actors.every(p=>gap(p.mid,obj.mid,r)>.07))actors.push(obj);
    }
    const history=this.last.filter(a=>s-a.marker<.41&&s>=a.marker);
    const prior=solvePairs(actors,history,(x,y)=>{
      const pred=y.mid.map((v,j)=>v+(s-y.marker)*y.speed[j]);
      return gap(x.mid,pred,r)+.1*Math.abs(Math.log(x.unit/y.unit))+.16*gap(x.tint.map(n=>n/255),y.tint.map(n=>n/255),1);
    },.38);
    actors.forEach((p,n)=>{
      const q=prior[n];p.key=q?.key??++this.serial;
      p.speed=p.mid.map((a,j)=>q?clamp(.51*q.speed[j]+.49*(a-q.mid[j])/Math.max(.025,s-q.marker),-1,1):0);
      if(q){p.unit=fix(.76*q.unit+.24*p.unit);p.tint=q.tint.map((c,k)=>Math.round(c*.7+.3*p.tint[k]))}
    });
    this.last=history.filter(h=>!prior.includes(h)).concat(actors);
    return {s:fix(s),cast:actors.map(({key,body,unit,tint,brows,palms,score})=>({key,body,unit,tint,brows,palms,score})),candidates:obs.detections.length};
  }
  destroy(){this.box.close();this.solver.close();}
}
