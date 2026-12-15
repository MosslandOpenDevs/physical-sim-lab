// A single reader for the published site, saved HTML and paper edition.
// State contains numbers or short enumerations only. Never serialize local URLs.
export function reader(analysis,drawings,chapters){
  "use strict";
  const bundle=JSON.parse(document.getElementById("issue").textContent);
  const {d,edition,labels,art,qr,offline}=bundle;
  const lab=analysis(d),root=document.documentElement;
  const $=id=>document.getElementById(id),main=$("reader");
  const base=offline?edition.site:new URL("../../",location.href).href;
  const path="reports/"+edition.edition+"/",publicUrl=edition.site+path;
  const pub=edition.repository+"/releases/download/"+edition.tag+"/";
  const languages=["en","ko","ja"];
  const num=v=>v.toLocaleString("en-US");
  const plus=v=>v===0?"0":v>0?"+"+v:"−"+String(-v);
  const pad=n=>String(n).padStart(2,"0");
  const escape=v=>String(v).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const anchor=()=>/^#p([1-9]|1[0-3])$/.test(location.hash)?Number(location.hash.slice(2)):1;
  const pages=[...Array(edition.pages)].map((_,i)=>i+1);
  const updateFor={moment:[2],pose:[3],deadline:[3],sign:[4],slip:[5],demo:[7],test:[7],cell:[7],
    freeze:[7],flip:[8],every:[9,10],phase:[9],trim:[9,10],metric:[10],rank:[10],key:[11],pair:[11]};
  const query=new URLSearchParams(location.search);
  const s=lab.valid(Object.fromEntries(Object.keys(lab.defaults).filter(k=>query.getAll(k).length===1).map(k=>[k,query.get(k)])));
  s.pair=lab.fixture(s).item[0];
  let t,page=anchor(),render,timeout,pending=false;

  function href(name,settings={},target=null,style=true){
    const bundled=offline&&query.get("kit")==="1"&&name===path+"checks/";
    const u=bundled?new URL("index.html",location.href):new URL(name,base);
    if(style){u.searchParams.set("lang",root.lang);u.searchParams.set("theme",root.dataset.theme);}
    for(const [key,v] of Object.entries(settings))u.searchParams.set(key,v);
    if(target)u.hash=target;
    return u.href;
  }
  function address(publicLink=false,n=page){
    const u=new URL(publicLink?publicUrl:location.href);
    u.search=new URLSearchParams({lang:root.lang,theme:root.dataset.theme});
    for(const k of Object.keys(lab.defaults))if(s[k]!==lab.defaults[k])u.searchParams.set(k,s[k]);
    u.hash="p"+n;
    return u.href;
  }
  function save(){
    $("fallback").hidden=true;$("copyNote").textContent="";
    if(offline&&location.protocol==="file:")return;
    try{history.replaceState(null,"",address());}catch{/* A downloaded document may restrict navigation. */}
  }
  function label(id,copy){
    const el=$(id);el.setAttribute("aria-label",copy);el.title=copy;
  }
  function prefer(key,value){
    try{localStorage.setItem("moss."+key,value);}catch{/* The reader works without persistent storage. */}
  }
  function cursor(n){
    page=n;
    $("steps").value=String(n);$("number").textContent=pad(n)+" / "+edition.pages;
    $("previous").disabled=n===1;$("following").disabled=n===edition.pages;
    $("progress").style.width=n*100/edition.pages+"%";
    for(const a of $("index").children){
      if(a.hash==="#p"+n)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current");
    }
  }
  function sync(){
    pending=false;
    let n=1;
    const edge=$("bar").getBoundingClientRect().height+Math.min(168,innerHeight*.23);
    for(const i of pages){
      if($("p"+i).getBoundingClientRect().top<=edge)n=i;
      else break;
    }
    if(scrollY+innerHeight>=root.scrollHeight-1)n=edition.pages;
    if(n!==page)cursor(n);
  }
  function go(n,hash=true,focus=false){
    if(!pages.includes(n))return;
    cursor(n);
    if(hash&&location.hash!=="#p"+n)location.hash="p"+n;
    const el=$("p"+n);
    if(focus)el.focus({preventScroll:true});
    el.scrollIntoView({behavior:"instant",block:"start"});
  }
  function toolbar(){
    const dark=root.dataset.theme==="dark";
    $("lab-language").value=root.lang;label("lab-language",t.lang);
    $("skip").textContent=t.skip;$("reportHome").href=href("reports/");
    $("back").textContent=t.all;label("reportHome",t.all);
    $("pdf").href=pub+edition.releaseName+"-"+root.lang+".pdf";label("pdf",t.pdf);
    $("shareText").textContent=t.share;label("share",t.share);
    $("lab-theme").dataset.mode=dark?"sun":"moon";label("lab-theme",dark?t.light:t.dark);
    label("reset",t.resetAll);label("previous",t.prev);label("following",t.next);label("steps",t.jump);
    label("fallback",t.pick);
    $("edition-note").textContent=offline?t.digital:t.scope;
    $("navTitle").textContent=t.nav;$("lab").href=href("explore/");$("lab").textContent=t.lab;
    $("files").href=edition.repository+"/releases/tag/"+edition.tag;$("files").textContent=t.release;
    $("index").innerHTML=pages.map(n=>'<a href="#p'+n+'"><b>'+pad(n)+'</b><span>'+t["a"+n]+'</span></a>').join("");
    $("steps").replaceChildren(...pages.map(n=>new Option(pad(n)+"　"+t["a"+n],String(n))));
    $("nav").setAttribute("aria-label",t.nav);
    $("tape").setAttribute("aria-label",t.navLabel);
    document.title=t.title+" · 02 · Mossland Physical Simulation Lab";
  }
  function assemble(){
    t=Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,v[languages.indexOf(root.lang)]]));
    const ctx={lab,s,d,t,edition,art,qr,lang:root.lang,escape,href,num,plus};
    render=chapters(ctx,drawings(ctx));
    toolbar();
    main.innerHTML=pages.map(n=>'<section class="page" tabindex="-1" id="p'+n+'">'+render(n)+'</section>').join("");
    cursor(page);
  }
  // Preserve the node under a pointer or a keyboard focus ring during a
  // slider drag. Large static SVGs only change on a different selection.
  function patch(node,next){
    if(node instanceof HTMLSelectElement)node.value=next.value;
    if(node.isEqualNode(next))return;
    if(node.nodeName!==next.nodeName||node.nodeName==="svg"){node.replaceWith(next);return;}
    if(node.nodeType!==1){node.textContent=next.textContent;return;}
    for(const key of node.getAttributeNames())if(!next.hasAttribute(key))node.removeAttribute(key);
    for(const key of next.getAttributeNames()){
      const value=next.getAttribute(key);
      if(node.getAttribute(key)!==value)node.setAttribute(key,value);
    }
    if(node instanceof HTMLInputElement&&node.value!==next.value)node.value=next.value;

    while(node.childNodes.length>next.childNodes.length)node.lastChild.remove();
    Array.from(next.childNodes).forEach((part,i)=>{
      if(i<node.childNodes.length)patch(node.childNodes[i],part);else node.append(part);
    });
  }
  function paint(n){
    const current=$("p"+n),copy=current.cloneNode(false);
    copy.innerHTML=render(n);
    patch(current,copy);
  }
  function set(key,v,n){
    if(key==="example"){
      const {cell,demo}=lab.ranked(s);
      Object.assign(s,{cell,demo,test:"primary",freeze:0});
      paint(7);save();go(7,true,true);return;
    }
    if(key==="poseHeight")return set("pose",(+v-36)/4*65+(s.pose-1)%65+1,n);
    if(key==="poseRoll")return set("pose",65*Math.floor((s.pose-1)/65)+(+v+33),n);
    const fields=["family","seed","c","x"];
    if(fields.includes(key)){
      const t={...lab.trial(s.cell),[key]:v};
      const i=Array.from({length:162},(_,k)=>k+1).find(k=>{
        const row=lab.trial(k);
        return fields.every(f=>String(t[f])===String(row[f]));
      });
      if(i)set("cell",i,n);
      return;
    }
    if(key==="index"){
      const item=lab.fixture(s).rows[Number(v)-1];
      if(!item)return;
      key="pair";v=item[0];
    }
    if(!Object.hasOwn(updateFor,key))return;
    Object.assign(s,lab.valid({...s,[key]:v}));
    if(key==="key"||key==="pair")s.pair=lab.fixture(s).item[0];
    const before=$("p"+n).getBoundingClientRect().top;
    for(const j of updateFor[key])paint(j);
    const delta=$("p"+n).getBoundingClientRect().top-before;
    if(Math.abs(delta)>1)scrollBy(0,delta);
    cursor(n);save();
  }

  const chapter=node=>Number(node.closest(".page").id.slice(1));
  document.addEventListener("click",e=>{
    const a=e.target.closest('a[href^="#p"]');
    if(a&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
      e.preventDefault();go(Number(a.hash.slice(2)),true,true);return;
    }
    const btn=e.target.closest("button[data-set]");
    if(btn){set(btn.dataset.set,btn.dataset.v,chapter(btn));return;}
    const plot=e.target.closest(".rank-plot");
    if(plot){
      const pt=plot.createSVGPoint();
      pt.x=e.clientX;pt.y=e.clientY;
      const {x,y}=pt.matrixTransform(plot.getScreenCTM().inverse());
      if(y<15||y>171||x<42||x>605)return;
      set("rank",Math.max(1,Math.min(648,Math.round((x-49)/.84))),10);
      return;
    }
    const grid=e.target.closest("[data-grid]");
    if(!grid)return;
    const svg=grid.querySelector("svg"),pt=svg.createSVGPoint();
    pt.x=e.clientX;pt.y=e.clientY;
    const pos=pt.matrixTransform(svg.getScreenCTM().inverse());
    const [left,top,w,h,cols,rows]=grid.dataset.xy.split(",").map(Number);
    const x=Math.floor((pos.x-left)/w*cols),y=Math.floor((pos.y-top)/h*rows);
    if(x>=0&&y>=0&&x<cols&&y<rows)set(grid.dataset.grid,y*cols+x+1,chapter(grid));
  });
  main.addEventListener("change",e=>{
    if(e.target.dataset.precise)set(e.target.dataset.precise,e.target.value,chapter(e.target));
  });
  main.addEventListener("input",e=>{
    if(e.target.dataset.range)set(e.target.dataset.range,e.target.value,chapter(e.target));
  });
  main.addEventListener("keydown",e=>{
    const grid=e.target.closest("[data-grid]");
    if(!grid||e.altKey||e.ctrlKey||e.metaKey)return;
    const key=grid.dataset.grid,[w,h]=grid.dataset.xy.split(",").slice(4).map(Number);
    const i=s[key]-1,x=i%w,y=Math.floor(i/w);
    const offsets={ArrowLeft:x>0?-1:0,ArrowRight:x<w-1?1:0,ArrowUp:y>0?-w:0,ArrowDown:y<h-1?w:0,
      PageUp:y>0?-w:0,PageDown:y<h-1?w:0,Home:-i,End:w*h-1-i};
    if(!Object.hasOwn(offsets,e.key))return;
    e.preventDefault();set(key,s[key]+offsets[e.key],chapter(grid));
  });
  $("share").onclick=async()=>{
    sync();const link=address(true);
    clearTimeout(timeout);
    try{
      await navigator.clipboard.writeText(link);
      $("fallback").hidden=true;$("copyNote").textContent=t.copied;
      timeout=setTimeout(()=>{$("copyNote").textContent="";},3200);
    }catch{
      const el=$("fallback");el.value=link;el.hidden=false;el.focus();el.select();
      $("copyNote").textContent=t.pick;
    }
  };
  $("steps").onchange=e=>go(+e.target.value);
  $("previous").onclick=()=>go(page-1);
  $("following").onclick=()=>go(page+1);
  $("reset").onclick=()=>{Object.assign(s,lab.defaults);assemble();save();go(page,false);};
  $("lab-language").onchange=e=>{
    if(!languages.includes(e.target.value))return;
    root.lang=e.target.value;prefer("lang",root.lang);assemble();save();go(page,false);
  };
  $("lab-theme").onclick=()=>{
    root.dataset.theme=root.dataset.theme==="dark"?"light":"dark";
    prefer("theme",root.dataset.theme);
    for(const a of document.links){
      if(a.getAttribute("href").startsWith("#"))continue;
      const u=new URL(a.href);
      if((u.href.startsWith(base)||u.protocol==="file:")&&u.searchParams.has("theme")){
        u.searchParams.set("theme",root.dataset.theme);a.href=u.href;
      }
    }
    toolbar();cursor(page);save();
  };
  addEventListener("hashchange",()=>go(anchor(),false));
  addEventListener("scroll",()=>{
    if(!pending){pending=true;requestAnimationFrame(sync);}
  },{passive:true});
  assemble();
  if(location.hash)go(page,false);
  root.dataset.ready="true";
}
