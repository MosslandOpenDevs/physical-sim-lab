import {messages} from './bench-labels.mjs';
import {analyse} from './grasp-model.mjs';

const $=id=>document.getElementById(id);
const video=$('recording'), region=document.querySelector('.experiment');
const choices=['grip','lift','carry','release','rest'];
const args=new URLSearchParams(location.search);
let language=document.documentElement.lang;
if(!['ko','ja','en'].includes(language))language='en';
let t=messages(language),dark=document.documentElement.dataset.theme==='dark';
let trial=Math.min(4,Math.max(1,Math.floor(Number(args.get('trial'))||2)));
let mode='pair', record, state, variants, blocked, focus, model, serial=0;
let index=0, loading=true, problem=false, tick=0, showPlan=false;
const label=(el,key)=>{el.setAttribute('aria-label',t(key));el.title=t(key);};
const set=(id,text)=>{const node=$(id);if(node.textContent!==text)node.textContent=text;};
const sec=n=>(n/(record?.rate||30)).toFixed(2);
const colour=name=>getComputedStyle(document.documentElement).getPropertyValue('--'+name).trim();
function updateLink(){
 const u=new URL(location.href);
 u.searchParams.set('lang',language);u.searchParams.set('trial',trial);u.searchParams.set('theme',dark?'dark':'light');
 history.replaceState(null,'',u);
 $('toMotion').href='./?lang='+language+'&theme='+(dark?'dark':'light');
}
function theme(){
 document.documentElement.dataset.tone=dark?'night':'day';
 model?.updateTheme(dark);request();
}
function playIcon(){
 const paused=video.paused||video.ended;
 label($('play'),paused?'play':'pause');
 $('play').innerHTML=paused?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3 21 12 6 21Z"/></svg>':'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>';
}
function translate(){
 t=messages(language);document.documentElement.lang=language;document.title=t('question')+' · SO-101 · Mossland';

 for(const n of document.querySelectorAll('[data-t]'))n.textContent=t(n.dataset.t);
 for(const n of document.querySelectorAll('[data-title]'))label(n,n.dataset.title);
 $('take').replaceChildren(...[1,2,3,4].map(i=>new Option(t('take')+' 0'+i,i)));
 $('take').value=trial;
 $('moments').replaceChildren(...choices.map(key=>{
   const b=document.createElement('button');b.textContent=t(key);b.dataset.stage=key;
   b.onclick=()=>seek(state.events[key]);return b;
 }));
 playIcon();set('modelBadge',t(showPlan?'plan':'estimate'));
 busy();updateLink();request();
}
function busy(){
 region.setAttribute('aria-busy',String(loading));
 set('pending',problem?t('failed'):loading?t('loading'):'');
 for(const el of document.querySelectorAll('.transport button,.transport select,.transport input,.mode button,#download,#inspect')){
   el.disabled=loading||problem;
 }
}
function choose(n){
 mode=n;
 for(const k of ['pair','alone','blackout'])$(k).setAttribute('aria-pressed',String(n===k));
 state=variants?.[mode];request();
}
async function open(k){
 const run=++serial;
 video.pause();loading=true;problem=false;busy();trial=k;$('take').value=k;
 record=state=variants=null;index=0;
 updateLink();
 const src='data/transfers/take-'+trial;
 const info=fetch(src+'.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();});
 const ready=new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=reject;});
 video.src=src+'.mp4';video.load();
 try{
   const [data]=await Promise.all([info,ready]);
   if(run!==serial)return;
   if(Math.abs(video.duration-data.frames.length/data.rate)>.05)throw Error('Length mismatch');
   record=data;
   const pair=analyse(record);
   const support=pair.rows.filter(x=>x.source==='wrist'&&x.i>=pair.events.lift&&x.i<pair.events.release);
   focus=support[Math.floor(support.length/2)]?.i??pair.events.carry;
   const base=Math.max(pair.events.lift+1,Math.min(focus-9,pair.events.release-19));
   blocked=[base,base+18];
   variants={pair,alone:analyse(record,{mode:'fixed'}),blackout:analyse(record,{mask:blocked})};
   choose(mode);
   $('scrub').max=data.frames.length-1;
   set('end','/ '+sec(data.frames.length));
   video.playbackRate=Number($('speed').value);
   video.onseeked=()=>{
     if(run!==serial)return;
     if(loading){loading=false;busy();}
     request();
   };
   video.currentTime=(focus+.20)/data.rate;
   index=focus;
 }catch(err){
   if(run!==serial)return;
   problem=true;loading=false;busy();
 }
}
function seek(n) {
 if(!state||loading||n==null)return;
 video.pause();index=Math.max(0,Math.min(state.rows.length-1,Math.round(n)));
 video.currentTime=(index+.20)/state.rate;request();
}
function play(){
 if(!state||loading)return;
 if(!video.paused){video.pause();return;}
 if(video.ended||index>=state.rows.length-2)video.currentTime=0;
 video.play().catch(()=>playIcon());
}
function inspect(){
 choose(mode==='alone'?'pair':'alone');seek(focus);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('inspect').animate?.([{opacity:.72},{opacity:1}],{duration:160});
}
function camera(el,left,obs,off,masked) {
 const ctx=el.getContext('2d');
 ctx.fillStyle='#243448';ctx.fillRect(0,0,640,480);
 if(!off && !masked)ctx.drawImage(video,left?0:640,0,640,480,0,0,640,480);
 else{
   ctx.fillStyle='#cad6e2';ctx.font='600 40px system-ui';ctx.textAlign='center';
   ctx.fillText(t(off?'off':'mask'),320,253);
 }
 if(obs && !off && !masked){
   const [,,area,x,y,w,h]=obs, m=left?10:16;
   ctx.strokeStyle='#071828ce';ctx.lineWidth=10;ctx.strokeRect(x-m,y-m,w+2*m,h+2*m);
   ctx.strokeStyle='#96ffe2';ctx.lineWidth=5;ctx.strokeRect(x-m,y-m,w+2*m,h+2*m);
 }
 const key=left?'seen1':'seen2';
 set(key,t(off?'off':masked?'mask':obs?'seen':'low'));$(key).classList.toggle('seen',!!obs&&!masked&&!off);
}
function plot(r){
 const c=$('graph'),w=c.clientWidth,h=c.clientHeight,k=Math.min(devicePixelRatio,2);
 if(!w||!h)return;
 if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){
   c.width=Math.round(w*k);c.height=Math.round(h*k);
 }
 const g=c.getContext('2d'),x=i=>2+(w-4)*i/(state.rows.length-1);
 g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h);
 const top=6,bottom=h-18;
 g.font='500 10px system-ui';g.fillStyle=colour('sub');
 for(let i=0;i<state.rows.length;i+=state.rate*(w<425?3:2)){
   g.textAlign=i?'center':'left';
   if(w-x(i)>12)g.fillText(i/state.rate+'s',x(i),h-2);
   g.fillStyle=colour('line');g.fillRect(x(i),top,1,bottom-top);g.fillStyle=colour('sub');
 }
 g.fillStyle=colour('line');g.fillRect(0,bottom,w,1);
 for(const row of state.rows)if(row.gripped&&(!row.fixed||row.hidden)){
   g.fillStyle=row.source==='wrist'?'#17ae953d':'#f07b2d59';
   g.fillRect(x(row.i),top,Math.max(1,w/state.rows.length),bottom-top);
 }
 for(const [get,tint] of [[q=>q.gap,'hot'],[q=>q.gripped && q.status!=='unknown'?q.rise:null,'aqua']]){
   g.beginPath();g.strokeStyle=colour(tint);g.lineWidth=2;g.lineJoin='round';
   let linked=false;
   for(const v of state.rows){
     const value=get(v);
     if(value==null){linked=false;continue;}
     const a=x(v.i),b=bottom-Math.max(0,Math.min(1,value/105))*(bottom-top);
     if(!linked)g.moveTo(a,b);else g.lineTo(a,b);linked=true;
   }
   g.stroke();
 }
 const a=x(r.i);g.fillStyle=colour('ink');g.fillRect(a-1,top,2,bottom-top+1);
 g.beginPath();g.arc(a,top,3.5,0,2*Math.PI);g.fill();
}
function plan(r) {
 const c=$('plan'),g=c.getContext('2d');
 c.width=c.clientWidth*2;c.height=c.clientHeight*2;
 const size=Math.min(c.width,c.height)/440;
 g.setTransform(size,0,0,-size,c.width/2,c.height*.9);
 g.fillStyle='#69b1ad55';g.fillRect(14,148,122,166);
 g.strokeStyle='#147368';g.lineWidth=3;g.strokeRect(14,148,122,166);
 g.beginPath();g.lineCap='round';g.lineWidth=20;g.strokeStyle=colour('sub');
 r.nodes.forEach(([x,y])=>g.lineTo(-y,x));g.stroke();
 g.fillStyle='#f45724';
 if(r.point)g.fillRect(-r.point[1]-10,r.point[0]-10,20,20);
}
function draw(){
 tick=0;
 if(!state||loading||problem||video.readyState<2)return;
 if(video.seeking)return;
 index=Math.max(0,Math.min(state.rows.length-1,Math.floor(video.currentTime*state.rate+.001)));
 const r=state.rows[index];
 $('scrub').value=index;
 $('scrub').setAttribute('aria-valuetext',sec(index)+' s');
 set('elapsed',sec(index));set('openness',Math.round(r.gap)+'%');
 set('height',r.gripped&&r.status!=='unknown'?'≈ '+Math.round(r.rise)+' mm':'—');
 camera($('fixed'),true,r.fixed,false,r.hidden);
 camera($('wrist'),false,r.wrist,mode==='alone',r.hidden);
 if(model){
   model.resize();const info=model.show(state,index), c=$('mark'),q=info.block;
   c.hidden=!q||q[0]<.12||q[0]>.88||q[1]<.21||q[1]>.86||Math.abs(q[2])>1||r.status==='unknown';
   if(!c.hidden){set('mark',t('block'));const sign=q[0]>.64?-1:1;c.dataset.side=sign===1?'r':'l';c.style.left='calc('+100*q[0]+'% + '+(sign*27)+'px)';c.style.top='calc('+q[1]*100+'% - 15px)';}
 } else if(showPlan)plan(r);
 const lost=r.status==='unknown', broken=r.status==='rest'&&!state.continuous;
 const focusWrist=r.source==='wrist'&&!lost;
 const title=lost?'unknownTitle':broken?'broken':focusWrist?'restored':r.status+'Title';
 const detail=lost&&mode==='blackout'?'gap':broken?'brokenText':focusWrist?'restoredText':r.status+'Text';
 set('result',t(title));set('meaning',t(detail));
 $('icon').classList.toggle('wait',lost||broken||r.status==='release');
 set('count',String(index).padStart(3,'0')+' / '+(state.rows.length-1));
 const active=choices.filter(b=>state.events[b]<=index).at(-1);
 for(const b of $('moments').children){
   const k=b.dataset.stage;
   b.setAttribute('aria-pressed',String(k===active));b.disabled=state.events[k]==null;
   if(!b.disabled)b.title=sec(state.events[k])+' s';
 }
 const a=state.coverage;
 set('caption',t('frames')+' · '+a.wristOnly+' '+t('framesEnd'));
 set('coverage',t('coverage').replace('{all}',a.total).replace('{wrist}',a.wristOnly).replace('{miss}',a.unknown));
 plot(r);
 if(!video.paused&&!video.ended)request();
}
function request(){if(!tick)tick=requestAnimationFrame(draw);}
function save(){
 if(!state)return;
 const data={dataset:'https://huggingface.co/datasets/Z0217/so101-pick-cube-dataset/tree/b9561855e37f51239ef81539744063e2039aacea',
   license:'CC BY 4.0',creator:'Z0217',terms:'https://creativecommons.org/licenses/by/4.0/',
   changes:'Filtered servo records, estimated object regions, nominal forward kinematics and event labels.',episode:record.episode,coordinates:'Approximate millimetres in nominal robot frame. Z up. No depth or contact sensor.',rate:state.rate,mode,
   excludedFrames:mode==='blackout'?blocked:null,eventFrames:state.events,
   settled:state.landed,observedThroughoutCarry:state.continuous,carryFrames:state.coverage,
   samples:state.rows.map(row=>({frame:row.i,servo:record.frames[row.i].joints,stage:row.status,
     fixed:row.fixed,wrist:row.wrist,source:row.source,evidence:row.evidence,tipMm:row.tip,
     blockEstimateMm:row.status==='unknown'?null:row.point}))};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.download='so101-'+trial+'-'+mode+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
window.addEventListener('moss:display',()=>{
 language=document.documentElement.lang;dark=document.documentElement.dataset.theme==='dark';
 theme();translate();
});
$('take').onchange=e=>open(Number(e.target.value));
$('inspect').onclick=inspect;
$('play').onclick=play;
$('back').onclick=()=>seek(index-1);$('next').onclick=()=>seek(index+1);
$('scrub').oninput=e=>seek(+e.target.value);
$('speed').onchange=e=>{video.playbackRate=+e.target.value;};
$('download').onclick=save;
for(const key of ['pair','alone','blackout'])$(key).onclick=()=>{
  video.pause();choose(key);
  if(key==='blackout'&&(index<blocked[0]||index>=blocked[1]))seek(blocked[0]+Math.floor((blocked[1]-blocked[0])/2));
};
for(const key of ['reset','top','side'])$(key).onclick=()=>{model?.home(key==='side'?'front':key);request();};
$('minus').onclick=()=>model?.zoom(1.19);$('plus').onclick=()=>model?.zoom(.84);
video.onplay=video.onpause=video.onended=()=>{playIcon();request();};
video.ontimeupdate=request;
addEventListener('resize',request);
document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();});
document.addEventListener('keydown',e=>{
 if(e.target.matches('button,select,input,summary,a,canvas')||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();play();}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(index+(e.key==='ArrowLeft'?-1:1));}
});
theme();translate();open(trial);
import('./bench-view.mjs').then(({Bench})=>{
 model=new Bench($('webgl'),request);model.updateTheme(dark);
 $('webgl').onkeydown=e=>{
   if(!e.key.startsWith('Arrow'))return;e.preventDefault();
   const view=model.camera,orbit=model.controls,delta=view.position.clone().sub(orbit.target);
   const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';
   const axis=horizontal?view.up:view.up.clone().cross(delta).normalize();
   delta.applyAxisAngle(axis,['ArrowUp','ArrowLeft'].includes(e.key)?.14:-.14);
   view.position.copy(orbit.target).add(delta);orbit.update();request();
 };
 request();
}).catch(()=>{
 showPlan=true;$('plan').hidden=false;$('webgl').hidden=true;
 $('reset').hidden=true;document.querySelector('.view-tools').hidden=true;
 set('modelBadge',t('plan'));request();
});
