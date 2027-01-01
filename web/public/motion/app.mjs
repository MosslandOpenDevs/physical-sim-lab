import {Viewport,skeleton} from './viewport.mjs';
import {strings} from './locales.mjs';
import {pruneFleeting,playback,frameIndex,biggest,armChoices,clamp,exportTrial} from './kinetics.mjs';
import {openReader,eventReady} from './reader-client.mjs';
const $=id=>document.getElementById(id);
const film=$('film'),scrub=$('scrub'),space=$('space'),chart=$('line');
const packed=window.__motionFiles,asset=ref=>packed?.[ref]??'./data/'+ref;
const query=new URLSearchParams(location.search);
const detect=document.documentElement.lang;
let language=['en','ko','ja'].includes(detect)?detect:'en',say=strings(language);
const right=(el,v)=>el.setAttribute('aria-pressed',String(v));
const put=(el,t)=>{if(el.textContent!==t)el.textContent=t};
const text=(id,t)=>put($(id),t);
const hint=(el,t)=>{el.setAttribute('aria-label',t);el.title=t};
const options={sign:[2.25,62],jump:[.36,28],stride:[.96,29],phase:[1.46,34],contact:[1.2,73]};
const builtIn=key=>Object.hasOwn(options,key);
const icons={
 up:'M4 15v5h16v-5M12 3v13M6 9l6-6 6 6',
 down:'M4 15v5h16v-5M12 3v12M6 9l6 6 6-6',
 live:'M4 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM15 10l6-3v10l-6-3',
 moon:'M20 15A8.6 8.6 0 0 1 9 4a8.7 8.7 0 1 0 11 11Z',target:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M1 12h6m10 0h6M12 1v6m0 10v6M11 12h2',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',reset:'M5 8a8 8 0 1 1 0 8M5 3v6h6M10 12h4',
 next:'M6 5 16 12 6 19ZM19 5v14',repeat:'M16 2l4 4-4 4M20 6H9a5 5 0 0 0-5 5M8 22l-4-4 4-4m-4 4h11a5 5 0 0 0 5-5',
 play:'M7 5 19 12 7 19Z',pause:'M8 5v14m8-14v14'};
const icon=k=>k?`<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="${k==='pause'?3.4:1.9}" stroke-linecap="round" stroke-linejoin="round" fill="${k==='play'?'currentColor':'none'}"><path d="${icons[k]}"/></svg>`:'';
const markTime=seconds=>Math.max(0,seconds||0).toFixed(2)+' s';
const srcRef={
 sign:['Armenian Sign Language (ArSL) · gesture','Armenian_Sign_Language_%28ArSL%29_-_%D5%AA%D5%A5%D5%BD%D5%BF_-_gesture.webm','Wikimedia Armenia · Lusine Bekaryan, Armine Bekaryan, Gohar Melikyan','CC BY-SA 4.0'],
 drill:['Conditioning Drill 3 · Alternate Staggered Squat Jump','Conditioning_Drill_3-_Alternate_Staggered_Squat_Jump.webm','Army Combat Fitness Test','Public domain'],
 contact:['Weng Chun Throw Combination','Weng_Chun_Throw_Combination.webm','Docktor No','CC BY-SA 4.0']};
