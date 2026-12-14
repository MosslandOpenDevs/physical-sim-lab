// Optional. Use a built site and the same Playwright setup as check-lab.cjs.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const base=process.argv[2]||"http://127.0.0.1:8997/";
const captures=process.argv[3];
const ready=page=>page.locator("#play:enabled").waitFor({timeout:35000});
async function exercise(browser,width,lang,theme){
  const page=await browser.newPage({viewport:{width,height:width===1440?1140:900},
    acceptDownloads:true,isMobile:width===390,hasTouch:width===390});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
  const find=selector=>page.locator(selector);
  const value=selector=>find(selector).inputValue();
  const values=selector=>find(selector).evaluateAll(nodes=>nodes.map(n=>n.value));
  const text=selector=>find(selector).innerText();
  const checkSize=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(base+"lab/?pair=3.2&lang="+lang+"&theme="+theme);
  await ready(page);
  await checkSize();
  assert.deepEqual(await values(".offset"),["-3.2","3.2"]);
  assert.equal(await text("#differenceCount"),"4/50");
  assert.equal(await text("#seatCount"),"0/50");
  assert.deepEqual(await find("dd").allInnerTexts(),["15.33 mm","2.303 mm","0.0 N","24.80 mm","2.329 mm","16.0 N"]);
  assert.match(await text("#gap"),/\+9.47 mm/);
  assert.equal(await find(".row button:disabled").count(),3);
  assert.equal(await find(".row button.chosen").count(),2);
  if(lang!=="en"){
    assert.doesNotMatch(await text("#directions"),/offset|pairs|Retry|outcome|controller|depth|load/i);
    assert.doesNotMatch(await find("#magnitudeSlider").getAttribute("aria-valuetext"),/Partial|Outside/);
  }
  if(captures){
    const end=(await find("#map").boundingBox()).y;
    await page.screenshot({path:path.join(captures,"fr3-pairs-"+lang+".png"),fullPage:true,clip:{x:0,y:0,width,height:end-5}});
  }
  if(width<900){
    const top=()=>find(".viewport").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().y));
    const [a,b]=await top();
    assert.equal(a,b);
    await find("#stack").click();
    const stacked=await top();
    assert.ok(stacked[0]<stacked[1]);
    await find("#stack").click();
  }
  await find("#magnitudeSlider").press("ArrowRight");
  await ready(page);
  assert.deepEqual(await values(".offset"),["-3.3","3.3"]);
  await find("#negative").click();
  await ready(page);
  assert.deepEqual(await values(".offset"),["-3.2","-3.3"]);
  assert.equal(await find("#directions").isVisible(),false);
  assert.equal(await find("dd").nth(3).innerText(),"0.22 mm");
  await find("#pair").click();await ready(page);
  await find(".tau").first().selectOption("30");await ready(page);
  assert.deepEqual(await values(".tau"),["30","30"]);
  assert.equal(await text("#differenceCount"),"7/50");
  await find("#measure").selectOption("peakN");
  assert.match(await text("#gap"),/ N$/);
  await find(".policy").last().selectOption("Continuous");await ready(page);
  assert.deepEqual(await values(".policy"),["Continuous","Continuous"]);
  assert.equal(await text("#differenceCount"),"0/50");
  await find("#measure").selectOption("attempt");
  const box=await find("#magnitudeSlider").boundingBox();
  const point=[box.x+8+(box.width-16)*19/49,box.y+box.height/2];
  if(width===390)await page.touchscreen.tap(...point);
  else await page.mouse.click(...point);
  await ready(page);
  assert.deepEqual(await values(".offset"),["-2.0","2.0"]);
  assert.match(await text("#gap"),/-2$/);
  await find("#lab-language").selectOption(lang==="ja"?"ko":"ja");
  await find("#lab-theme").click();
  assert.deepEqual(await values(".offset"),["-2.0","2.0"]);
  await checkSize();
  const [download]=await Promise.all([page.waitForEvent("download"),find("#pairsCsv").click()]);
  const rows=(await fs.readFile(await download.path(),"utf8")).trim().split(/\r?\n/);
  assert.equal(rows.length,51);
  assert.match(rows[20],/^Continuous,30,2,false,false,-2,Seated,/);
  await find(".peak").first().click();
  const clock=await text("#clock");
  await find("#share").click();
  await page.waitForURL(/frame=/);
  assert.equal(new URL(page.url()).searchParams.get("pair"),"2");
  await page.reload();await ready(page);
  assert.equal(await text("#clock"),clock);
  assert.deepEqual(await values(".offset"),["-2.0","2.0"]);
  assert.equal(await value("#measure"),"attempt");
  assert.equal(await value("#layer"),"Continuous");
  const first=find(".row button").first();
  await first.focus();
  await first.press("End");
  await page.keyboard.press("ArrowRight");
  assert.equal(await find(".row button").nth(100).evaluate(el=>el===document.activeElement),true);
  await find(".row button").nth(49).press("ArrowRight");
  await page.keyboard.press("Enter");await ready(page);
  assert.deepEqual(await values(".offset"),["-0.1","0.1"]);
  await find("#edge").click();await ready(page);
  assert.deepEqual(await values(".offset"),["3.2","3.3"]);
  assert.equal(await find(".row button:disabled").count(),0);
  assert.deepEqual(errors,[]);
  console.log("OK",width,lang,theme,"paired trials, keyboard, CSV, restored view");
  await page.close();
}
(async()=>{
  if(captures)await fs.mkdir(captures,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--enable-unsafe-swiftshader"]});
  try{
    for(const config of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"]])await exercise(browser,...config);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
