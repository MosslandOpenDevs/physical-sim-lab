// Recompute real groups from native files. Test the links into both G1 replays.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const base=process.argv[2]||"http://127.0.0.1:8997/";
const root=base+"lab/data/",folder=process.argv[3];
const url=(name,row,lang,theme)=>{
  const set=["support","estimates","registration"].includes(name)?"foothold":"clocks";
  return root+"?set="+set+"&file="+name+".csv&row="+row+"&lang="+lang+"&theme="+theme+"#record";
};
async function exercise(browser,width,lang,theme){
  const p=await browser.newPage({viewport:{width,height:width<600?940:1024},...mobile(width<600)});
  p.setDefaultTimeout(40000);
  const errors=[],get=q=>p.locator(q);
  p.on("pageerror",e=>errors.push(String(e)));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.status()+" "+r.url());});
  const table=width===1440?
    {support:3719,estimates:9099,registration:1,pairs:1,horizons:3,placements:13632,switches:1796}:
    {support:3719,switches:1796};
  for(const [name,n] of Object.entries(table)){
    const time=name==="switches";
    await p.goto(url(name,n,lang,theme));
    await get("#receipt:enabled").waitFor();
    assert.ok(await get("#basis-result").isHidden());
    const files=await get("#basis-files a").count();
    assert.ok(files>=4&&files<=6);
    await get("#recalculate").click();
    await p.waitForSelector("#basis-status[data-status]");
    assert.equal(await get("#basis-status").getAttribute("data-status"),"match",name+" input data or mismatch");
    const list=get("#basis-strip a");
    assert.equal(await list.count(),time?21:48);
    assert.equal(await get("#basis-strip a[tabindex='0']").count(),1);
    const pass=async k=>get("#basis-strip a i.pass:nth-of-type("+k+")").count();
    if(time){assert.equal(await pass(1),17);assert.equal(await pass(2),14);}
    if(name==="support"){
      const fields=await get("#raw-fields div").evaluateAll(xs=>Object.fromEntries(xs.map(
        x=>[x.firstChild.textContent,x.lastChild.textContent])));
      assert.equal(await pass(fields.stepUs==="2000"?1:2),Number(fields.holds));
    }
    assert.ok(await get("#basis-numbers dd").count()>=6);
    const size=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,
      Math.max(...[...document.querySelectorAll("#basis-strip a,#basis-numbers dd")].map(el=>el.scrollWidth-el.clientWidth))]);
    assert.ok(Math.max(...size)<=1,name+" overflow "+size);
    await p.evaluate(()=>document.getElementById("record").scrollIntoView());
    if(folder&&(name==="support"||time))await p.screenshot({path:path.join(folder,name+"-"+lang+"-"+width+".png")});
    const selected=get("#basis-strip a[tabindex='0']");
    await selected.focus();await p.keyboard.press("Home");
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowRight");
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.value),time?"564":"2");
    const href=new URL(await selected.evaluate(a=>a.href));
    assert.equal(href.searchParams.get(time?"ms":"d"),time?"564":"2");
    assert.equal(href.searchParams.get("lang"),lang);
    assert.equal(href.searchParams.get("theme"),theme);
    if(time||name==="support"){
      await p.keyboard.press("Enter");
      await p.waitForSelector("#play:enabled");
      assert.equal(new URL(p.url()).searchParams.get(time?"value":"d"),time?"564":"2");
    }
    console.log("OK",width,lang,theme,name,"row",n);
  }
  assert.deepEqual(errors,[]);
  await p.close();
}
async function faults(browser){
  const p=await browser.newPage();
  const request="**/foothold/data/flags.bin";
  await p.route(request,r=>r.fulfill({body:"truncated"}));
  await p.goto(url("support",3719,"en","dark"));
  await p.waitForSelector("#receipt:enabled");
  await p.click("#recalculate");
  await p.waitForSelector("#basis-status[data-status=failed]");
  assert.equal(await p.locator("#basis-strip a").count(),0);
  assert.ok(await p.locator("#receipt").isEnabled());
  await p.unroute(request);
  await p.click("#recalculate");
  await p.waitForSelector("#basis-status[data-status=match]");
  await p.click("#unpin");
  assert.equal(await p.locator("#basis-strip a").count(),0);
  await p.route(request,async r=>{await new Promise(resolve=>setTimeout(resolve,550));await r.continue().catch(()=>{});});
  await p.fill("#number","3718");await p.press("#number","Enter");await p.click("#recalculate");
  await p.fill("#number","3720");await p.press("#number","Enter");
  await p.waitForSelector("#receipt:enabled");
  await p.waitForTimeout(800);
  assert.ok(await p.locator("#basis-result").isHidden());
  assert.equal(await p.locator("#basis-status").textContent(),"");
  await p.close();
  console.log("OK checksum failure, retry and switching rows during computation");
}
(async()=>{
  if(folder)await fs.mkdir(folder,{recursive:true});
  const browser=await launch();
  try{
    for(const x of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"],[320,"ja","light"]])
      await exercise(browser,...x);
    await faults(browser);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
