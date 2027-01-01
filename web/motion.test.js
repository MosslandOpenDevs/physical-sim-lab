import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyse,armPose,qualified} from './public/motion/grasp-model.mjs';
import {Correspondence,attachHands,supportRegions,sceneBoundary} from './public/motion/capture.mjs';
import {playback,exportTrial,pruneFleeting,armChoices,biggest} from './public/motion/kinetics.mjs';

const read=name=>JSON.parse(readFileSync(new URL('./public/motion/data/'+name+'.json',import.meta.url)));
const take=i=>read('transfers/take-'+i);
const shirt=[94,50,151],contrast=[34,184,196];
function observation(x,swatch=shirt) {
 const body=Array.from({length:33},(_,k)=>[x+(k%2===0?-.061:.061),k<11?.14:k<23?.33:.58,0,.91]);
 return {body,mid:[x,.455],shoulder:[x,.33],swatch,unit:1.52,palms:[null,null]};
}
test('track numbers follow crossing paths through a skipped detection',()=>{
 const match=new Correspondence();
 const track=(t,...actors)=>match.step(actors,t,1).map(p=>p.key);
 assert.deepEqual(track(0,observation(.31),observation(.69,contrast)),[1,2]);
 track(.06,observation(.36),observation(.64,contrast));
 track(.12,observation(.41),observation(.59,contrast));
 assert.deepEqual(track(.18,observation(.46),observation(.46)),[1]);
 assert.deepEqual(track(.24),[]);
 assert.deepEqual(track(.36,observation(.37,contrast),observation(.63)),[2,1]);
 assert.deepEqual(track(1.5,observation(.63)),[3]);
});
test('ambiguous overlapping wrists do not share a hand',()=>{
 const p=observation(.5);
 for(let k=15;k<=21;k+=2)p.body[k+1]=p.body[k];
 const cast=new Correspondence().step([p],0,1);
 attachHands(cast,[Array(21).fill({x:.561,y:.33,z:0})],0,1);
 assert.deepEqual(p.palms,[null,null]);
});
test('short hand holds never enter exported measurements',()=>{
 const identity=new Correspondence();
 const record={pixel:[960,960],samples:[0,.06,.12,.18].map(s=>{
   const cast=identity.step([observation(.5)],s,1);
   attachHands(cast,s?[]:[Array(21).fill({x:.561,y:.33,z:0})],s,1);
   return {s,cast};
 })};
 assert.deepEqual(record.samples.map(f=>f.cast[0].held[0]),[false,true,true,false]);
 const tape=playback(record,0);
 assert.equal(tape.frames[2].group[0].hands[0].length,21);
 const timeline=exportTrial(record,tape,75,0).timeline;
 assert.deepEqual(timeline.map(f=>!!f.people[0].hands[0]),[true,false,false,false]);
 assert.equal(timeline[1].people[0].hand_held[0],true);
});
test('multi-crop contact coverage reports counts only and masks conflicting joints',()=>{
 const count=v=>v.samples.filter(f=>f.cast.length===2).length;
 const old=read('analysis/contact'),crops=read('analysis/contact-group'),multi=read('analysis/contact-consensus');
 assert.deepEqual([count(old),count(crops),count(multi)],[1,54,88]);
 assert.equal(multi.samples.length,99);
 let rejected=0;
 const {timeline}=exportTrial(multi,playback(multi,42),73,42);
 for(const [index,f] of multi.samples.entries()){
   assert.equal(new Set(f.cast.map(x=>x.key)).size,f.cast.length);
   for(const [j,p] of f.cast.entries()){
     p.body.forEach((k,b)=>{
       if(!k[3]){
         assert.equal(timeline[index].people[j].estimate[b],null);
         rejected++;
       }
     });
   }
 }
 assert.ok(rejected>0);
});
test('invalid servo samples, malformed masks and inconsistent camera data are rejected',()=>{
 assert.throws(()=>armPose([1,2,3,4,5,NaN]),TypeError);
 assert.throws(()=>analyse({rate:30,frames:[]}),TypeError);
 assert.throws(()=>analyse(take(2),{mask:[37,11]}),TypeError);
 assert.throws(()=>analyse(take(2),{mode:'other'}),TypeError);
 assert.equal(qualified([10,11,180,0,0,13,NaN]),false);
 assert.equal(qualified([130,95,14,120,90,7,2]),false);
});
for(const n of [1,2,3,4]){
 test('SO-101 take '+n+' separates grasp, lift, opening and observed rest',()=>{
  const source=take(n);
  const joint=analyse(source),fixed=analyse(source,{mode:'fixed'});
  const {open,grip,lift,carry,release,rest}=joint.events;
  assert.ok(open<grip&&grip<lift&&lift<carry&&carry<release&&release<rest);
  assert.equal(joint.landed,true);assert.equal(joint.continuous,true);
  assert.equal(fixed.continuous,false);
  assert.equal(joint.coverage.wristOnly,[4,21,3,5][n-1]);
  assert.ok(fixed.coverage.unknown>=joint.coverage.wristOnly);
  assert.ok(joint.rows.every(row=>row.point===null||row.point.every(Number.isFinite)));
  assert.equal(release-lift,[60,48,41,51][n-1]);
  const remove=[lift+3,lift+21];
  const unseen=analyse(source,{mask:remove});
  assert.ok(unseen.rows.slice(...remove).every(r=>r.status==='unknown'&&!r.point&&!r.fixed&&!r.wrist));
  assert.equal(unseen.landed,true);assert.equal(unseen.continuous,false);
 });
}
test('an empty grip, an immobile block and a missing destination never count as success',()=>{
 const d=take(2);
 const stationary=d.frames.find(f=>qualified(f.fixed)).fixed;
 const trial=fn=>analyse({...d,frames:d.frames.map(fn)});
 const noCube=trial(f=>({...f,fixed:null,wrist:null}));
 assert.equal(noCube.events.grip,undefined);
 const still=trial(f=>({...f,fixed:stationary}));
 assert.equal(still.events.lift,undefined);assert.equal(still.landed,false);
 const hidden=analyse(d,{mask:[analyse(d).events.release,d.frames.length]});
 assert.equal(hidden.events.rest,undefined);assert.equal(hidden.landed,false);
});

