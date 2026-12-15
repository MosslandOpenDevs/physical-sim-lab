// Browser paths between the original challenges and the multi-pose views.
const {launch,mobile}=require("./check-browser.cjs");
const {mkdir}=require("node:fs/promises");
const {join}=require("node:path");
const assert=require("node:assert/strict");
const root=new URL("robots/",process.argv[2]||"http://127.0.0.1:9037/");
const dir=process.argv[3];
const shot=async(page,name,options={})=>{if(dir)await page.screenshot({path:join(dir,name+".png"),...options});};
async function check(browser,width,lang,theme){
  const p=await browser.newPage({viewport:{width,height:width>860?1050:862},...mobile(width<500)});
  p.on("pageerror",e=>{throw e;});
  await p.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw Error("Blocked storage");}}));
  await p.goto(root+"landing/?lang="+lang+"&theme="+theme);
  await p.waitForSelector("#evaluate:enabled");
  await p.fill("#name","착지 研究室");
  await p.fill("#params input","36.5");
  await p.click("#take-grid");await p.waitForSelector("#play:enabled");
  assert.equal(await p.inputValue("#numbers input"),"36.5");
  assert.equal(await p.inputValue("#roll"),"8");
  assert.equal(await p.innerText("#clock"),"166 ms");
  assert.equal(await p.inputValue("#lab-language"),lang);
  assert.equal(await p.getAttribute("html","data-theme"),theme);
  assert.ok(!decodeURIComponent(p.url()).includes("研究室"));
  await p.goto(root+"slip/?lang="+lang+"&theme="+theme);
  await p.waitForSelector(".course-card");await p.waitForSelector("#play:enabled",{timeout:60000});
  assert.equal(await p.locator(".course-lane").count(),8);
  assert.equal(await p.innerText("#progress-courses b"),"2 / 4");
  await p.click("#after-example");
  const wait=async clock=>p.waitForFunction(t=>document.getElementById("clock")?.textContent.startsWith(t),clock,{timeout:60000});
  await wait("4.320");await p.waitForSelector(".course-card");
  const ref='.course-card[data-course="reference"] .course-lane:last-of-type';
  assert.equal(await p.innerText(ref+" .fall-gap b"),"182 ms");
  assert.equal(await p.innerText("#right-metrics dd:nth-of-type(2)"),"4.320 s");
  assert.equal(await p.innerText("#right-metrics dd:nth-of-type(4)"),"—");
  if(width>860){
    await p.locator("#courses").evaluate(el=>el.scrollIntoView());
    await shot(p,"course-timing-"+lang,{clip:await p.locator("#courses").boundingBox()});
  }
  await p.click(ref+" [data-event=fallTime]");await wait("4.502");
  assert.equal(await p.innerText("#right-metrics dd:nth-of-type(4)"),"4.502 s");
  await p.locator("#time").focus();await p.keyboard.press("ArrowLeft");await wait("4.500");
  assert.equal(await p.innerText("#right-metrics dd:nth-of-type(4)"),"—");
  await p.keyboard.press("ArrowRight");await wait("4.502");
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator(".course-card").first().evaluate(el=>el.scrollIntoView());
  await shot(p,"course-mobile-"+lang+"-"+width);
  await p.click('.course-card[data-course="slick"] .course-lane:last-of-type [data-event=fallTime]');
  await wait("4.278");
  assert.equal(await p.inputValue("#course"),"slick");assert.equal(await p.inputValue("#lab-language"),lang);
  assert.equal(await p.innerText("#right-metrics dd:nth-of-type(4)"),"4.278 s");
  assert.equal(await p.innerText(".course-card.current .fall-gap b"),"78 ms");
  if(width===1440){
    await p.fill("#slow","0.81");await p.fill("#entry-name","연구실 7");
    await p.click("#entry button:not([type])");
    await p.waitForSelector(".course-card",{timeout:120000});
    await p.waitForFunction(()=>document.getElementById("progress-courses").textContent.includes("연구실 7"));
    await p.waitForSelector("#play:enabled");
    await p.locator("#time").focus();await p.keyboard.press("End");await wait("8.000");
    for(const [key,n] of [["enter",1],["exit",2],["fallTime",4]]){
      const link=p.locator(".course-card.current .course-lane:last-of-type [data-event="+key+"]");
      assert.equal(await p.innerText("#right-metrics dd:nth-of-type("+n+")"),await link.count()?await link.innerText():"—");
    }
  }
  await p.close();
  console.log("Go2 transfer and G1 checkpoints",lang,width);
}
(async()=>{
  if(dir)await mkdir(dir,{recursive:true});
  const b=await launch();
  try{
    for(const choice of [[1440,"en","dark"],[390,"ko","light"],[320,"ja","dark"]])await check(b,...choice);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
