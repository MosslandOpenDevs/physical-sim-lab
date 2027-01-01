import {messages} from './bench-labels.mjs';
import {analyse} from './grasp-model.mjs';

const $=id=>document.getElementById(id);
const video=$('recording'), region=document.querySelector('.experiment');
let inputMode='take',objectUrl=null,scanTask=null;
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
function showOrigin(){
 $('take').replaceChildren(...[1,2,3,4].map(i=>new Option(t('take')+' 0'+i,i)));
 if(inputMode!=='take')$('take').append(new Option(inputMode==='local'?t('fromFile'):t('rescanned')+' 0'+trial,'0'));
 $('take').value=inputMode==='take'?trial:0;
 set('limitations',t(inputMode==='local'?'ownLimits':'limitText'));
 set('sourcesTitle',t(inputMode==='local'?'sampleCredit':'sources'));
}
function translate(){
 t=messages(language);document.documentElement.lang=language;document.title=t('question')+' · SO-101 · Mossland';

 for(const n of document.querySelectorAll('[data-t]'))n.textContent=t(n.dataset.t);
 for(const n of document.querySelectorAll('[data-title]'))label(n,n.dataset.title);
 showOrigin();
 if($('loadDialog').open)updateFiles();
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
 if(loading||problem){
   for(const b of $('moments').children)b.disabled=true;
   for(const k of ['fixed','wrist','graph','plan']){const c=$(k);c.getContext('2d')?.clearRect(0,0,c.width,c.height)}
   for(const k of ['openness','height','elapsed','end','seen1','seen2','count'])set(k,'—');
   for(const k of ['result','meaning','caption','coverage'])set(k,'');
   $('mark').hidden=true;
 }else{
   $('blackout').disabled=!blocked;
   $('inspect').disabled=!variants?.pair.coverage.wristOnly;
 }
}
function choose(n){
 mode=n;
 for(const k of ['pair','alone','blackout'])$(k).setAttribute('aria-pressed',String(n===k));
 state=variants?.[mode];request();
}
function discardVideo(){
 if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
}
function begin(kind,k){
 const run=++serial;
 video.pause();video.onseeked=null;discardVideo();
 loading=true;problem=false;inputMode=kind;trial=k;
 record=state=variants=null;index=0;
 busy();showOrigin();updateLink();
 return run;
}
function connect(data,run){
 if(run!==serial)return;
 if(Math.abs(video.duration-data.frames.length/data.rate)>.05)throw Error('Length mismatch');
 record=data;
 const pair=analyse(record),{lift,release,grip,carry}=pair.events;
 const support=pair.rows.filter(x=>x.source==='wrist'&&x.i>=lift&&x.i<release);
 focus=support[Math.floor(support.length/2)]?.i??carry??lift??grip??pair.events.open??0;
 blocked=null;
 if(release-lift>=20){
   const base=Math.max(lift+1,Math.min(focus-9,release-19));
   blocked=[base,base+18];
 }
 variants={pair,alone:analyse(record,{mode:'fixed'}),blackout:blocked?analyse(record,{mask:blocked}):null};
 choose(inputMode==='take'&&variants[mode]?mode:'pair');
 $('scrub').max=data.frames.length-1;
 set('end','/ '+sec(data.frames.length));
 video.playbackRate=Number($('speed').value);
 video.onseeked=()=>{
   if(run!==serial)return;
   if(loading){loading=false;busy();}
   request();
 };
 video.currentTime=(focus+.20)/data.rate;index=focus;
}
async function open(k,scan=null){
 const run=begin(scan?.kind||'take',k);
 const src='data/transfers/take-'+trial;
 const info=scan?scan.record:fetch(src+'.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();});
 const ready=new Promise((resolve,reject)=>{
   video.onloadedmetadata=resolve;
   video.onerror=()=>{if(run===serial){problem=true;loading=false;busy();}reject(Error('Video unavailable'));};
 });
 objectUrl=scan?.url??null;
 video.src=objectUrl||src+'.mp4';video.load();
 try{
   const [data]=await Promise.all([info,ready]);connect(data,run);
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
   b.title=b.disabled?'':sec(state.events[k])+' s';
 }
 const a=state.coverage;
 set('caption',state.events.release==null?t('uncertain'):t('frames')+' · '+a.wristOnly+' '+t('framesEnd'));
 set('coverage',state.events.release==null?t('incomplete'):t('coverage').replace('{all}',a.total).replace('{wrist}',a.wristOnly).replace('{miss}',a.unknown));
 plot(r);
 if(!video.paused&&!video.ended)request();
}
function request(){if(!tick)tick=requestAnimationFrame(draw);}
function save(){
 if(!state)return;
 const source=inputMode==='local'?{input:'local',changes:'Block detection in synchronized views and forward kinematics.'}:{dataset:'https://huggingface.co/datasets/Z0217/so101-pick-cube-dataset/tree/b9561855e37f51239ef81539744063e2039aacea',
   license:'CC BY 4.0',creator:'Z0217',terms:'https://creativecommons.org/licenses/by/4.0/',
   changes:'Filtered servo records, estimated object regions, nominal forward kinematics and event labels.',episode:record.episode};
 const data={...source,detector:inputMode==='take'?'recorded-regions':'browser-colour',coordinates:'Approximate millimetres in nominal robot frame. Z up. No depth or contact sensor.',rate:state.rate,mode,
   excludedFrames:mode==='blackout'?blocked:null,eventFrames:state.events,
   settled:state.landed,observedThroughoutCarry:state.continuous,carryFrames:state.coverage,
   samples:state.rows.map(row=>({frame:row.i,servo:record.frames[row.i].joints,stage:row.status,
     fixed:row.fixed,wrist:row.wrist,source:row.source,evidence:row.evidence,tipMm:row.tip,
     blockEstimateMm:row.status==='unknown'?null:row.point}))};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.download='so101-'+(inputMode==='local'?'local':trial)+'-'+mode+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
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
 if($('loadDialog').open||e.target.matches('button,select,input,summary,a,canvas')||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();play();}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(index+(e.key==='ArrowLeft'?-1:1));}
});
const files=$('loadDialog');
function resetSelection(){
 for(const id of ['movieFile','servoFile'])$(id).value='';
 set('loadError','');
}
function updateFiles(){
 const live=!!scanTask;
 $('loadReady').hidden=live;$('loadBusy').hidden=!live;
 $('runScan').hidden=live;
 const slots=[$('movieFile'),$('servoFile')];
 const chosen=slots.filter(n=>n.files.length).length;
 for(const field of slots){
   const ok=!!field.files.length,label=field.parentElement;
   label.classList.toggle('done',ok);
   const hint=label.querySelector('.fileHint');
   hint.textContent=t(ok?'chosen':'browse');
   hint.removeAttribute('data-t');
 }
 set('runScan',chosen?t('customScan'):t('rescan').replace('{n}','0'+trial));
 set('loadReset',t(chosen&&!live?'clear':'cancel'));
 $('runScan').disabled=chosen===1;
 if(chosen===1)set('loadError',t('pairMissing'));
}
function stopScan(){
 scanTask?.abort();scanTask=null;
 resetSelection();
 if(files.open)files.close();
}
$('loadPair').onclick=()=>{
 video.pause();resetSelection();updateFiles();
 $('loadInfo').open=false;
 set('demoNum',t('take')+' 0'+trial);
 $('demoMP4').href='data/transfers/take-'+trial+'.mp4';
 $('demoLog').href='data/transfers/take-'+trial+'.json';
 files.showModal();
};
$('closeFiles').onclick=stopScan;
files.oncancel=e=>{e.preventDefault();stopScan()};
$('loadReset').onclick=()=>{
 if(scanTask||!($('movieFile').files.length||$('servoFile').files.length))stopScan();
 else{resetSelection();updateFiles()}
};
for(const id of ['movieFile','servoFile'])$(id).onchange=()=>{set('loadError','');updateFiles()};
function progress(i,total,image,row){
 if(i>1&&i%6&&i!==total)return;
 const ctx=$('redScan').getContext('2d');
 ctx.drawImage(image,0,0,640,240);
 ctx.strokeStyle='#93ffe0';ctx.lineWidth=2;
 for(const [box,x] of [[row.fixed,0],[row.wrist,320]]){
   if(box)ctx.strokeRect(x+box[3]*.5-2,box[4]*.5-2,box[5]*.5+4,box[6]*.5+4);
 }
 $('scanBar').value=i/total;set('frameProgress',i+' / '+total);
}
async function resource(url,signal){
 const res=await fetch(url,{signal});
 if(!res.ok)throw Error('failed');
 return res.blob();
}
$('runScan').onclick=async()=>{
 if(scanTask)return;
 const custom=!!$('movieFile').files.length;
 const task=scanTask=new AbortController(),{signal}=task;
 $('scanBar').value=0;set('loadError','');set('frameProgress','…');
 $('redScan').getContext('2d').clearRect(0,0,640,240);updateFiles();
 let url;
 try{
   const [movie,log]=custom?[$('movieFile').files[0],$('servoFile').files[0]]:
    await Promise.all([resource($('demoMP4').href,signal),resource($('demoLog').href,signal)]);
   if(!log?.size||log.size>1048576)throw Error('badLog');
   if(!movie?.size||movie.size>150000000||await movie.slice(4,8).text()!=='ftyp')throw Error('badVideo');
   const {scanRecording}=await import('./scan-block.mjs');
   if(signal.aborted)return;
   url=URL.createObjectURL(movie.slice(0,movie.size,'video/mp4'));
   const data=await scanRecording(url,await log.text(),signal,progress);
   if(signal.aborted)return;
   if(!custom)data.episode=trial-1;
   scanTask=null;resetSelection();files.close();
   open(trial,{url,record:data,kind:custom?'local':'rescan'});
   url=null;
 }catch(err){
   if(signal.aborted)return;
   scanTask=null;updateFiles();
   set('loadError',t(['badLog','badSync','badVideo'].includes(err.message)?err.message:'failed'));
 }finally{
   if(url)URL.revokeObjectURL(url);
 }
};
window.addEventListener('pagehide',e=>{
 stopScan();video.pause();if(!e.persisted)discardVideo();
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
