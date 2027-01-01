(() => {
  "use strict";
  const byId = (id) => document.getElementById(id);
  const root = document.documentElement;
  const lang = root.lang;
  const tr = (ko, en, ja) => ({ko, en, ja})[lang];
  const set = (id, value) => { byId(id).textContent = value; };
  const buttons = (id) => Array.from(byId(id).querySelectorAll("button[data-v]"));
  const select = (id, value) => {
    for (const el of buttons(id)) el.setAttribute("aria-pressed", String(el.dataset.v === String(value)));
  };
  function bindOptions(id, onSelect) {
    for (const b of buttons(id)) b.addEventListener("click", () => {
      select(id, b.dataset.v);
      onSelect(b.dataset.v);
    });
  }
  function stepper(id, render) {
    const control = byId(id);
    const prev = document.querySelector('[data-down="' + id + '"]');
    const next = document.querySelector('[data-up="' + id + '"]');
    function update() {
      prev.disabled = control.value === control.min;
      next.disabled = control.value === control.max;
      render(Number(control.value));
    }
    control.addEventListener("input", update);
    prev.onclick = () => { control.stepDown(); update(); };
    next.onclick = () => { control.stepUp(); update(); };
    update();
    return (value) => { control.value = String(value); update(); };
  }
  const mast = document.querySelector(".mast");
  const syncHeight = () => {
    const sticky = getComputedStyle(mast).position === "sticky";
    root.style.setProperty("--mast", (sticky ? mast.offsetHeight : 0) + "px");
  };
  new ResizeObserver(syncHeight).observe(mast);
  syncHeight();
  // Language switches retain the active section.
  const editions = {"ko": "why-ko.html", "en": "why.html", "ja": "why-ja.html"};
  const menu = byId("lab-language");
  for (const option of menu?.options || []) option.disabled = !Object.hasOwn(editions, option.value);
  window.addEventListener("moss:display", () => {
    if (root.lang === lang || !Object.hasOwn(editions,root.lang)) return;
    const dest = new URL(editions[root.lang],location.href);
    dest.searchParams.set("lang",root.lang);
    dest.searchParams.set("theme",root.dataset.theme);
    dest.hash = prior;
    location.assign(dest);
  });
  const contents = document.querySelector("aside details");
  contents.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => { contents.open = false; });
  });
  const toc = Array.from(document.querySelectorAll("aside nav ol a"));
  const sections = toc.map((a) => byId(a.hash.slice(1)));
  let prior = "";
  let pending = false;
  function measure() {
    pending = false;
    let id = "";
    const top = Math.min(185, innerHeight * .28);
    for (const section of sections) if (section.getBoundingClientRect().top <= top) id = section.id;
    if (id !== prior) {
      for (const a of toc) {
        if (a.hash === "#" + id) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      }
      prior = id;
    }
    const distance = Math.max(1, root.scrollHeight - innerHeight);
    byId("progress").style.transform = "scaleX(" + Math.max(0, Math.min(1, scrollY / distance)) + ")";
  }
  function queue() {
    if (!pending) { pending = true; requestAnimationFrame(measure); }
  }
  window.addEventListener("scroll", queue, {passive: true});
  window.addEventListener("resize", queue);
  window.addEventListener("load", queue);
  const {shots,grid} = window.storyData;
  const film = byId("film");
  const context = film.getContext("2d");
  const frames = new Image();
  const timing = byId("time");
  const play = byId("play");
  const lastFrame = shots.length-1;
  const number = (v) => v.toFixed(2).replace("-", "−");
  const level = (n) => number(n)+" mm";
  let playId = 0;
  let origin = 0;
  function runLink(plate,params) {
    const anchor=byId(plate).querySelector(".go");
    const url=new URL(anchor.href);
    url.search=new URLSearchParams({lang,...params}).toString();
    anchor.href=url.href;
  }
  function render(f) {
    f = Math.max(0,Math.min(lastFrame,Number(f)));
    const [sample,d1,d2] = shots[f];
    const seconds = (sample * .002).toFixed(3)+" s";
    const w=film.width,h=film.height;
    if (frames.complete && frames.naturalWidth) {
      context.drawImage(frames,f%4*w,Math.floor(f/4)*h,w,h,0,0,w,h);
    }
    timing.value=f;
    timing.setAttribute("aria-valuetext",seconds);
    set("depthA",level(d1));
    set("depthB",level(d2));
    set("clock",seconds);
    select("jumps",f);
    runLink("replay",{a:3.2,b:3.3,frame:sample});
  }
  function stop() {
    cancelAnimationFrame(playId);
    playId=0;
    set("play",Number(timing.value)===lastFrame ? tr("다시 보기","Replay","もう一度") : tr("재생","Play","再生"));
  }
  function animate(now) {
    // The replay uses recorded 2 ms samples at half speed.
    const sample=(now-origin)/4;
    let f=Number(timing.value);
    while(f<lastFrame && shots[f+1][0]<=sample) f++;
    if(Number(timing.value)!==f) render(f);
    if(f===lastFrame) stop();
    else playId=requestAnimationFrame(animate);
  }
  play.disabled=true;
  play.onclick=()=>{
    if(playId) { stop(); return; }
    if(Number(timing.value)===lastFrame) render(0);
    origin=performance.now()-shots[Number(timing.value)][0]*4;
    set("play",tr("정지","Pause","停止"));
    playId=requestAnimationFrame(animate);
  };
  function position(i) { render(i); stop(); }
  timing.oninput=()=>position(timing.value);
  bindOptions("jumps",position);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  frames.onload=()=>{ position(timing.value); play.disabled=false; };
  frames.onerror=()=>{
    film.hidden=true;
    set("play",tr("불러오기 실패","Unavailable","読込失敗"));
  };
  frames.src="explore/reels/insert-sheet.webp";
  render(lastFrame);

  const ns="http://www.w3.org/2000/svg";
  const exceptions=[];
  const rows=byId("loadMap");
  const newSvg=(tag,attrs)=>{
    const el=document.createElementNS(ns,tag);
    Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));
    return el;
  };
  const unit=(value)=>number(value)+" N";
  for(const [ms,row] of Object.entries(grid)) {
    const line=document.createElement("div");
    line.className="gridRow";
    const label=document.createElement("span");
    label.textContent=ms+" ms";
    const svg=newSvg("svg",{viewBox:"0 0 101 12",preserveAspectRatio:"none","aria-hidden":"true"});
    const options=[];
    row.forEach((pair,x)=>{
      const diff=Boolean(pair[8]);
      svg.append(newSvg("rect",{x:x+.03,y:0,width:.94,height:12,class:diff?"flag":""}));
      if(diff) {
        options.push(exceptions.length);
        exceptions.push({ms,x,pair,svg});
      }
    });
    const count=document.createElement("span");
    count.textContent=options.length;
    line.append(label,svg,count);
    rows.append(line);
    // The chart and range control use the same 23 cases.
    svg.addEventListener("click",(e)=>{
      const rect=svg.getBoundingClientRect();
      const col=(e.clientX-rect.left)*row.length/rect.width-.5;
      const distance=(i)=>Math.abs(col-exceptions[i].x);
      const nearest=options.reduce((i,j)=>distance(i)<distance(j)?i:j);
      choose(nearest+1);
    });
  }
  const marker=newSvg("path",{d:"M-1 0H2L.5 3.2Z M-1 12H2L.5 8.8Z M.4 0H.6V12H.4Z",class:"pick"});
  const scale=Math.max(...exceptions.map(({pair})=>pair[6]));
  function showCase(n) {
    const {ms,x,pair,svg}=exceptions[n-1];
    const offset=((x-50)/10).toFixed(1);
    const title=(Number(offset)>0?"+":"")+offset.replace("-","−")+" mm · "+ms+" ms";
    marker.setAttribute("transform","translate("+x+" 0)");
    svg.append(marker);
    set("exceptionValue",n+" / "+exceptions.length);
    byId("exception").setAttribute("aria-valuetext",n+" / "+exceptions.length+" · "+title);
    set("offset",title);
    set("normal",unit(pair[2]));
    set("search",unit(pair[6]));
    set("delta","+"+unit(pair[6]-pair[2]));
    byId("directBar").style.transform="scaleX("+pair[2]/scale+")";
    byId("searchBar").style.transform="scaleX("+pair[6]/scale+")";
    runLink("load",{a:offset,b:offset,bc:"Search",at:ms,bt:ms,sync:"peak"});
  }
  const choose=stepper("exception",showCase);
  measure();
})();