test('all published motion records have attribution and an explicit licence',()=>{
 const sources=read('credits');
 const files=new Set();
 for (const entry of sources.recordings) {
   assert.ok(entry.creator && entry.changes && entry.license);
   assert.equal(new URL(entry.url).protocol,'https:');
   if (entry.license.startsWith('CC ')) assert.match(entry.terms,/^https:\/\/creativecommons.org\/licenses\//);
   for (const file of entry.files) {
     const path = new URL('./public/motion/data/'+file,import.meta.url);
     assert.ok(readFileSync(path).length>200);
     assert.ok(!files.has(file));files.add(file);
   }
 }
 for(const scene of ['contact','contact-group','contact-consensus','jump','phase','sign','stride']){
   assert.ok(files.has('analysis/'+scene+'.json'));
 }
 for (let n=1;n<=4;n++){
   for(const extension of ['json','mp4']) assert.ok(files.has('transfers/take-'+n+'.'+extension));
 }
});

test('person proposals require a distinct centre and sufficient image scale',()=>{
 const region=(x,y,w,h)=>({boundingBox:{originX:x,originY:y,width:w,height:h},categories:[{score:.76}]});
 const detected=supportRegions([region(.13,.22,.28,.53),region(.12,.23,.27,.54),
  region(.7,.51,.51,.2),region(.9,.6,.04,.12)],16/9);
 assert.equal(detected.length,2);
 assert.equal(detected[0][4],0);assert.equal(detected[1][4],Math.PI/2);
});
test('single-frame extra IDs cannot turn one person into two in a file',()=>{
 const seq=[[1],[1,2],[1,3],[1,3],[],[4]].map(ids=>({cast:ids.map(key=>({key}))}));
 pruneFleeting(seq);
 assert.deepEqual(seq.map(f=>f.cast.map(p=>p.key)),[[1],[1],[1,3],[1,3],[],[4]]);
});
test('a hand located by a separate crop is distinguished from a short hold',()=>{
 const id=new Correspondence();
 const row=id.step([observation(.5)],0,1);
 attachHands(row,[Array(21).fill({x:.561,y:.33,z:0})],0,1,0);
 assert.deepEqual(row[0].rescanned,[true,false]);
 const next=id.step([observation(.5)],.06,1);
 attachHands(next,[],.06,1,0);
 assert.deepEqual(next[0].rescanned,[false,false]);
 assert.deepEqual(next[0].held,[true,false]);
 const record={pixel:[768,768],duration:.07,samples:[{s:0,cast:row},{s:.06,cast:next}]};
 const {timeline}=exportTrial(record,playback(record,0),64,0);
 assert.equal(timeline[0].people[0].hand_relocalized[0],true);
 assert.equal(timeline[1].people[0].hands[0],null);
});

import {findBlock,servoLog,matchStream} from './public/motion/scan-block.mjs';

test('local SO-101 recordings reuse only the synchronized joints',()=>{
 const sample=take(1),joints=sample.frames.map(f=>f.joints);
 const csv=['frame,j1,j2,j3,j4,j5,gripper',...joints.map((a,i)=>[i,...a].join(','))].join('\r\n');
 assert.deepEqual(servoLog(csv),joints);
 sample.events={grip:1,rest:2};
 sample.frames[0].fixed=[0,0];
 assert.deepEqual(servoLog(JSON.stringify(sample)),joints);
 for(const invalid of [csv.replace('0,','1,'),csv.replace('6.118',''),csv.replace('6.118','Infinity'),
   csv.replace('6.118','-101'),csv.replace('6.118','<img>'),csv.slice(0,50),'{}','{',null]) {
   assert.throws(()=>servoLog(invalid),/badLog/);
 }
 sample.frames[0].joints[5]=-1;
 assert.throws(()=>servoLog(JSON.stringify(sample)),/badLog/);
 sample.frames=sample.frames.slice(1);
 sample.rate=24;
 assert.throws(()=>servoLog(JSON.stringify(sample)),/badLog/);
 const video={videoWidth:1280,videoHeight:480,duration:sample.frames.length/30};
 assert.doesNotThrow(()=>matchStream(video,sample.frames.length));
 for(const values of [{videoWidth:640},{videoHeight:481},{duration:Infinity},{duration:14.61}]){
   assert.throws(()=>matchStream({...video,...values},sample.frames.length),/badSync/);
 }
});

test('object regions stay in their own camera, with ties and missing colours left unassigned',()=>{
 const trace=findBlock(),image=new Uint8ClampedArray(1280*480*4);
 const rect=(left,top,w,h,r=220,g=19,b=3)=>{
   for(let y=top;y<top+h;y++)for(let x=left;x<left+w;x++)image.set([r,g,b,255],(1280*y+x)*4);
 };
 rect(151,130,20,25,75,198,95);rect(60,371,22,20);rect(251,208,2,2);
 assert.equal(trace(image,false),null);assert.equal(trace(image,true),null);
 rect(120,91,21,20);rect(994,249,104,92);
 assert.deepEqual(trace(image,false),[130,100.5,420,120,91,21,20]);
 assert.deepEqual(trace(image,true),[405.5,294.5,9568,354,249,104,92]);
 rect(85,92,20,20);rect(850,100,104,81);
 assert.equal(trace(image,true),null);assert.equal(trace(image,false),null);
 image.fill(0);
 assert.equal(trace(image,true),null);assert.equal(trace(image,false),null);
 assert.throws(()=>trace(image.subarray(1),false),/badSync/);
});

test('servo motion cannot fill a gap in both views or prove that an object came to rest',()=>{
 for(const n of [1,2,3,4]){
   const takeData=take(n);
   const ref=analyse(takeData).events;
   const missing=analyse(takeData,{mask:[ref.lift+1,takeData.frames.length]});
   assert.ok(!missing.continuous&&!missing.landed);
   assert.ok(missing.rows.slice(ref.lift+1).every(r=>r.point===null));
   const noStart=analyse(takeData,{mask:[0,ref.carry]});
   assert.equal(noStart.events.grip,undefined);assert.equal(noStart.landed,false);
 }
});

test('the wrist lock follows sustained depth changes and a recent origin through a short obstruction',()=>{
 const source=take(2);
 const {grip,release}=analyse(source).events;
 const limited=source.frames.map((f,i)=>{
   const joints=[...f.joints];
   if(i<grip)joints[5]=Math.min(44,joints[5]);
   const wrist=f.wrist&&[...f.wrist];
   if(wrist&&i>=grip-5&&i<release){wrist[1]-=51;wrist[4]-=51}
   return {...f,joints,wrist,fixed:i>=grip-2&&i<=grip+3?null:f.fixed};
 });
 const replay=analyse({rate:30,frames:limited});
 assert.equal(replay.landed,true);
 assert.equal(replay.rows[replay.events.grip].source,'wrist');
 const absent=limited.map((f,i)=>i>=grip-12&&i<=release?{...f,fixed:null}:f);
 assert.equal(analyse({rate:30,frames:absent}).landed,false);
 const split=limited.map((f,i)=>i>=grip-6&&i<release&&f.wrist?
  {...f,wrist:f.wrist.map((v,j)=>j===1?v+(i%2)*43:v)}:f);
 assert.equal(analyse({rate:30,frames:split}).landed,false);
});

test('small reopening requires visual separation from the fingers and a matching destination',()=>{
 const sample=take(2);
 const {carry,release}=analyse(sample).events;
 const limited=sample.frames.map((f,i)=>i<carry?f:{...f,joints:[...f.joints.slice(0,5),Math.min(f.joints[5],31)]});
 const replay=analyse({rate:30,frames:limited});
 assert.equal(replay.landed,true);
 assert.ok(replay.events.release>=release);
 const hold=limited.map((f,i)=>i<release?f:{...f,wrist:sample.frames[carry].wrist});
 const absent=limited.map((f,i)=>i<release?f:{...f,wrist:null});
 const outside=limited.map((f,i)=>i<release?f:{...f,fixed:sample.frames[1].fixed});
 const transient=hold.map((f,i)=>i===release+1?limited[i]:f);
 for(const frames of [hold,absent,outside,transient])assert.equal(analyse({rate:30,frames}).landed,false);
});

test('a selected arm stays attached to one track even when the other elbow bends more',()=>{
 const record=read('analysis/contact-consensus');
 const tape=playback(record,42);
 const original=exportTrial(record,tape,90,42);
 const choices=armChoices(tape.frames);
 assert.deepEqual(choices,[{id:1,side:0},{id:1,side:1},{id:2,side:0},{id:2,side:1}]);
 const chosen=choices[1];
 const at=time=>tape.frames.find(f=>f.time===time).group;
 assert.equal(biggest(at(1.25),90,chosen).id,1);
 assert.equal(biggest(at(1.25),90,chosen).side,1);
 assert.equal(biggest(at(1.30),90).id,2);
 assert.equal(biggest(at(1.30),90,chosen),null);
 assert.equal(biggest(at(1.25),90,{id:3,side:1}),null);
 assert.deepEqual(armChoices([]),[]);
 for(const f of tape.frames)for(const choice of choices){
   const a=biggest(f.group,90,choice);
   if(a)assert.deepEqual([a.id,a.side],[choice.id,choice.side]);
 }
 assert.deepEqual(exportTrial(record,tape,90,42),original);
});
test('a cut across the frame restarts tracks but a uniform exposure change does not',()=>{
 const base=new Uint8Array(12*8*3).fill(96);
 const change=fn=>base.map((v,i)=>v+fn(Math.floor(i/3),i%3));
 assert.equal(sceneBoundary(base,null),false);
 assert.equal(sceneBoundary(change((_,k)=>[61,-44,39][k]),base),false);
 assert.equal(sceneBoundary(change(i=>i<15?85:0),base),false);
 assert.equal(sceneBoundary(change(i=>[-75,0,70][i%3]),base),true);
});
