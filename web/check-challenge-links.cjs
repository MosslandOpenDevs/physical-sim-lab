// Browser paths between the original challenges and the multi-pose views.
const {launch,mobile}=require("./check-browser.cjs");
const {mkdir}=require("node:fs/promises");
const {join}=require("node:path");
const assert=require("node:assert/strict");
const root=new URL("robots/",process.argv[2]||"http://127.0.0.1:9037/");
const dir=process.argv[3];
const shot=async(page,name,options={})=>{if(dir)await page.screenshot({path:join(dir,name+".png"),...options});};
async function checkSlipBoard(p,width,lang,theme,wait){
  const board=p.locator("#leaderboard");
  const scores=await p.evaluate(()=>fetch("leaderboard.json").then(response=>response.json()));
  const rows=board.locator("tbody tr");
  assert.equal(await rows.count(),scores.results.length);
  assert.equal(await board.getByRole("columnheader").count(),6);
  assert.equal(await rows.first().locator(".stat-label").first().isVisible(),width<=960);
  const [left,right]=await p.locator(".compare .viewport").evaluateAll(list=>list.map(el=>el.getBoundingClientRect().toJSON()));
  assert.ok(Math.abs(left.y-right.y)<1&&left.right<=right.left&&right.right<=width,JSON.stringify([left,right]));
  assert.ok(await board.evaluate(el=>Array.from(el.querySelectorAll("td,a")).every(e=>e.scrollWidth<=e.clientWidth+1)));
  // Replays use the submitted settings and the current preferences, even without storage.
  const other=lang==="ja"?"ko":"ja";
  await p.selectOption("#lab-language",other);
  await p.click("#lab-theme");
  for(const [i,result] of scores.results.entries()){
    const row=rows.nth(i);
    assert.equal(await row.locator(".watch").count(),scores.cases.length);
    for(const trial of result.trials){
      const play=row.locator('.watch[data-course="'+trial.id+'"]');
      const params=new URL(await play.evaluate(el=>el.href)).searchParams;
      assert.equal(params.get("lang"),other);
      assert.equal(params.get("theme"),theme==="light"?"dark":"light");
      assert.equal(params.get("course"),trial.id);
      assert.equal(params.get("replay"),"1");
      assert.deepEqual(JSON.parse(params.get("entry")),result.entry);
      const jump=play.locator("+ .jump-fall");
      if(trial.exit===null||trial.fallTime===null){
        assert.equal(await jump.count(),0);
      }else{
        const at=new URL(await jump.evaluate(el=>el.href)).searchParams;
        params.delete("replay");params.set("ms",String(Math.round(trial.fallTime*1000)));
        assert.deepEqual([...at],[...params]);
        assert.ok((await jump.innerText()).includes(Math.round((trial.fallTime-trial.exit)*1000)+" ms"));
      }
    }
  }
  await p.selectOption("#lab-language",lang);
  await p.click("#lab-theme");
  const reference=scores.results.findIndex(result=>result.id==="ref:1");
  assert.ok(reference>=0);
  if(dir){
    const capture=width>860?board:rows.nth(reference);
    await capture.screenshot({path:join(dir,"g1-board-"+lang+".png")});
  }
  for(const [course,settings,exit,fall,z,margin] of [
    ["slick",["0.06","1.70 m","1.00 m/s"],"4.220","4.250","0.4973","−2.69"],
    ["fast",["0.08","1.70 m","1.15 m/s"],"4.120","4.314","0.4972","−2.84"],
  ]){
    const link=rows.nth(reference).locator('.watch[data-course="'+course+'"] + .jump-fall');
    if(width<500)await link.tap();else await link.press("Enter");
    await wait(fall);
    assert.equal(new URL(p.url()).hash,"#replay");
    assert.equal(await p.innerText("#right-height strong"),z+" m");
    assert.equal(await p.innerText("#right-height b"),margin+" mm");
    assert.equal(await p.inputValue("#course"),course);
    assert.deepEqual(await p.locator("#course-data dd").allTextContents(),settings);
    assert.equal(await p.inputValue("#lab-language"),lang);
    assert.equal(await p.getAttribute("html","data-theme"),theme);
    assert.equal(await p.innerText("#right-metrics dd:nth-of-type(2)"),exit+" s");
    assert.equal(await p.innerText("#right-metrics dd:nth-of-type(4)"),fall+" s");
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(dir&&width<500&&course==="slick"){
      await p.locator(".compare").screenshot({path:join(dir,"g1-run-"+lang+".png")});
    }
    await p.waitForSelector(".watch");
  }
}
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
  const wait=async clock=>p.waitForFunction(t=>document.getElementById("clock")?.textContent.startsWith(t),clock,{timeout:60000});
  if(width>860){
    await p.locator("#time").focus();await p.keyboard.press("End");await wait("8.000");
    assert.equal(await p.innerText("#right-metrics dd:nth-of-type(5)"),"6.12 m");
    await p.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0);});
    if(dir)await p.locator(".compare").screenshot({path:join(dir,"g1-reference-"+lang+".png")});
  }
  await p.click("#after-example");
  await wait("4.320");await p.waitForSelector(".course-card");
  const noFall=({en:"No fall",ko:"낙상 없음",ja:"転倒なし"})[lang];
  assert.equal(await p.innerText("#right-state"),noFall);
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
  assert.equal(await p.innerText("#right-height strong"),"0.4999 m");
  assert.equal(await p.innerText("#right-height b"),"−0.13 mm");
  assert.equal(await p.locator(".height-meter.below").count(),2);
  await p.click("#back-step");await wait("4.500");
  assert.equal(await p.innerText("#right-height strong"),"0.5038 m");
  assert.equal(await p.innerText("#right-height b"),"+3.77 mm");
  assert.equal(await p.innerText("#right-state"),noFall);
  assert.equal(await p.locator(".height-meter.below").count(),1);
  assert.equal(new URL(p.url()).searchParams.get("ms"),"4500");
  await p.click("#next-step");await wait("4.502");
  assert.equal(new URL(p.url()).searchParams.get("ms"),"4502");
  assert.equal(new URL(p.url()).hash,"#replay");
  assert.equal(await p.innerText("#right-state"),({en:"Fell",ko:"낙상",ja:"転倒"})[lang]);
  await p.locator("#time").focus();await p.keyboard.press("ArrowLeft");await wait("4.500");
  assert.equal(new URL(p.url()).searchParams.get("ms"),"4500");
  assert.equal(await p.innerText("#right-metrics dd:nth-of-type(4)"),"—");
  await p.keyboard.press("ArrowRight");await wait("4.502");
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width>860){
    const pair=p.locator(".compare canvas");
    const frames=()=>Promise.all([0,1].map(i=>pair.nth(i).screenshot()));
    const original=await frames();
    await pair.last().press("ArrowLeft");
    const moved=await frames();
    for(const i of [0,1])assert.ok(!original[i].equals(moved[i]));
    await p.click("#home-view");
    await p.check("#shapes");
    const shapes=await frames();
    for(const i of [0,1])assert.ok(!original[i].equals(shapes[i]));
    assert.equal(await p.innerText("#right-height b"),"−0.13 mm");
    await p.uncheck("#shapes");
    assert.equal(await p.innerText("#right-metrics dd:nth-of-type(4)"),"4.502 s");
  }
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
  await checkSlipBoard(p,width,lang,theme,wait);
  if(width===1440){
    await p.route("**/g1/surface.bin.gz",route=>route.abort());
    await p.goto(root+"slip/?case=after&ms=4502");
    await wait("4.502");
    assert.ok(await p.isVisible("#surface-note"));
    assert.ok(await p.isDisabled("#shapes")&&await p.isChecked("#shapes"));
    assert.equal(await p.innerText("#right-height b"),"−0.13 mm");
    assert.equal(await p.innerText("#right-metrics dd:nth-of-type(4)"),"4.502 s");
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
