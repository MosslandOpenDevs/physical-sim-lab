// The camera looks down -Z. Coordinates are estimates in metres, not a surveyed space.
export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export const times=(p,k)=>p.map(n=>n*k);
export const mag=p=>Math.hypot(...p);
export const norm=p=>times(p,1/Math.max(1e-9,mag(p)));
export const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
export const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
export const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export const centre=(a,b)=>lerp(a,b,.5);
const cross=(a,b)=>[a[1]*b[2]-b[1]*a[2],a[2]*b[0]-b[2]*a[0],a[0]*b[1]-b[0]*a[1]];
const quantile=(x,q=.5)=>x.slice().sort((a,b)=>a-b)[Math.floor((x.length-1)*q)];
const rad=Math.PI/180;
export const focal=1.52;
const flipY=([x,y,z])=>[x,-y,-z];
export function project([x,y,z],ratio){return [.5-x*focal/(ratio*z),.5+y*focal/z]}
export function lift(p,ratio,width){
 const depth=Math.max(width*.43,width*focal+p[2]),size=depth/focal;
 return [(p[0]-.5)*size*ratio,(.5-p[1])*size,-depth];
}
export function retarget(shoulder,elbow,wrist,hand,ceiling=180){
 const a=sub(elbow,shoulder),b=sub(wrist,elbow),u=norm(a),v=norm(b);
 const bend=mag(a)<.025||mag(b)<.025?0:Math.acos(clamp(dot(u,v),-1,1))/rad;
 const delta=Math.max(0,bend-ceiling);
 if(delta<1e-6)return {bend,delta:0,tip:wrist,fingers:hand,error:0};
 let axis=cross(v,u);
 if(mag(axis)<1e-7)axis=cross(v,Math.abs(v[0])<.85?[1,0,0]:[0,0,1]);
 axis=norm(axis);
 const c=Math.cos(delta*rad),s=Math.sin(delta*rad);
 function turn(p){
  const ray=sub(p,elbow);
  return add(elbow,add(add(times(ray,c),times(cross(axis,ray),s)),times(axis,dot(axis,ray)*(1-c))));
 }
 const tip=turn(wrist);
 return {bend,delta,tip,fingers:hand?.map(turn)??null,error:mag(sub(tip,wrist))};
}
function smooth(actor,prev,gain){
 if(!prev||gain===1)return actor;
 const blend=(a,b)=>a&&b?lerp(a,b,gain):b;
 return {...actor,unit:prev.unit+(actor.unit-prev.unit)*gain,
 body:actor.body.map((p,i)=>[...(p[3]>.35&&prev.body[i][3]>.35?blend(prev.body[i],p):p).slice(0,3),p[3]]),
 brows:blend(prev.brows,actor.brows),palms:actor.palms.map((p,i)=>p&&prev.palms[i]?p.map((v,j)=>blend(prev.palms[i][j],v)):p)};
}
function reconstruct(actor,ratio){
 const points=actor.body.map(p=>lift(p,ratio,actor.unit));
 const hands=actor.palms.map((p,i)=>{
  if(!p)return null;
  const wrist=points[15+i];
  return p.map(x=>add(wrist,times(flipY(x),-wrist[2]/focal)));
 });
 const score=actor.body.map(p=>p[3]);
 const centrePoint=centre(points[11],points[12]);
 return {id:actor.key,points,hands,rescanned:actor.rescanned??[false,false],held:actor.held||[false,false],score,colour:actor.tint,trim:actor.trim,face:actor.brows,
   upper:actor.body[23][1]>.88&&actor.body[24][1]>.88,
   chest:centrePoint,waist:centre(points[23],points[24])};
}
export function motionFrame(clip,frame,weight=0,tracks=new Map()){
 const group=[];
 for(const actor of frame.cast){
  const prev=tracks.get(actor.key),dt=prev?frame.s-prev.s:Infinity;
  const gain=weight<=0||dt<0||dt>.18?1:clamp(1-Math.exp(-dt/Math.max(.0001,weight*.001)),.065,1);
  const sm=smooth(actor,prev?.actor,gain);
  tracks.set(actor.key,{s:frame.s,actor:sm});
  group.push(reconstruct(sm,clip.pixel[0]/clip.pixel[1]));
 }
 return {time:frame.s,group};
}
export function playback(clip,weight){
 const history=new Map(),frames=clip.samples.map(f=>motionFrame(clip,f,weight,history));
 const multi=frames.some(f=>f.group.length>1);
 for(const frame of frames)frame.multi=multi;
 const crowd=frames.flatMap(f=>f.group),ratio=clip.pixel[0]/clip.pixel[1];
 const heights=crowd.flatMap(a=>a.points.filter((p,k)=>[27,28,31,32].includes(k)&&a.score[k]>.55&&!a.upper).map(x=>x[1]));
 const centreOf=k=>quantile(crowd.map(a=>a.chest[k]))||0;
 const upper=crowd.filter(a=>a.upper).length>crowd.length*.5;
 const midX=q=>quantile(crowd.map(a=>a.chest[0]),q)||0;
 const x=(midX(.08)+midX(.92))*.5,y=centreOf(1),z=centreOf(2)||-2;
 const spread=crowd.length?quantile(crowd.map(a=>Math.abs(a.chest[0]-x)),.9):0;
 return {ratio,frames,upper,focus:[x,y-(upper?.052:.30),z],spread,ground:heights.length?quantile(heights,.04)-.06:y-1.33};
}
export function frameIndex(frames,t){
 let low=0,high=frames.length-1;
 while(low<high){
  const i=(low+high)>>1;
  if(frames[i].time<t)low=i+1;else high=i;
 }
 return low>0&&t-frames[low-1].time<frames[low].time-t?low-1:low;
}
export function arms(entity,bound){
 return [0,1].map(j=>{
  const s=entity.points[11+j],e=entity.points[13+j],w=entity.points[15+j];
  const ok=Math.min(...[11+j,13+j,15+j].map(i=>entity.score[i]))>=.40&&mag(sub(e,s))>.025&&mag(sub(w,e))>.025;
  const goal=retarget(s,e,w,entity.hands[j],ok?bound:180);
  return {side:j,...goal,ok};
 });
}
// A pinned measurement never falls through to a different elbow.
export function biggest(group,bound,choice=null){
 const actors=choice?group.filter(a=>a.id===choice.id):group;
 const all=actors.flatMap(a=>arms(a,bound).map(m=>({...m,id:a.id})))
   .filter(r=>r.ok&&(!choice||choice.side===r.side));
 return all.sort((a,b)=>b.bend-a.bend)[0]||null;
}
export function armChoices(frames){
 const options=new Map();
 for(const {group} of frames)for(const actor of group){
   for(const {side,ok} of arms(actor,180))if(ok){
     const key=actor.id+'/'+side;
     if(!options.has(key))options.set(key,{id:actor.id,side});
   }
 }
 return [...options.values()].sort((a,b)=>a.id-b.id||a.side-b.side);
}
const fixed=n=>Math.round(n*100000)/100000;
// An extra body returned once next to a continuing track has no temporal
// support. Leave single-person detections and short recordings untouched.
export function pruneFleeting(samples){
 if(samples.length<4)return;
 const hits=new Map();
 for(const row of samples)for(const a of row.cast)hits.set(a.key,(hits.get(a.key)||0)+1);
 for(const row of samples){
  if(row.cast.length>1&&row.cast.some(a=>hits.get(a.key)>1)){
   row.cast=row.cast.filter(a=>hits.get(a.key)>1);
  }
 }
}

