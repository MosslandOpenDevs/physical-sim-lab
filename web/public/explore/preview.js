import {clock,closest,destination,first,readFeature,restore,stories,validate} from "./stories.js";

const $=id=>document.getElementById(id);
const t=value=>window.MossI18n?.t(value)??value;
const hint="Drag the trace to change the 3D start time.";
const accent={
  ko:{wrist:"한 번",sun:"햇빛"},
  ja:{wrist:"1回",sun:"日差し"},
};
function heading(story,node=$("question"),paragraph=$("explain")){
  const title=t(story.title);
  const focus=accent[document.documentElement.lang]?.[story.id]||story.accent;
  paragraph.translate=false;
  paragraph.textContent=t(story.text).replace(/(\d) (mm|ms|cm|m²|s)/g,"$1\u00a0$2");
  node.translate=false;
  const cut=title.indexOf(focus);
  if(cut<0){node.textContent=title;return;}
  const em=document.createElement("em");
  em.textContent=focus;
  node.replaceChildren(title.slice(0,cut),em,title.slice(cut+focus.length));
}
// The five texts differ by a line or two. Reserve the tallest one, so that the
// picture and the buttons below stay under the finger.
function reserve(){
  const title=$("question"),text=$("explain"),article=title.parentElement;
  const probe=document.createElement("div");
  probe.className="probe";probe.setAttribute("aria-hidden","true");
  probe.append(document.createElement("h1"),document.createElement("p"));
  article.append(probe);
  let tallest=0;
  for(const story of stories.values()){
    heading(story,...probe.children);
    tallest=Math.max(tallest,probe.offsetHeight);
  }
  probe.remove();
  article.style.setProperty("--texts",tallest+"px");
}
function drawTraces(frames){
  const values=frames.flatMap(row=>[parseFloat(row[1]),parseFloat(row[2])]);
  const lo=Math.min(...values),hi=Math.max(...values);
  const start=frames[0][0],span=frames.at(-1)[0]-start;
  for(const [i,id] of ["pathA","pathB"].entries()){
    const d=frames.map(([at,...labels],j)=>{
      const x=600*(at-start)/span;
      const y=47-40*(parseFloat(labels[i])-lo)/(hi-lo||1);
      return (j?"L":"M")+x.toFixed(2)+" "+y.toFixed(2);
    });
    $(id).setAttribute("d",d.join(""));
  }
}
function remember(story,data,current){
  const link=new URL(location.href);
  if(story.id===first)link.searchParams.delete("feature");
  else link.searchParams.set("feature",story.id);
  if(!data||current===data.index)link.searchParams.delete("sample");
  else link.searchParams.set("sample",data.frames[current][0]);
  if(link.href!==location.href)history.replaceState(history.state,"",link);
}
function launchLinks(story,time){
  const base=location.href;
  $("open").href=destination(base,story,time);
  $("data").href=story.id==="sun"?$("open").href+"#loads":"../"+story.data;
}
function loadingPoster(story){
  $("poster").src="reels/"+story.id+".webp";
  $("poster").alt=story.alt;
  $("leftLabel").textContent=story.a;$("rightLabel").textContent=story.b;
  $("measurement").textContent=story.metric;$("timeLabel").textContent=story.time;
  $("subject").textContent=story.subject;
  $("reference").textContent="0"+([...stories.keys()].indexOf(story.id)+1)+" / 0"+stories.size;
  $("category").textContent=story.category;
  heading(story);
  $("data").textContent=story.id==="sun"?"Cooling loads ↗":"Research data ↗";
  $("mark").textContent=story.event;
  $("hint").textContent=hint;
  for(const id of ["readTime","leftValue","rightValue"])$(id).textContent="—";
  $("signal").style.visibility="hidden";
  launchLinks(story);
  for(const button of $("features").children){
    button.setAttribute("aria-pressed",String(button.dataset.key===story.id));
  }
}
function addTabs(choose){
  for(const item of stories.values()){
    const button=document.createElement("button");
    button.dataset.key=item.id;
    button.setAttribute("aria-controls","film");
    const frame=document.createElement("i");
    frame.style.backgroundImage="url('thumbs/tab-"+item.id+".webp')";
    const model=document.createElement("small");
    model.textContent=item.subject;
    const title=document.createElement("span");
    title.textContent=item.name;
    button.append(frame,model,title);
    button.onclick=()=>choose(item);
    $("features").append(button);
  }
}
export function preview(){
  const film=$("film"),poster=$("poster"),canvas=film.querySelector("canvas");
  const ctx=canvas.getContext("2d",{alpha:false}),seek=$("seek"),run=$("run"),mark=$("mark");
  let session,animation=0,playing=false;
  const widest=$("gapJump");
  function separation(s,i){
    const [,a,b]=s.data.frames[i];
    const figure=value=>parseFloat(value);
    const unit=a.slice(a.indexOf(" ")+1);
    const precision=a.split(" ")[0].split(".")[1]?.length||0;
    const gap=Math.abs(figure(a)-figure(b)).toFixed(precision);
    const [label,action]=({
      ko:["현재 차이","최대 차이 시점"],
      ja:["現在の差","差が最大の時点"],
      en:["Gap now","Largest gap"],
    })[document.documentElement.lang]||["Gap now","Largest gap"];
    $("gapValue").textContent=label+"  "+gap+" "+unit;
    widest.textContent=action+" · "+clock(s.story,s.data.frames[s.peak][0]);
    widest.setAttribute("aria-pressed",String(i===s.peak));
  }
  function pressed(value){
    playing=value;
    const label=value?"Pause preview":"Play preview";
    run.dataset.playing=String(value);
    run.setAttribute("aria-label",t(label));run.title=t(label);
  }
  function save(){
    const {story,data,current}=session;
    remember(story,data,current);
  }
  function pause(){
    cancelAnimationFrame(animation);
    pressed(false);
  }
  function show(s,i){
    if(session!==s)return;
    const {story,data,sheet}=s;
    const [time,a,b]=data.frames[i];
    if(i!==data.index&&!sheet)return;
    if(i!==data.index){
      ctx.drawImage(sheet,i%4*896,Math.floor(i/4)*294,896,294,0,0,896,294);
    }
    canvas.hidden=i===data.index;
    poster.classList.toggle("covered",!canvas.hidden);
    seek.value=time;
    const text=clock(story,time);
    $("readTime").textContent=text;
    $("leftValue").textContent=a;$("rightValue").textContent=b;
    seek.setAttribute("aria-valuetext",t(story.time)+" "+text+" · A "+a+" · B "+b);
    const fraction=(time-seek.min)/(seek.max-seek.min);
    $("cursor").style.left=fraction*100+"%";
    launchLinks(story,time);
    film.dataset.sample=time;
    separation(s,i);
    s.current=i;
  }
  async function decode(s){
    const image=new Image();
    image.src="reels/"+s.story.id+"-sheet.webp";
    await image.decode();
    if(image.naturalWidth!==3584||image.naturalHeight!==294*Math.ceil(s.data.frames.length/4))
      throw new Error("Unexpected replay dimensions");
    s.sheet=image;
  }
  async function load(s){
    if(!s.data||s.sheet||s.error)return;
    if(!s.wait){
      film.setAttribute("aria-busy","true");
      s.wait=decode(s).catch(()=>{s.error=true;});
    }
    await s.wait;
    if(session!==s)return;
    film.setAttribute("aria-busy","false");
    if(s.error){
      pause();
      run.disabled=seek.disabled=mark.disabled=true;
      widest.disabled=true;
      show(s,s.data.index);
      $("hint").textContent="Preview unavailable. Open the 3D experiment to replay it.";
      save();
    }
  }
  async function jump(i,write=true){
    pause();
    const s=session;
    s.request=i;
    if(!s.sheet&&i!==s.data.index)await load(s);
    if(s!==session||s.error||s.request!==i)return;
    show(s,i);
    if(write)save();
  }
  async function play(){
    if(playing){pause();save();return;}
    const s=session;
    pressed(true);s.request=null;
    if(!s.sheet)await load(s);
    if(s!==session||s.error||!playing)return;
    const {frames}=s.data;
    const lo=frames[0][0],hi=frames.at(-1)[0];
    const start=s.current>=frames.length-1?lo:frames[s.current][0];
    const epoch=performance.now();
    function tick(now){
      if(session!==s||!playing)return;
      const time=Math.min(hi,start+(hi-lo)*(now-epoch)/5600);
      const i=closest(frames,time);
      if(i!==s.current)show(s,i);
      if(time>=hi){pause();save();}
      else animation=requestAnimationFrame(tick);
    }
    tick(epoch);
  }
  async function choose(story,initial=false){
    pause();
    const s={story};session=s;
    $("separation").setAttribute("aria-hidden","true");
    widest.disabled=true;
    run.disabled=mark.disabled=seek.disabled=true;
    poster.classList.remove("covered");canvas.hidden=true;
    film.dataset.state="loading";delete film.dataset.sample;
    film.setAttribute("aria-busy","true");
    loadingPoster(story);
    if(!initial)save();
    try{
      const response=await fetch("reels/"+story.id+".json");
      if(!response.ok)throw new Error("Preview missing");
      s.data=validate(story,await response.json());
      if(session!==s)return;
      const {frames,index}=s.data;
      seek.min=frames[0][0];seek.max=frames.at(-1)[0];
      const delta=([,a,b])=>Math.abs(parseFloat(a)-parseFloat(b));
      s.peak=frames.reduce((at,row,i)=>delta(row)>delta(frames[at])+1e-9?i:at,0);
      $("separation").removeAttribute("aria-hidden");
      widest.disabled=false;
      drawTraces(frames);
      $("signal").style.visibility="";
      film.setAttribute("aria-busy","false");
      run.disabled=seek.disabled=mark.disabled=false;
      show(s,index);
      const value=initial?new URLSearchParams(location.search).get("sample"):null;
      const target=restore(s.data,value);
      if(target!==index)await jump(target);
      if(session!==s)return;
      film.dataset.state="ready";save();
    }catch{
      if(session!==s)return;
      run.disabled=mark.disabled=seek.disabled=true;
      film.setAttribute("aria-busy","false");
      film.dataset.state="unavailable";
      $("hint").textContent="Preview unavailable. Open the 3D experiment to replay it.";
    }
  }
  seek.oninput=()=>jump(closest(session.data.frames,+seek.value),false);
  seek.onchange=()=>{
    if(!session.sheet&&Number.isInteger(session.request))jump(session.request);
    else save();
  };
  seek.onkeydown=e=>{
    const {current,data}=session,end=data.frames.length-1;
    const index={ArrowLeft:current-1,ArrowDown:current-1,ArrowRight:current+1,ArrowUp:current+1,
      Home:0,End:end,PageDown:current-5,PageUp:current+5}[e.key];
    if(index===undefined)return;
    e.preventDefault();jump(Math.max(0,Math.min(end,index)));
  };
  run.onclick=play;
  mark.onclick=()=>jump(session.data.frames.findIndex(row=>row[0]===session.story.mark));
  widest.onclick=()=>jump(session.peak);
  for(const element of [run,seek,mark,widest]){
    element.onpointerenter=element.onfocus=()=>load(session);
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing){pause();save();}});
  window.addEventListener("moss:display",()=>{
    heading(session.story);reserve();pressed(playing);
    if(session.data&&Number.isInteger(session.current))show(session,session.current);
  });
  addTabs(choose);
  reserve();
  let width=innerWidth;
  addEventListener("resize",()=>{if(innerWidth!==width){width=innerWidth;reserve();}});
  choose(readFeature(new URLSearchParams(location.search)),true);
}
