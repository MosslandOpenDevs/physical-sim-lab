// The same script runs on Pages and inside the self-contained HTML download.
// A shared URL serializes only documented controls. It never contains a local path.
(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const root = document.documentElement;
  const {site,live,release,releaseName,labels,poses,rates} = JSON.parse($("#manifest").textContent);
  const art = $("#artwork") && JSON.parse($("#artwork").textContent);
  const base = art ? site : new URL("../../",location.href).href;
  const params = new URLSearchParams(location.search);
  const read = (key,min,max,step,fallback) => {
    const raw=params.get(key);
    const v=Number(raw);
    return /^-?\d+$/.test(raw) && v>=min && v<=max && (v-min)%step===0 ? v : fallback;
  };
  const selected = {
    height:read("height",36,80,4,40),roll:read("roll",-32,32,1,8),
    time:read("time",560,600,2,600),omit:read("omit",-1,47,1,-1),zoom:params.get("zoom")==="1",
  };
  const n = x => x.toLocaleString("en-US");
  const two = k => String(k).padStart(2,"0");
  let ui, sections, slots, localLinks, page=1, noticeTimer;
  const anchor = () => /^#p(?:[1-9]|1[0-3])$/.test(location.hash) ? +location.hash.slice(2) : 1;
  function prefs(url) {
    url.searchParams.set("lang",root.lang);
    url.searchParams.set("theme",root.dataset.theme);
    return url;
  }
  function currentLink(to=live) {
    const u=prefs(new URL(to));
    const q=u.searchParams;
    if (selected.height!==40) q.set("height",selected.height);
    if (selected.roll!==8) q.set("roll",selected.roll);
    if (selected.zoom) q.set("zoom","1");
    if (selected.time!==600) q.set("time",selected.time);
    if (selected.omit>=0) q.set("omit",selected.omit);
    u.hash="p"+page;
    return u;
  }
  function updateAddress() {
    if (art || !/^https?:$/.test(location.protocol)) return;
    const u=currentLink(new URL(location.pathname,location.href));
    if (location.href!==u.href) history.replaceState(null,"",u);
  }
  function save(key,value) {
    try { localStorage.setItem("moss."+key,value); } catch { /* private browsing */ }
    updateAddress();
  }
  function named(el,label) {
    el.setAttribute("aria-label",label);
    el.title=label;
  }
  function sync() {
    if (!sections?.length) return;
    let p=1;
    const top=$(".nav").getBoundingClientRect().height+Math.min(innerHeight*.2,140);
    for (const [i,s] of sections.entries()) {
      if (s.getBoundingClientRect().top<=top) p=i+1;
      else break;
    }
    if (scrollY+innerHeight>=root.scrollHeight-1) p=sections.length;
    page=p;
    $("#chapters").value="#p"+p;
    $("#pageN").textContent=two(p)+" / "+sections.length;
    $("#prev").disabled=p===1;
    $("#next").disabled=p===sections.length;
  }
  function jump(p,hash=true) {
    if (!sections[p-1]) return;
    page=p;
    if (hash && location.hash!=="#p"+p) location.hash="p"+p;
    sections[p-1].scrollIntoView({block:"start",behavior:"instant"});
    sync();
  }
  function style() {
    const dark=root.dataset.theme==="dark";
    document.body.dataset.mode=dark?"dark":"light";
    named($("#lab-theme"),dark?ui.light:ui.dark);
    $("#reportHome").href=prefs(new URL("reports/",base)).href;
    for (const a of localLinks) {
      // SVG anchors use SVGAnimatedString for href. Write the attribute on both.
      const u=new URL(a.getAttribute("href"),location.href);
      a.setAttribute("href",prefs(u).href);
    }
  }
  function swapLanguage() {
    const lang=root.lang;
    ui=labels[lang];
    document.title=ui.title+" | Mossland Physical Simulation Lab";
    $("#notice").hidden=true;
    $(".nav").setAttribute("aria-label",ui.reader);
    $("#backLabel").textContent=ui.index;
    $("#lab-language").value=lang;
    named($("#lab-language"),ui.language);
    named($("#prev"),ui.prev);named($("#next"),ui.next);
    named($("#chapters"),ui.page);named($("#share"),ui.share);
    $("#pdf").href=release+releaseName+"-"+lang+".pdf";
    named($("#pdf"),ui.pdf);
    $("#chapters").replaceChildren(...ui.contents.map((s,i)=>new Option(two(i+1)+"　"+s,"#p"+(i+1))));
    const copy=$("#copy-"+lang).content.cloneNode(true);
    if (art) for (const image of copy.querySelectorAll("[data-image]")) image.src=art[image.dataset.image];
    localLinks=[];
    for (const a of copy.querySelectorAll("a[href]")) {
      const href=a.getAttribute("href");
      if (!href.startsWith(site)) continue;
      const u=new URL(href.slice(site.length),base);
      a.setAttribute("href",u.href);
      if (u.pathname.endsWith("/")) localLinks.push(a);
    }
    $("#sheets").replaceChildren(copy);
    sections=[...document.querySelectorAll(".page")];
    style();
    initTiming();
    initPoses();
  }

  function initTiming() {
    const time=$("#instant"), omit=$("#skipLoad"), test=$("#testTime");
    for (const [ms] of rates) test.add(new Option(ms+" ms",ms));
    omit.add(new Option(ui.none,"-1"));
    for (let j=0;j<48;j++) omit.add(new Option(ui.load.replace("{n}",j),j));
    slots=rates.map(([ms,a,b])=>{
      const button=document.createElement("button"), label=document.createElement("span"), count=document.createElement("b");
      button.type="button";label.textContent=ms+" ";count.textContent=(b>a?"+":"")+(b-a);
      count.className=b>a?"b":"a";
      button.append(label,count);
      button.setAttribute("aria-description",ms+" ms · "+ui.leading.replace("{side}",a>b?"A":"B").replace("{n}",Math.abs(a-b)));
      button.onclick=()=>setTime(ms);
      $("#timeGrid").append(button);
      return button;
    });
    // Printed bars link directly to the live lab. In the reader they first
    // update both panels so a student can make comparisons while offline.
    for (const [i,a] of document.querySelectorAll(".clock a").entries()) {
      a.addEventListener("click",e=>{
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        setTime(rates[i][0]);
      });
    }
    time.oninput=()=>setTime(+time.value);
    test.onchange=omit.onchange=()=>setTime(+test.value,+omit.value);
    $("#restoreLoad").onclick=()=>setTime(selected.time,-1);
    setTime(selected.time,selected.omit,false);
  }
  function setTime(ms,d=selected.omit,update=true) {
    selected.time=ms;selected.omit=d;
    const i=(ms-560)/2;
    const [,a,b,both,cuts]=rates[i];
    const pair=d<0?both:cuts[d];
    $("#instant").value=$("#testTime").value=String(ms);
    $("#skipLoad").value=String(d);
    $("#instantLabel").textContent=ms+" ms";
    $("#instant").setAttribute("aria-valuetext",ms+" ms");
    slots.forEach((e,j)=>e.setAttribute("aria-pressed",String(i===j)));
    $("#timeCounts").textContent=ui.count.replace("{a}",n(a)).replace("{b}",n(b));
    const u=new URL($("#openTime").href);
    u.searchParams.set("value",ms);$("#openTime").href=u.href;
    function stat(el,pp) {
      el.className=pp>0?"b":pp<0?"a":"";
      el.textContent=pp===0?ui.tie:(pp>0?"B":"A")+" +"+Math.abs(pp).toFixed(4)+ui.pp;
    }
    stat($("#placements"),pair[0]);stat($("#terrains"),pair[1]);
    const flips=cuts.flatMap((v,j)=>v[1]*both[1]<0?[j]:[]);
    $("#flipped").textContent=flips.length?flips.join(", "):ui.none;
    $("#restoreLoad").disabled=d<0;
    const count=ui.pairs.replace("{n}",n(2588*(d<0?48:47)));
    $("#kept").textContent=count+" · "+(pair[0]*pair[1]<0?ui.opposite:ui.same);
    const w=new URL($("#weightLive").href);
    if (d<0) w.searchParams.delete("omitDraw"); else w.searchParams.set("omitDraw",d);
    w.searchParams.set("value",ms);
    $("#weightLive").href=w.href;
    document.querySelectorAll(".clock svg a").forEach((a,j)=>{
      a.classList.toggle("here",j===i);
      a.setAttribute("aria-current",String(j===i));
    });
    if (update) updateAddress();
  }

  function initPoses() {
    const heights=$("#ph"),angles=$("#pd"),map=$("#poses");
    for (let i=0;i<12;i++) heights.add(new Option((36+4*i)+" cm",36+4*i));
    for (let i=-32;i<=32;i++) angles.add(new Option(i+"°",i));
    $("#poseZoom").onclick=()=>{
      selected.zoom=!selected.zoom;
      pose();
    };
    heights.onchange=angles.onchange=()=>pose(+heights.value,+angles.value);
    map.dataset.ready="yes";
    map.addEventListener("click",e=>{
      const pt=map.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
      const coord=pt.matrixTransform(map.getScreenCTM().inverse());
      const i=Math.floor((coord.y-16)/12),j=Math.floor((coord.x-68)/14.3);
      pose(80-i*4,j-32);
    });
    pose(selected.height,selected.roll,false);
  }
  function pose(h=selected.height,r=selected.roll,update=true) {
    if (!Number.isInteger((80-h)/4)||h<36||h>80||r< -32||r>32||!Number.isInteger(r)) return;
    const i=(80-h)/4,j=r+32;
    selected.height=h;selected.roll=r;
    $("#ph").value=String(h);$("#pd").value=String(r);
    const [a,b]=poses[65*i+j];
    const show=v=>v===null?ui.fail:n(v)+" ms";
    $("#ans").textContent="A "+show(a)+"　B "+show(b);
    const ref=new URL($("#runPose").href);
    ref.searchParams.set("height",h);ref.searchParams.set("roll",r);ref.searchParams.set("frame",900);
    $("#runPose").href=ref.href;
    $("#poseZoom").textContent=selected.zoom?ui.overview:ui.zoom;
    $("#poseZoom").setAttribute("aria-pressed",String(selected.zoom));
    const cursor=$("#pc");
    const x=Math.max(62,Math.min(1002-243,74.5+j*14.3-121.5));
    const y=Math.max(8,Math.min(168-100,21.5+i*12-50));
    $("#poses").setAttribute("viewBox",selected.zoom?[x,y,243,100].join(" "):"0 0 1020 189");
    cursor.setAttribute("x",66+j*14.3);cursor.setAttribute("y",14+i*12);cursor.style.visibility="visible";
    if (update) updateAddress();
  }

  $("#lab-language").onchange=e=>{
    const p=page;
    root.lang=e.target.value;
    swapLanguage();
    jump(p,false);
    save("lang",root.lang);
  };
  $("#lab-theme").onclick=()=>{
    root.dataset.theme=root.dataset.theme==="dark"?"light":"dark";
    style();save("theme",root.dataset.theme);
  };
  $("#share").onclick=async()=>{
    const link=currentLink().href;
    const notice=$("#notice");
    clearTimeout(noticeTimer);
    try {
      await navigator.clipboard.writeText(link);
      notice.textContent=ui.copied;notice.hidden=false;
      noticeTimer=setTimeout(()=>notice.hidden=true,2500);
    } catch {
      const input=document.createElement("input");
      input.readOnly=true;input.value=link;named(input,ui.manual);
      const close=document.createElement("button");
      close.type="button";close.textContent="×";named(close,ui.close);
      close.onclick=()=>{notice.hidden=true;$("#share").focus()};
      notice.replaceChildren(ui.manual,input,close);notice.hidden=false;input.select();
    }
  };
  $("#chapters").onchange=e=>jump(+e.target.value.slice(2));
  $("#prev").onclick=()=>jump(page-1);$("#next").onclick=()=>jump(page+1);
  addEventListener("keydown",e=>{
    if (e.key==="Escape") $("#notice").hidden=true;
    if (e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.target.closest("input,select,button,a")) return;
    if (e.key==="ArrowRight"||e.key==="ArrowLeft") {
      e.preventDefault();jump(page+(e.key==="ArrowRight"?1:-1));
    }
  });
  addEventListener("scroll",sync,{passive:true});
  addEventListener("resize",sync);
  addEventListener("hashchange",()=>jump(anchor(),false));
  let before;
  addEventListener("beforeprint",()=>{
    if (before) return;
    before={zoom:selected.zoom,mode:document.body.dataset.mode};
    document.body.dataset.mode="light";
    selected.zoom=false;pose(selected.height,selected.roll,false);
  });
  addEventListener("afterprint",()=>{
    if (!before) return;
    document.body.dataset.mode=before.mode;
    selected.zoom=before.zoom;pose(selected.height,selected.roll,false);
    before=null;
  });
  swapLanguage();
  if (location.hash) jump(anchor(),false);
  sync();
})();