export function exportTrial(record,show,limit,lag){
 return {
  schema:'articulation-replay-v2',camera:{width:record.pixel[0],height:record.pixel[1],optical_axis:'-Z',x:'right',y:'up',focal_over_height:focal},
  note:'Single-camera estimates in approximate metres. IDs may restart. No collision, dynamics or actuation. Not ground truth.',
  source:record.sourceType??'example',lag_ms:lag,elbow_ceiling_deg:limit,
  joints:'MediaPipe Pose 0..32, Hand 0..20 relative to the same camera. Indices 0 and 1 in paired lists mean left and right. Low visibility (<0.36) or held fingers are omitted.',
  face:['blinkL','blinkR','jaw','smile','brow','yaw','roll','pitch'],
  timeline:show.frames.map(f=>({t:f.time,people:f.group.map(a=>({
   track:a.id,estimate:a.points.map((p,k)=>a.score[k]<.36?null:p.map(fixed)),visibility:a.score,face:a.face,
   hand_held:a.held,hand_relocalized:a.rescanned,hands:a.hands.map((h,k)=>a.held[k]?null:h?.map(p=>p.map(fixed))??null),
   elbows:arms(a,limit).map(x=>x.ok?{input_deg:fixed(x.bend),output_deg:fixed(x.bend-x.delta),wrist:x.tip.map(fixed),
    gap_m:fixed(x.error),fingers:a.held[x.side]?null:x.fingers?.map(p=>p.map(fixed))??null}:null)
  }))}))
 };
}
