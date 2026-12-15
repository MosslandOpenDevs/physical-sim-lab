// Playwright checks. LAB_REPORT2_HTML adds the downloaded single-file edition.
const {launch,mobile}=require("./check-browser.cjs");
const {pathToFileURL}=require("node:url");
const {join}=require("node:path");
const {mkdir,readFile}=require("node:fs/promises");
const {createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const issue=require("../reports/2026-12-02/edition.json");
const base=process.argv[2]||"http://127.0.0.1:8995/";
const save=process.argv[3],offline=process.env.LAB_REPORT2_HTML;
const reader="reports/"+issue.edition+"/";
const live=issue.site+reader;
const files=issue.repository+"/releases/download/"+issue.tag+"/";
const suffix="/"+issue.edition+"/";
const errors=[];
const languages=["en","ko","ja"];
const select=(p,key,value)=>p.selectOption('[data-precise="'+key+'"]',String(value));
const read=(p,key)=>p.inputValue('[data-precise="'+key+'"]');
const chapter=(p,n)=>p.evaluate(n=>document.getElementById("p"+n).scrollIntoView(),n);
const btn=(key,value)=>'button[data-set="'+key+'"][data-v="'+value+'"]';
const tap=(p,n,k,v)=>p.locator("#p"+n+" "+btn(k,v)).first().click();
const url=async(p,key)=>new URL(await p.locator(key).first().getAttribute("href"),p.url());
const phase=(p,i)=>tap(p,9,"phase",i);
const setRange=(p,k,v)=>p.locator('[data-range="'+k+'"]').evaluate((el,value)=>{
  el.value=value;el.dispatchEvent(new Event("input",{bubbles:true}));
},v);
async function tab(browser,width,local=false){
  const small=width<600;
  const p=await browser.newPage({viewport:{width,height:small?866:1040},...mobile(small)});
  p.setDefaultTimeout(23000);
  p.on("pageerror",e=>errors.push([p.url(),e.message]));
  p.on("response",r=>{if(r.status()>=400)errors.push([r.url(),r.status()])});
  if(local){
    p.on("request",r=>{if(r.url().startsWith("http"))errors.push(r.url())});
    await p.context().setOffline(true);
  }
  await p.addInitScript(()=>{
    Object.defineProperty(window,"localStorage",{get(){throw Error("No storage")}});
    Object.defineProperty(navigator,"clipboard",{value:undefined});
  });
  return p;
}
async function fits(p){
  const report=await p.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(img=>img.decode()));
    return [document.documentElement.scrollWidth-innerWidth,
      ...[...document.querySelectorAll("section,.page table,.page button,.page select,.picked,.stats,.tools,.legend,.ranked,.moments")].map(
        item=>item.scrollWidth-item.clientWidth)].filter(v=>v>2);
  });
  assert.deepEqual(report,[],p.url()+" overflow "+JSON.stringify(report));
}
async function hub(b){
  const p=await tab(b,1440);
  try{
    await p.goto(base+"reports/");
    await p.waitForSelector("#frames button");
    assert.equal(await p.getAttribute("html","data-issue"),"02");
    assert.equal(await p.locator("#frames button").count(),3);
    assert.equal(await p.locator("#files a").count(),7);
    assert.equal(await p.locator("#picks a").count(),3);
    await p.click("#all");
    assert.equal(await p.locator("#chapters a:visible").count(),13);
    await p.click("#all");
    for(const [i,v] of [167.450,147.527,264.448].entries()){
      await p.locator("#frames button").nth(i).click();
      const a=await url(p,"#replay");
      assert.equal(+a.searchParams.get("frame"),[3240000,3998000,3998250][i]);
      assert.equal(await p.innerText("#b"),v.toFixed(3)+" N");
    }
    for(const lang of languages){
      await p.selectOption("#lab-language",lang);
      if(lang!=="en")await p.click("#lab-theme");
      assert.equal((await url(p,"#pdf")).href,files+issue.releaseName+"-"+lang+".pdf");
      assert.ok((await url(p,"#read")).pathname.endsWith(suffix));
      assert.equal((await url(p,"#read")).searchParams.get("lang"),lang);
      assert.equal((await url(p,"#firstIssue")).searchParams.get("issue"),"1");
      assert.equal((await url(p,"#firstIssue")).searchParams.get("lang"),lang);
      assert.equal((await url(p,"#files a[href$='.html']")).href,files+issue.releaseName+".html");
      for(const name of [issue.kit,issue.course,"SHA256SUMS"])assert.equal(await p.locator('#files a[href="'+files+name+'"]').count(),1);
      await fits(p);
      if(save){
        const bottom=await p.locator(".contents").evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom+scrollY));
        await p.screenshot({path:join(save,"between-"+lang+".png"),fullPage:true,clip:{x:0,y:0,width:1440,height:bottom}});
      }
    }
    await p.click("#replay");await p.waitForSelector("#exact:visible");
    assert.equal(await p.innerText("#clock"),"3.99825 s");
    assert.equal(await p.locator(".load").nth(1).innerText(),"264.448 N");
  }finally{await p.close()}
}
// The documentation uses live browser controls and figures at the initial settings.
async function readerImages(b){
  const p=await tab(b,1440);
  try{
    await p.setViewportSize({width:1440,height:2200});
    for(const lang of languages){
      const theme=lang==="ko"?"light":"dark";
      await p.goto(base+reader+"?lang="+lang+"&theme="+theme+"#p7");
      await p.waitForSelector('html[data-ready="true"]');
      await fits(p);
      for(const n of [7,9,10]){
        await chapter(p,n);
        const region=p.locator("#p"+n);
        const box=await region.boundingBox();
        assert.ok(box.y>=70 && box.y+box.height<=2200,"Unobscured chapter "+n);
        await region.screenshot({path:join(save,"page"+n+"-"+lang+".png")});
      }
    }
  }finally{await p.close()}
}
async function copyView(p){
  await p.click("#share");await p.waitForSelector("#fallback:visible");
  const link=new URL(await p.inputValue("#fallback"));
  assert.ok(link.href.startsWith(live));
  assert.equal(link.searchParams.has("private"),false);
  return link;
}
async function inspect(b,width,local=false){
  const p=await tab(b,width,local);
  const path=local?pathToFileURL(offline).href:base+reader;
  try{
    await p.goto(path+"?lang=ko&theme=dark&pose=9999&cell=0&deadline=11&phase=500&phase=750&private=example#p3");
    await p.waitForSelector('html[data-ready="true"]');
    assert.equal(await p.locator(".page").count(),13);
    assert.equal(await p.getAttribute("html","lang"),"ko");
    assert.equal(await p.inputValue("#steps"),"3");
    assert.equal(await p.inputValue('[data-range="deadline"]'),"500");
    assert.equal(await p.getAttribute('[data-grid="pose"]',"aria-valuenow"),"129");
    assert.equal(await p.getAttribute('[data-grid="cell"]',"aria-valuenow"),"138");
    assert.equal(await p.locator("#p9 .bar-list [aria-pressed=true]").getAttribute("data-v"),"250");
    await fits(p);
    for(const [m,count] of [[124,2],[3000,2],[1966,2],[1742,2]]){
      await tap(p,2,"moment",m);
      assert.equal(await p.locator("#p2 .compare img").count(),count);
      assert.equal((await url(p,"#p2 .links a")).searchParams.get("ms"),String(m));
    }
    await select(p,"poseHeight",36);await select(p,"poseRoll",-32);
    const pose=p.locator('[data-grid="pose"]');
    assert.equal(await pose.getAttribute("aria-valuenow"),"1");
    await pose.press("ArrowDown");await pose.press("ArrowRight");
    assert.equal(await read(p,"poseHeight"),"40");assert.equal(await read(p,"poseRoll"),"-31");
    for(const [k,n] of [[672,"+4"],[686,"−16"],[700,"0"]]){
      await tap(p,3,"deadline",k);
      assert.equal(await p.locator("#p3 .stats dd").last().innerText(),n);
    }
    await p.locator('[data-range="deadline"]').press("ArrowRight");
    assert.equal(await p.inputValue('[data-range="deadline"]'),"702");
    await setRange(p,"deadline",686);
    await tap(p,4,"sign",31);
    assert.equal((await url(p,"#p4 .links a")).searchParams.get("ms"),"1744");
    assert.equal((await url(p,"#p4 .links a:nth-child(2)")).searchParams.get("row"),"2307");
    await p.locator("#p5 .speeds button").first().click();
    await p.locator("#p5 .courses button").nth(1).click();
    assert.equal((await url(p,"#p5 .links a")).searchParams.get("course"),"slick");
    assert.equal(await p.locator("#p5 .stats dd").last().innerText(),"30 ms");
    await select(p,"x","1.6");
    const cells=p.locator('[data-grid="cell"]');
    assert.equal(await cells.getAttribute("aria-valuenow"),"142");
    await cells.press("ArrowLeft");await cells.press("ArrowDown");
    assert.equal(await read(p,"x"),"0.8");assert.equal(await read(p,"seed"),"37");
    await cells.press("End");assert.equal(await cells.getAttribute("aria-valuenow"),"162");
    await select(p,"family","diamond");
    assert.equal(await cells.getAttribute("aria-valuenow"),"108");
    await tap(p,7,"demo","straight");await tap(p,7,"test","coarse");await tap(p,7,"freeze",50);
    const arm=await url(p,"#p7 .picked a");
    for(const [key,value] of Object.entries({family:"diamond",seed:37,x:3.2,block:"coarse",freeze:50,a:"straight-joints"}))
      assert.equal(arm.searchParams.get(key),String(value));
    assert.equal(await p.innerText("#p7 .sum b"),"−1 / 162");
    await tap(p,8,"flip",1.6);
    assert.equal((await url(p,"#p8 .links a")).searchParams.get("ms"),"3146");
    await phase(p,1750);
    assert.equal((await url(p,"#p9 .links a")).searchParams.get("frame"),"3999750");
    await tap(p,9,"trim",1);
    assert.equal(await p.locator("#p9 .stats dd").last().innerText(),"0.378 N");
    assert.equal(await p.locator("#p10 .stats dd").first().innerText(),"80 / 648");
    await tap(p,10,"every",1000);
    assert.equal(await p.locator("#p9 .bar-list button").count(),4);
    assert.equal((await url(p,"#p9 .links a")).searchParams.get("phase"),"0");
    await tap(p,10,"metric","miss");
    assert.equal(await p.locator("#p10 .stats dd").first().innerText(),"14 / 648");
    await setRange(p,"rank",4);
    assert.equal(await p.inputValue('[data-range="rank"]'),"4");
    await p.locator("#p10 .rank-plot").click();
    const rank=+await p.inputValue('[data-range="rank"]');
    assert.ok(rank>310&&rank<350);
    await setRange(p,"rank",1);
    const target=await url(p,"#p10 .moments a:last-child");
    await p.locator("#p10 button[data-set=example]").click();
    assert.equal((await url(p,"#p7 .picked a")).searchParams.get("x"),target.searchParams.get("x"));
    assert.equal(await read(p,"family"),target.searchParams.get("family"));
    for(const [k,total] of [[4,4920],[3,5086],[2,5156]]){
      await tap(p,11,"key",k);
      assert.equal(await p.getAttribute('[data-range="index"]',"max"),String(total));
    }
    await p.locator("#p11 .steppers button").nth(1).click();
    assert.equal((await url(p,"#p11 .links a")).searchParams.get("pair"),"4609");
    await p.locator("#p11 .steppers button").last().click();
    assert.equal((await url(p,"#p11 .links a")).searchParams.get("pair"),"4610");
    await p.locator("#p11 .steppers button").first().click();
    await chapter(p,11);
    await p.selectOption("#lab-language","ja");await p.click("#lab-theme");
    assert.equal((await url(p,"#p11 .links a")).searchParams.get("theme"),"light");
    assert.equal((await url(p,"#p11 .links a")).searchParams.get("lang"),"ja");
    assert.equal((await url(p,"#pdf")).href,files+issue.releaseName+"-ja.pdf");
    const link=await copyView(p);
    assert.equal(link.hash,"#p11");
    for(const [key,value] of Object.entries({lang:"ja",theme:"light",deadline:686,trim:1,every:1000,metric:"miss",flip:1.6}))
      assert.equal(link.searchParams.get(key),String(value),key);
    await fits(p);
    await p.goto(path+link.search+link.hash);
    await p.waitForSelector('html[data-ready="true"]');
    assert.equal(await p.locator("#p10 .stats dd").first().innerText(),"14 / 648");
    assert.equal(await p.getAttribute("html","data-theme"),"light");
    if(width>980)await p.click("#index a[href='#p10']");else await p.selectOption("#steps","10");
    await p.click("#reset");
    assert.equal(await p.inputValue('[data-range="deadline"]'),"500");
    assert.equal(await p.locator("#p10 .stats dd").first().innerText(),"81 / 648");
    await p.click("#previous");
    assert.equal(await p.inputValue("#steps"),"9");
    await p.click("#following");
    assert.equal(await p.inputValue("#steps"),"10");
    await p.selectOption("#lab-language","en");await fits(p);
    const text=await p.locator("main").textContent();
    assert.doesNotMatch(text,/undefined|NaN|\bnull\b/);
    assert.equal(await p.locator('main a[href*="undefined"]').count(),0);
    assert.ok(await p.locator('main a[href*="sampling.csv"]').count()>=1);
    if(save&&width===390&&!local){
      await chapter(p,9);await p.screenshot({path:join(save,"reader-mobile.png")});
    }
    console.log(local?"Offline":"Online",width,"OK");
  }finally{await p.close()}
}
(async()=>{
  if(save)await mkdir(save,{recursive:true});
  const b=await launch();
  try{
    await verifyDestinations(b);
    await hub(b);
    if(save)await readerImages(b);
    for(const w of [390,1440,320,768]){
      await inspect(b,w);
      if(offline&&[390,1440].includes(w))await inspect(b,w,true);
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e,errors.slice(0,3));process.exitCode=1;});

async function verifyDestinations(b){
  const p=await tab(b,1440);
  const check=await tab(b,1280);
  const rows=new Set(),signals=new Set();
  async function collect(){
    for(const link of await p.locator('main a[href*="#record"]').evaluateAll(links=>links.map(a=>a.href)))rows.add(link);
    for(const link of await p.locator(".moments a").evaluateAll(links=>links.map(a=>a.href)))signals.add(link);
  }
  try{
    await p.goto(base+reader+"?lang=ko&theme=light");
    await collect();await tap(p,4,"sign",31);await tap(p,8,"flip",1.6);
    await tap(p,10,"trim",1);await collect();
    await tap(p,10,"every",1000);await tap(p,10,"metric","miss");await collect();
    await setRange(p,"rank",50);await collect();
    for(const text of rows){
      const u=new URL(text);
      await check.goto(u.href);await check.waitForSelector("#receipt:enabled");
      const get=k=>u.searchParams.get(k);
      const actual=await check.innerText("#record-id");
      assert.equal(actual.replaceAll(" ",""),get("file")+"/#"+get("row"));
      const dirs={landing:"robots/landing-grid",shapes:"lab/shapes",probe:"lab/probe/data",transfer:"lab/transfer/data"};
      const file=join(__dirname,"public",dirs[get("set")],get("file"));
      const line=(await readFile(file,"utf8")).split(/\r?\n/)[+get("row")];
      assert.equal(await check.textContent("#source-text"),line,get("file"));
      assert.equal(await check.textContent("#row-hash"),createHash("sha256").update(line).digest("hex"),u.href);
    }
    for(const text of signals){
      const u=new URL(text);
      await check.goto(u.href);await check.waitForSelector("#exact:visible");
      const t=Number(u.searchParams.get("frame")),side=u.searchParams.get("side")==="a"?0:1;
      assert.equal(await check.innerText("#clock"),(t/1e6).toFixed(5)+" s");
      const live=await check.locator(".load").nth(side).innerText();
      assert.equal(await check.innerText("#record-picked"),live);
      assert.equal(await check.innerText("#record-when"),await check.innerText("#clock"));
    }
    await check.goto((await url(p,"#p11 .links a")).href);
    await check.waitForSelector("#pair-cards a");
    assert.deepEqual(await check.locator("#pair-cards a").evaluateAll(links=>links.map(a=>new URL(a.href).searchParams.get("row"))),["4609","4592"]);
    await check.goto((await url(p,"#p5 .links a:nth-child(2)")).href);
    await check.waitForSelector("#play:enabled");
    assert.equal(await check.inputValue("#time"),"4.502");
    await check.goto((await url(p,"#p4 .links a")).href);
    await check.waitForSelector("#play:enabled");
    assert.equal(await check.inputValue("#scrub"),"1744");
    await check.goto((await url(p,"#p12 li:nth-child(4) a")).href);
    await check.waitForSelector("#copy:enabled");
    assert.equal(await check.inputValue("#deadline"),"500");
    console.log("Checked",rows.size,"source rows,",signals.size,"3D peaks, mirrored Go2, G1 fall, class, fixture pair");
  }finally{await p.close();await check.close()}
}
