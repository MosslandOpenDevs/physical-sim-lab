// Playwright smoke tests for the index, interactive reader and optional offline edition.
const {launch,mobile}=require("./check-browser.cjs");
const {pathToFileURL}=require("node:url");
const {join}=require("node:path");
const fs=require("node:fs/promises");
const assert=require("node:assert/strict");
const {tag,site,repository,edition,releaseName,kit}=require("../reports/2026-12/edition.json");
const base=process.argv[2]||"http://127.0.0.1:8995/";
const screenshots=process.argv[3];
const offline=process.env.LAB_REPORT_HTML;
const url=async(p,selector)=>new URL(await p.locator(selector).getAttribute("href"),p.url());
const filename=(lang)=>repository+"/releases/download/"+tag+"/"+releaseName+"-"+lang+".pdf";
const errors=[];
async function tab(browser,width,local=false) {
  const p=await browser.newPage({viewport:{width,height:width<600?844:1026},...mobile(width<600)});
  p.setDefaultTimeout(45000);
  p.on("pageerror",e=>errors.push([p.url(),e.message]));
  p.on("response",r=>{if(r.status()>=400) errors.push([r.url(),r.status()])});
  if (local) {
    p.on("request",r=>{if(r.url().startsWith("http")) errors.push(r.url())});
    await p.context().setOffline(true);
  }
  await p.addInitScript(()=>{
    Object.defineProperty(window,"localStorage",{get(){throw Error("storage disabled")}});
    Object.defineProperty(navigator,"clipboard",{value:undefined});
  });
  return p;
}
async function fits(p) {
  const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert.ok(overflow<=1,p.url()+" overflow "+overflow);
}
async function hub(browser) {
  const p=await tab(browser,1440);
  await p.goto(base+"explore/?lang=ja&theme=light");
  await p.click('nav a[data-reports][href*="/reports/"]');
  await p.waitForSelector("#frames button");
  assert.equal(await p.getAttribute("html","lang"),"ja");
  assert.equal(await p.getAttribute("html","data-theme"),"light");
  assert.equal(await p.getAttribute("html","data-issue"),"02");
  await p.click("#firstIssue");
  await p.waitForSelector("#frames button");
  assert.equal(await p.getAttribute("html","data-issue"),"01");
  await p.click("#all");
  await p.waitForSelector("#chapters a");
  assert.equal(await p.locator("#chapters a").count(),13);
  await p.click("#all");
  for(const lang of ["en","ko","ja"]){
    await p.selectOption("#lab-language",lang);
    await p.click("#lab-theme");
    const theme=lang==="ko"?"light":"dark";
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
    assert.equal((await url(p,"#pdf")).href,filename(lang));
    assert.equal((await url(p,"#read")).search,"?lang="+lang+"&theme="+theme);
    assert.equal(await p.locator('#files a[href$="'+kit+'"]').count(),1);
    assert.equal(await p.locator("#files a").count(),6);
    assert.equal((await url(p,"#picks a:nth-child(2)")).hash,"#p8");
    assert.equal((await url(p,"#picks a:nth-child(3)")).searchParams.get("omit"),"45");
    await fits(p);
    if(screenshots) {
      const bottom=await p.locator(".contents").evaluate(el=>Math.floor(el.getBoundingClientRect().bottom));
      await p.screenshot({path:join(screenshots,"reports-"+lang+".png"),clip:{x:0,y:0,width:1440,height:bottom}});
    }
  }
  for(const [j,ms] of [0,400,720,862].entries()) {
    await p.locator("#frames button").nth(j).click();
    await p.locator("#preview").evaluate(img=>img.decode());
    assert.ok((await p.getAttribute("#preview","src")).endsWith("balance-"+ms+".webp"));
    assert.equal((await url(p,"#replay")).searchParams.get("ms"),String(ms));
  }
  await p.locator("#frames button").nth(2).click();
  await p.selectOption("#lab-language","ko");
  assert.match(await p.innerText("#a"),/0.629/);
  assert.match(await p.innerText("#b"),/0.743/);
  await p.click("#replay");
  await p.waitForSelector("#play:enabled");
  assert.equal(await p.inputValue("#scrub"),"720");
  assert.equal(await p.getAttribute("html","lang"),"ko");
  await p.close();
}
async function reader(browser,width,local=false) {
  const p=await tab(browser,width,local);
  const initial=local?pathToFileURL(offline).href:base+"reports/"+edition+"/";
  await p.goto(initial+"?height=32&roll=999&time=599&omit=48&lang=ko&theme=dark#p8");
  await p.waitForSelector("#poses[data-ready]");
  assert.equal(await p.locator(".page").count(),13);
  assert.equal(await p.inputValue("#chapters"),"#p8");
  for (const [id,value] of Object.entries({ph:40,pd:8,testTime:600,skipLoad:-1}))
    assert.equal(await p.inputValue("#"+id),String(value));
  await p.selectOption("#ph","48");await p.selectOption("#pd","31");
  await p.click("#poseZoom");
  assert.match(await p.innerText("#ans"),/1,374 ms.*실패/);
  const pose=await url(p,"#runPose");
  assert.equal(pose.searchParams.get("height"),"48");
  assert.equal(pose.searchParams.get("roll"),"31");
  assert.equal(pose.searchParams.get("frame"),"900");
  assert.equal(pose.origin,new URL(local?site:base).origin);
  await p.selectOption("#chapters","#p10");
  if(width<=750)await p.locator("#timeGrid button").nth(19).click();
  else await p.locator(".clock svg a").nth(19).press("Enter");
  assert.equal(await p.inputValue("#testTime"),"598");
  assert.match(await p.innerText("#timeCounts"),/885.*835/);
  await p.click("#next");
  await p.selectOption("#testTime","600");
  assert.equal(await p.innerText("#flipped"),"45");
  await p.selectOption("#skipLoad","45");
  assert.match(await p.innerText("#placements"),/B \+0\.0625/);
  assert.match(await p.innerText("#terrains"),/B \+0\.0429/);
  await p.selectOption("#testTime","598");
  await p.selectOption("#lab-language","ja");
  await p.click("#lab-theme");
  assert.equal(await p.inputValue("#chapters"),"#p11");
  assert.equal(await p.inputValue("#instant"),"598");
  assert.equal(await p.inputValue("#skipLoad"),"45");
  assert.equal((await url(p,"#pdf")).href,filename("ja"));
  assert.equal((await url(p,"#weightLive")).searchParams.get("omitDraw"),"45");
  assert.equal((await url(p,"#openTime")).searchParams.get("value"),"598");
  assert.equal((await url(p,"#runPose")).searchParams.get("lang"),"ja");
  await p.click("#share");
  await p.waitForSelector("#notice input");
  const share=new URL(await p.inputValue("#notice input"));
  assert.equal(share.href,site+"reports/"+edition+"/?lang=ja&theme=light&height=48&roll=31&zoom=1&time=598&omit=45#p11");
  await p.keyboard.press("Escape");
  await p.goto(initial+share.search+share.hash);
  await p.waitForSelector("#poses[data-ready]");
  assert.equal(await p.inputValue("#ph"),"48");
  assert.equal(await p.inputValue("#pd"),"31");
  assert.equal(await p.getAttribute("#poseZoom","aria-pressed"),"true");
  assert.equal(await p.inputValue("#chapters"),"#p11");
  assert.equal(await p.inputValue("#skipLoad"),"45");
  await p.click("#restoreLoad");
  assert.equal(await p.inputValue("#skipLoad"),"-1");
  for(const lang of ["en","ko","ja"]) {
    await p.selectOption("#lab-language",lang);
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>{i.loading="eager";return i.decode()}))});
    await fits(p);
    const ids=await p.locator(".page [id]").evaluateAll(a=>a.map(e=>e.id));
    assert.equal(new Set(ids).size,ids.length);
  }
  await p.close();
  console.log("Report",local?"offline":"online",width,"OK");
}
(async()=>{
  assert.ok(base.endsWith("/"));
  if(screenshots)await fs.mkdir(screenshots,{recursive:true});
  const b=await launch();
  try{
    await hub(b);
    for(const width of [390,1440]){
      await reader(b,width);
      if(offline)await reader(b,width,true);
    }
    assert.deepEqual(errors,[]);
  }finally{if(errors.length)console.error(errors);await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