let clipKey='sign',record,tape,job=null,stream=null,objectURL=null,loading=false,playing=false,clock=0;
let dirty=true,last=-1,plot=[],viewport,anchor=null;
const config={bot:true,layer:'points',limit:62,path:true,arm:null};
let choices=[];
function armName(a){
 return '#'+a.id+' · '+say(a.side?'right':'left');
}
function hasReading(i){
 return config.arm?!!plot[i]:tape.frames[i].group.length>=2;
}
function syncArms(locked){
 const sel=$('watchArm');
 const show=!locked&&!$('crop').hidden&&choices.length>0;
 $('armChoice').hidden=!show;
 sel.disabled=!show;
 if(show){
   const names=[new Option(say('selectPeak'),'')];
   for(const [i,x] of choices.entries())names.push(new Option(armName(x),String(i)));
   sel.replaceChildren(...names);
   sel.value=config.arm?String(choices.findIndex(x=>x.id===config.arm.id&&x.side===config.arm.side)):'';
 }else sel.replaceChildren();
 const canJump=!locked&&!$('crop').hidden&&tape?.frames.some((_,i)=>hasReading(i))&&
    tape.frames.some((_,i)=>!hasReading(i));
 $('missing').disabled=!canJump;
 $('keyGaps').hidden=!canJump;
 text('keyGaps',say(config.arm?'armKey':'trackGaps'));
 if(config.arm)text('dual',say('armFrames',plot.filter(Boolean).length+' / '+plot.length));
}
function chooseArm(next){
 config.arm=next;previousLimit=null;
 plot=tape.frames.map(f=>biggest(f.group,180,next));
 if(next&&!plot[frameIndex(tape.frames,clock)]){
  const i=plot.findIndex((v,k)=>v&&tape.frames[k].time>=clock);
  const at=i<0?plot.findIndex(Boolean):i;
  if(at>=0)seek(tape.frames[at].time);
 }
 sync();refresh();
}
const refresh=()=>{dirty=true};
const live=()=>Boolean(stream);
const openingCamera=()=>clipKey==='camera'&&loading&&!stream;
const fit=()=>{$('input').style.setProperty('--aspect',tape?.ratio||1.778)};
function credit(){
 const p=$('credit');p.replaceChildren();
 if(!builtIn(clipKey)){text('credit',say('privacy'));return}
 const a=srcRef[clipKey]??srcRef.drill;
 const link=(title,url)=>{
  const el=document.createElement('a');el.textContent=title;el.href=url;el.target='_blank';el.rel='noopener noreferrer';return el
 };
 const changes=language==='ja'?'抜粋、無音化、画角・解像度の調整':language==='ko'?'발췌·음소거·화면 크기 조정':'Excerpt, muted and reframed';
 p.append(link(a[0],'https://commons.wikimedia.org/wiki/File:'+a[1]),' · ',a[2],' · ',
   a[3].includes('CC')?link(a[3],'https://creativecommons.org/licenses/by-sa/4.0/'):a[3],' · ',changes);
}
function updatePlay(){
 const label=say(playing?'pause':'play');
 $('run').innerHTML=icon(playing?'pause':'play');hint($('run'),label);hint($('cover'),label);
}
function sync(){
 const user=!builtIn(clipKey),short=clipKey==='ended';
 const locked=loading||!record||live();
 for(const id of ['run','scrub','rate','next','cover','repeat','json','find'])$(id).disabled=locked;
 $('find').disabled=locked||!plot.some(r=>r);
 const localPair=user&&!live()&&!!record?.samples.some(row=>row.cast.length>=2);
 $('crop').hidden=clipKey!=='contact'&&!localPair;
 $('split').disabled=loading;$('split').hidden=clipKey!=='contact';
 if(clipKey==='contact'||localPair){
  const n=record?.samples.filter(f=>f.cast.length>=2).length;
  text('dual',say('both',record?n+' / '+record.samples.length:'—'));
 }
 syncArms(locked);
 $('bench').href='transfer.html?lang='+language+'&theme='+(document.documentElement.classList.contains('dark')?'dark':'light');
 $('layers').hidden=short;
 film.hidden=short;$('mask').hidden=false;
 $('input').classList.toggle('history',short);
 $('cover').innerText='';
 for(const el of $('scenes').children)right(el,el.dataset.scene===clipKey);
 for(const el of $('layers').children)right(el,config.layer===el.dataset.k);
 for(const el of $('costumes').children)right(el,(config.bot?'bot':'person')===el.dataset.k);
 for(const id of ['live','liveTouch']){
  $(id).innerHTML=icon('live')+say(live()||openingCamera()?'stop':'live');right($(id),live()||openingCamera());
 }
 text('question',say((user?'user':clipKey)+'Q'));text('prompt',say((user?'user':clipKey)+'P'));
 text('degrees',config.limit+'°');
 text('sourceMode',(user?'':say('pre')+' · ')+say(clipKey));
 text('status',say(short?'noVideo':user?'privacy':clipKey==='phase'?'synthetic':clipKey==='contact'?'unknown':'method'));
 syncAngle();updatePlay();credit();refresh();
}
let previousLimit=null;
function syncAngle(){
 const btn=$('matchPose');
 const selected=tape?.frames.length?plot[frameIndex(tape.frames,clock)]:null;
 const canUndo=previousLimit!==null;
 btn.disabled=loading||live()||(!selected&&!canUndo);
 text('matchPose',say(canUndo?'restoreLimit':selected?.bend>170?'exceed':'matchPose'));
 hint(btn,say(canUndo?'restoreLimit':'nudge'));
}
function matchPose(){
 if(!tape?.frames.length||live())return;
 pause();
 const hit=biggest(tape.frames[frameIndex(tape.frames,clock)].group,180,config.arm);
 if(previousLimit!==null){
  config.limit=previousLimit.value;config.bot=previousLimit.bot;previousLimit=null;
 }else if(hit){
  previousLimit={value:config.limit,bot:config.bot};
  config.limit=clamp(Math.ceil(hit.bend),15,170);config.bot=true;
 }
 $('limit').value=config.limit;sync();
}
function labels(){
 document.title=say('navTitle')+' · Mossland Physical Simulation Lab';
 document.querySelectorAll('[data-msg],[data-ic]').forEach(el=>{
  el.innerHTML=icon(el.dataset.ic)+(el.dataset.msg?say(el.dataset.msg):'');
 });
 document.querySelectorAll('[data-hint]').forEach(el=>hint(el,say(el.dataset.hint)));
 hint($('find'),say('find'));$('scenes').replaceChildren();
 for(const key of Object.keys(options)){
  const b=document.createElement('button'),img=new Image();img.alt='';img.src=asset('clips/'+key+'.jpg');
  b.dataset.scene=key;b.append(img,document.createTextNode(say(key)));
  b.onclick=()=>load(key);$('scenes').append(b);
 }
 sync();report(message,percent);
}
const limit=()=>config.bot?config.limit:180;
function seek(t){
 if(!record||live()||loading)return;
 clock=clamp(t,0,record.duration);
 if(clipKey!=='ended')film.currentTime=clock;
 else anchor=null;
 refresh();
}
function pause(){
 if(!live())film.pause();
 playing=false;anchor=null;updatePlay();
}
async function toggle(){
 if(live()||loading||!record)return;
 if(playing){pause();return}
 if(clock>=record.duration-.01)seek(0);
 playing=true;anchor=null;updatePlay();
 if(clipKey!=='ended'){
  try{await film.play()}catch{if(playing)pause()}
 }
}
function setView(mode){
 if(!viewport||!tape?.frames.length)return;
 const index=frameIndex(tape.frames,clock);
 if(mode==='wrist'&&!config.arm&&!$('armChoice').hidden&&plot[index]){
  const {id,side}=plot[index];
  chooseArm({id,side});
 }
 viewport.setView(mode,tape,tape.frames[index].group,limit(),config.arm);refresh();
}
function redraw(){
 if(!record)return;
 tape=playback(record,+$('smoothing').value);
 choices=!live()&&tape.frames.some(f=>f.multi)?armChoices(tape.frames):[];
 plot=tape.frames.map(f=>biggest(f.group,180,config.arm));fit();refresh();
}
let lastDemo='sign',message='',percent=null;
function report(key,progress=null){
 message=key;percent=progress;
 const pending=loading&&!builtIn(clipKey);
 $('readState').hidden=!message;
 const bar=$('readProgress');
 bar.hidden=!pending;
 if(progress===null)bar.removeAttribute('value');else bar.value=progress;
 text('notice',message?say(message,progress):'');
 text('returnScene',say(pending?'stopReading':'returnScene'));
}
function start(item,at){
 if(builtIn(clipKey))lastDemo=clipKey;
 document.querySelector('main').removeAttribute('data-swap');
 loading=false;report('');
 record=item;clock=at;redraw();scrub.max=item.duration;
 text('length',markTime(item.duration));
 last=-1;
 if(!live()&&clipKey!=='ended'&&at<film.duration)film.currentTime=at;
 setView('home');sync();
}
function shutdown(){
 job?.abort();job=null;
 if(stream){stream.getTracks().forEach(track=>track.stop());stream=null}
 film.pause();film.srcObject=null;film.removeAttribute('src');film.load();
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
 playing=false;anchor=null;
}
function prepare(key,keep=false){
 previousLimit=null;config.arm=null;choices=[];shutdown();
 job=new AbortController();const signal=job.signal;
 record=null;tape=null;plot=[];last=-1;loading=true;clipKey=key;clock=0;
 if(!keep){
  config.limit=options[key]?.[1]??62;
  $('limit').value=config.limit;
 }
 for(const field of ['elapsed','length','count','loss','peak','reason','badges'])text(field,'—');
 scrub.value=0;
 for(const canvas of [$('mask'),$('markers'),chart])canvas.width=canvas.width;
 chart.removeAttribute('aria-valuenow');chart.removeAttribute('aria-valuetext');
 document.querySelector('main').toggleAttribute('data-swap',builtIn(key));
 report(builtIn(key)?'':key==='camera'?'cameraWait':'start');sync();
 return signal;
}
function error(signal,key='failure'){
 if(signal.aborted)return;
 shutdown();loading=false;record=null;tape=null;plot=[];sync();
 document.querySelector('main').removeAttribute('data-swap');
 report(key);
}
async function load(key,keep=false){
 const point=keep?clock:options[key][0],signal=prepare(key,keep);
 try{
  const type=key==='contact'?$('split').value:key;
  const file='analysis/'+type+'.json',path='clips/'+key+'.mp4';
  const json=packed?structuredClone(packed[file]):fetch(asset(file),{signal}).then(r=>r.json());
  const wait=eventReady(film,'loadeddata',signal);
  film.src=asset(path);film.load();
  const [data]=await Promise.all([json,wait]);
  if(signal.aborted)return;
  if(!data.samples.length)throw Error('failure');
  start(data,point);
 }catch(e){error(signal)}
}
async function localVideo(file){
 if(!file)return;
 const signal=prepare('own');
 let problem='failure';
 try{
  objectURL=URL.createObjectURL(file);
  const ready=eventReady(film,'loadeddata',signal);film.src=objectURL;film.load();await ready;
  if(signal.aborted)return;
  if(!Number.isFinite(film.duration)||film.duration>60.001||film.duration<=0)return error(signal,'timeout');
  const [width,height]=[film.videoWidth,film.videoHeight];
  if(width<1||height<1)return error(signal);
  problem='needModels';report('loading');
  const reader=await openReader('full',signal);
  if(signal.aborted)return;
  problem='readFrames';
  const fps=15,count=Math.ceil(film.duration*fps);
  const fileTrack={pixel:[width,height],fps,duration:film.duration,samples:[],sourceType:'file'};
  const canvas=document.createElement('canvas');
  const k=Math.min(1,1080/Math.max(width,height));canvas.width=Math.round(width*k);canvas.height=Math.round(height*k);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<count;i++){
   if(signal.aborted)return;
   const t=i/fps;
   if(Math.abs(film.currentTime-t)>.0003){
    const seeked=eventReady(film,'seeked',signal);film.currentTime=t;await seeked;
   }
   ctx.drawImage(film,0,0,canvas.width,canvas.height);
   fileTrack.samples.push(await reader(canvas,t));if(signal.aborted)return;
   const next=Math.round(100*(i+1)/count);
   if(next!==percent)report('progress',next);
  }
  pruneFleeting(fileTrack.samples);
  start(fileTrack,fileTrack.samples.find(f=>f.cast.length)?.s??0);
  job.abort();
 }catch(e){error(signal,problem)}
}
function freeze(){
 if(!stream)return;
 const data=record;
 shutdown();
 if(!data?.samples.length){load('sign');return}
 const t0=data.samples[0].s;
 const saved={...data,sourceType:'camera',samples:data.samples.map(f=>({...f,s:Math.round((f.s-t0)*1e4)/1e4}))};
 saved.duration=Math.max(.1,saved.samples.at(-1).s);
 clipKey='ended';start(saved,saved.duration);
}
async function camera(){
 if(live()){freeze();return}
 if(openingCamera()){load('sign');return}
 const signal=prepare('camera');
 let problem='consent';
 try{
  const local=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:960},height:{ideal:540}}});
  if(signal.aborted||document.hidden){local.getTracks().forEach(t=>t.stop());if(!signal.aborted)load('sign');return}
  stream=local;sync();
  const ready=eventReady(film,'loadeddata',signal);film.srcObject=stream;
  stream.getVideoTracks()[0].onended=()=>{if(!signal.aborted)freeze()};
  await Promise.all([film.play(),ready]);if(signal.aborted)return;
  problem='needModels';report('loading');
  const read=await openReader('lite',signal);
  if(signal.aborted)return;
  problem='readFrames';
  const data={pixel:[film.videoWidth,film.videoHeight],samples:[],duration:.1,sourceType:'camera'};
  const t0=film.currentTime;
  let seen=false;
  while(!signal.aborted&&stream===local){
   const t=film.currentTime-t0;
   if(data.samples.length&&t<=data.samples.at(-1).s+.016){
    await new Promise(requestAnimationFrame);continue;
   }
   const row=await read(film,t);
   if(signal.aborted)return;
   data.samples.push(row);while(data.samples[0].s<t-12||data.samples.length>360)data.samples.shift();
   data.duration=Math.max(t,.1);
   if(!record){start(data,t);text('length','●')}
   else{
    record=data;clock=t;
    const previous=tape;redraw();
    if(seen){
     tape.focus=previous.focus;tape.ground=previous.ground;tape.upper=previous.upper;
    }
    if(!seen&&row.cast.length)setView('home');
   }
   seen=seen||Boolean(row.cast.length);
   // A synchronous detector can resolve before the browser has painted the previous pose.
   await new Promise(requestAnimationFrame);
  }
 }catch(e){error(signal,problem)}
}
function plotAngle(){
 const g=chart.getContext('2d'),scale=Math.min(devicePixelRatio,2),w=chart.clientWidth,h=chart.clientHeight;
 const width=Math.round(w*scale),height=Math.round(h*scale);
 if(!width||!height)return;
 if(chart.width!==width||chart.height!==height){chart.width=width;chart.height=height}
 g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,w,h);
 const bg=getComputedStyle(document.documentElement);
 const tone=k=>bg.getPropertyValue('--'+k).trim();
 const start=live()?record.samples[0].s:0;
 const x=t=>clamp((t-start)/Math.max(.1,record.duration-start))*w;
 const y=a=>h-6-clamp(a/180)*(h-12);
 const threshold=y(config.limit),left=x(clock);
 if(config.bot){g.fillStyle=tone('tint');g.fillRect(0,0,w,threshold)}
 g.lineWidth=1;g.strokeStyle=tone('border');
 for(const m of [0,90,180]){g.beginPath();g.moveTo(0,y(m));g.lineTo(w,y(m));g.stroke()}
 if(config.bot){
  g.strokeStyle=tone('hot');g.setLineDash([5,4]);g.beginPath();g.moveTo(0,threshold);g.lineTo(w,threshold);g.stroke();g.setLineDash([]);
 }
 if(!$('crop').hidden){
  g.fillStyle=tone('heat');
  for(let i=0;i<tape.frames.length;i++){
    const f=tape.frames[i];if(hasReading(i))continue;
    const end=tape.frames[i+1]?.time??record.duration;
    g.fillRect(x(f.time),h-3,Math.max(.7,x(end)-x(f.time)),3);
  }
 }
 g.lineWidth=2.1;g.lineJoin='round';
 for(let i=1;i<plot.length;i++){
  const a=plot[i-1],b=plot[i];if(!a||!b)continue;
  g.strokeStyle=b.bend>limit()?tone('heat'):tone('mint');
  if(a.id!==b.id||a.side!==b.side)continue;
  g.beginPath();g.moveTo(x(tape.frames[i-1].time),y(a.bend));g.lineTo(x(tape.frames[i].time),y(b.bend));g.stroke();
 }
 const hit=plot[frameIndex(tape.frames,clock)];
 g.strokeStyle=tone('text');g.lineWidth=1.4;g.beginPath();g.moveTo(left,1);g.lineTo(left,h);g.stroke();
 if(hit){
  g.fillStyle=tone('card');g.lineWidth=2.3;
  g.beginPath();g.arc(clamp(left,5,w-5),y(hit.bend),4,0,Math.PI*2);g.fill();g.stroke();
 }
 chart.setAttribute('aria-valuemin',0);chart.setAttribute('aria-valuemax',record.duration.toFixed(2));chart.setAttribute('aria-valuenow',clock.toFixed(2));
}
function updateNumbers(frame){
 const a=biggest(frame.group,limit(),config.arm),actors=frame.group;
 const hands=actors.flatMap(x=>x.hands).filter(Boolean).length;
 const words=[actors.length?say('count',actors.length):say('noTrack')];
 if(frame.multi&&actors.length===1)words.push(say('partial'));
 if(!$('crop').hidden){
   const found=actors.length>=2;
   text('missing',say(config.arm?(a?'nextLoss':'nextArm'):(found?'dropout':'nextPair')));
 }
 const bridged=actors.flatMap(x=>x.held).filter(Boolean).length;
 const local=actors.flatMap(x=>x.rescanned).filter(Boolean).length;
 if(hands>bridged)words.push(say(local?'restored':'hand',hands-bridged));
 if(bridged)words.push(say('carried',bridged));
 if(actors.some(x=>x.face))words.push(say('face'));
 text('count',words.join(' · '));
 text('peak',a?(frame.multi?armName(a):say(a.side?'right':'left'))+' '+a.bend.toFixed(1)+'°':'—');
 text('loss',a&&config.bot?(a.error*100).toFixed(1)+' cm':'—');
 text('reason',!a?say('lost'):!config.bot?say('natural'):a.delta>.05?say('reason',a.delta.toFixed(1)):say('within'));
 $('badges').classList.toggle('warn',Boolean(a&&config.bot&&a.delta>.05));
 syncAngle();text('badges',!a?say(config.arm?'missingArm':'missing'):!config.bot?say('person'):say(a.delta>.05?'short':'reached')+' · '+config.limit+'°');
 $('directions').querySelector('[data-v="wrist"]').disabled=!a;
}
function draw(now){
 if(!tape||!record?.samples?.length||loading)return;
 if(playing&&!live()){
  if(clipKey==='ended'){
   if(anchor!==null)clock+=(now-anchor)*.001*Number($('rate').value);
   anchor=now;
   if(clock>=record.duration){if(film.loop)clock=0;else{clock=record.duration;pause()}}
  }else clock=Math.min(record.duration,film.currentTime);
 }
 const i=frameIndex(tape.frames,clock),frame=tape.frames[i];
 if(last!==i||dirty){
  last=i;dirty=false;
  if(viewport)viewport.paint(tape,i,clipKey==='ended'?{...config,layer:'points'}:config);
  else{
   const mask=$('mask');mask.width=film.videoWidth||1024;mask.height=film.videoHeight||576;
   if(clipKey==='ended'||config.layer==='points')skeleton(mask,frame,tape.ratio,config.arm);
  }
  updateNumbers(frame);
  plotAngle();text('elapsed',markTime(clock));scrub.value=clock;
 }else if(playing){text('elapsed',markTime(clock));scrub.value=clock}
}
function tick(t){draw(t);requestAnimationFrame(tick)}
function save(){
 if(!record||live())return;
 const result=exportTrial(record,tape,limit(),+$('smoothing').value);
 result.presentation=config.bot?'robot':'human';
 if(!builtIn(clipKey))result.sceneChanges=record.samples.filter(f=>f.cut).map(f=>f.s);
 if(!builtIn(clipKey))result.localization=record.samples.some(f=>f.focus)?'person detection and oriented regions':'full frame';
 if(builtIn(clipKey)){
  const [title,file,authors,licence]=srcRef[clipKey]??srcRef.drill;
  result.source={scene:clipKey,title,authors,licence,
    terms:licence.includes('BY-SA')?'https://creativecommons.org/licenses/by-sa/4.0/':null,
    changes:'Motion estimated from an edited, silent excerpt. CC BY-SA adaptations retain the original licence.',
    url:'https://commons.wikimedia.org/wiki/File:'+file,
    layout:clipKey==='phase'?'two adjacent takes from one recording':'single recording',
    tracking:clipKey==='contact'?$('split').value:'full frame'};
 }
 result.provenance='MediaPipe Tasks Vision. Single-camera estimates with an illustrative elbow constraint. Review recording consent and usage rights before reuse.';
 const f=new Blob([JSON.stringify(result)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download='motion-'+clipKey+'.json';
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
function move(direction){
 pause();if(!record||live())return;
 const i=frameIndex(tape.frames,clock),target=clamp(i+direction,0,tape.frames.length-1);
 seek(tape.frames[target].time);
}
function nav(e){
 if(!tape||live())return;
 const r=chart.getBoundingClientRect();
 pause();seek(record.duration*(e.clientX-r.left)/r.width)
}
function setup(){
 if(packed&&!window.motionLocal)document.documentElement.classList.add('packed');
 const theme=document.documentElement.dataset.theme;
 document.documentElement.classList.toggle('dark',theme==='dark');
 try{
  if(!window.WebGL2RenderingContext)throw Error('WebGL 2');
  viewport=new Viewport(space,$('mask'),$('markers'),refresh);
 }catch{
  $('videoOnly').hidden=false;
  document.querySelector('.output').hidden=true;
  document.querySelector('#layers [data-k="twin"]').hidden=true;
  $('tail').closest('label').hidden=true;
 }
 window.addEventListener('moss:display',()=>{
  language=document.documentElement.lang;say=strings(language);
  document.documentElement.classList.toggle('dark',document.documentElement.dataset.theme==='dark');
  labels();
 });
 $('returnScene').onclick=()=>{
  load(lastDemo);
  $('scenes').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
 };
 $('matchPose').onclick=matchPose;
 $('limit').oninput=e=>{previousLimit=null;config.limit=+e.target.value;config.bot=true;sync()};
 $('smoothing').onchange=()=>{redraw();sync();refresh()};
 $('tail').onchange=e=>{config.path=e.target.checked;refresh()};
 $('watchArm').onchange=e=>{
  if(loading||!record||live())return;
  pause();
  chooseArm(e.target.value===''?null:choices[Number(e.target.value)]);
  setView('home');
 };
 $('missing').onclick=()=>{
  if(!tape||live())return;
  const current=frameIndex(tape.frames,clock);
  const present=hasReading(current);
  const changed=(_,k)=>hasReading(k)!==present&&(k===0||hasReading(k-1)===present);
  const spans=tape.frames.filter(changed);
  const next=spans.find(row=>row.time>clock+.001)||spans[0];
  if(next){pause();seek(next.time)}
 };
 $('split').onchange=()=>load('contact',true);
 space.addEventListener('keydown',e=>{
  if(!viewport)return;
  const map={ArrowUp:[0,-.12],ArrowDown:[0,.12],ArrowLeft:[-.12,0],ArrowRight:[.12,0]};
  if(Object.hasOwn(map,e.key)){e.preventDefault();viewport.nudge(...map[e.key])}
  if(e.key==='Home'){e.preventDefault();setView('home')}
  if(['+','=','-'].includes(e.key)){e.preventDefault();viewport.zoom(e.key==='-'?1/1.24:1.24)}
 });
 $('directions').onclick=e=>{if(e.target.dataset.v)setView(e.target.dataset.v)};
 $('near').onclick=()=>viewport?.zoom(1.24);$('far').onclick=()=>viewport?.zoom(1/1.24);
 $('reset').onclick=()=>setView('home');
 for(const id of ['layers','costumes'])$(id).onclick=e=>{
  const key=e.target.closest('button')?.dataset.k;if(!key)return;
  if(id==='layers')config.layer=key;else{previousLimit=null;config.bot=key==='bot'}
  sync();
 };
 $('json').onclick=save;
 $('fileTouch').onclick=$('uploadButton').onclick=()=>$('media').click();
 $('liveTouch').onclick=$('live').onclick=camera;
 $('media').onchange=e=>{const file=e.target.files?.[0];e.target.value='';localVideo(file)};
 $('run').onclick=$('cover').onclick=toggle;
 $('next').onclick=()=>move(1);
 film.loop=true;$('repeat').onclick=()=>{film.loop=!film.loop;right($('repeat'),film.loop)};
 film.onended=()=>{if(!live()&&!film.loop){clock=record?.duration??0;pause();refresh()}};
 film.onloadedmetadata=()=>{if(!live())film.playbackRate=+$('rate').value};
 $('rate').onchange=e=>{if(!live())film.playbackRate=+e.target.value};
 scrub.oninput=e=>{pause();seek(+e.target.value)};
 chart.onpointerdown=e=>{if(live()||!record)return;chart.setPointerCapture(e.pointerId);nav(e)};
 chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))nav(e)};
 chart.onkeydown=e=>{if(!live()&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}};
 $('find').onclick=()=>{
  const i=plot.reduce((ix,point,j)=>point&&(ix<0||point.bend>plot[ix].bend)?j:ix,-1);
  if(i<0)return;
  pause();seek(tape.frames[i].time);setView('home');
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(live())freeze();else if(openingCamera())load('sign');else if(playing)pause()}});
 window.addEventListener('pagehide',()=>{if(live())freeze();else if(openingCamera())shutdown()});
 window.addEventListener('resize',()=>{refresh()});
 new ResizeObserver(refresh).observe(space);
 labels();
 const key=query.get('clip');
 load(builtIn(key)?key:'sign');requestAnimationFrame(tick);
}
setup();
