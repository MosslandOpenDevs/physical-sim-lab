// Optional browser check. See docs/insertion.md for setup and artifact paths.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const base=process.argv[2]||"http://127.0.0.1:8995/";
const output=process.argv[3];
const ready=page=>page.locator("#play:enabled").waitFor({timeout:35000});
const capture=async (page,name,options={})=>{
  if(output) await page.screenshot({path:path.join(output,name+".png"),...options});
};
async function checkSplits(browser,width,height,lang){
  const page=await browser.newPage({viewport:{width,height},...mobile(width<1000),reducedMotion:"reduce"});
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  await page.route("**/fr3-socket.mjb",async r=>{await gate;await r.fallback()});
  await page.goto(base+"lab/?lang="+lang,{waitUntil:"domcontentloaded"});
  await page.locator(".row button").first().waitFor({timeout:8000});
  const size=()=>page.evaluate(()=>[document.documentElement.scrollHeight,document.querySelector("#splits").offsetHeight,document.documentElement.scrollWidth]);
  const before=await size();
  release();
  await ready(page);
  assert.deepEqual(await size(),before,"Height after loading at "+width);
  assert.equal(before[2],width);
  assert.equal(await page.locator(".viewport canvas").count(),2);
  assert.equal(await page.locator("html").getAttribute("lang"),lang);
  await page.locator("#sync").selectOption("peak");
  for(const [key,ms,gap] of [["contact",2434,"0.826"],["gap",2436,"1.030"],["depth",3170,"23.424"]]){
    const button=page.locator("#split-"+key);
    if(width<1000)await button.tap();
    else await button.press("Enter");
    const stamp=t=>(t/1000).toFixed(3)+" s";
    const time=()=>page.locator("#clock").textContent();
    assert.equal(await time(),stamp(ms));
    assert.equal(await page.locator("#signal").inputValue(),key==="contact"?"load":"depth");
    assert.equal(await page.locator("#sync").inputValue(),"elapsed");
    assert.equal(await page.locator("#span").inputValue(),"40");
    assert.equal(await page.locator("#splitValue").textContent(),"|Δx| "+gap+" mm");
    await page.locator("#splitBack").click();
    assert.equal(await time(),stamp(ms-2));
    await page.locator("#splitNext").click();
    assert.equal(await time(),stamp(ms));
  }
  const rails=page.locator(".inspect");
  assert.equal(await rails.count(),2);
  assert.equal(await rails.first().getAttribute("aria-valuetext"),"3.170 s, 24.00 mm, 14.9 N");
  assert.equal(await rails.last().getAttribute("aria-valuetext"),"3.170 s, 0.58 mm, 150.8 N");
  if(width<1000)await rails.last().tap({position:{x:22,y:40}});
  else await rails.last().press("ArrowLeft");
  const position=await rails.first().inputValue();
  assert.ok(Number(position)<1585);
  assert.equal(await rails.last().inputValue(),position);
  assert.equal(await page.locator("#scrub").inputValue(),position);
  assert.deepEqual(await size(),before);
  const offsets=()=>page.locator(".offset").evaluateAll(inputs=>inputs.map(input=>input.value));
  const initial=await offsets();
  await page.locator("#focusOpen").click();
  assert.equal(await rails.first().inputValue(),position);
  const inView=async()=>assert.ok(await page.locator("#focusView").evaluate(dialog=>{
    const nodes=dialog.querySelectorAll(".viewport canvas,.rail,.anchors button,#split-contact,#split-depth,#focusClose,#loadGap");
    return nodes.length===12&&Array.from(nodes).every(node=>{
      const r=node.getBoundingClientRect();
      return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;
    });
  }));
  await inView();
  const activate=async selector=>{
    const control=page.locator(selector);
    if(width<1000)await control.tap();else await control.press("Enter");
  };
  await activate("#overToggle");
  const intervals=page.locator("#overList");
  assert.equal(await page.locator("#overDuration").inputValue(),"100");
  assert.ok(await page.locator("#overPanel").evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight&&el.scrollWidth<=el.clientWidth));
  assert.ok((await intervals.locator("option").first().textContent()).includes(({en:"Brief",ja:"短時間",ko:"순간"})[lang]));
  assert.deepEqual((await intervals.locator("option").allTextContents()).map(v=>v.split(" · ").at(-1)),["52 ms","1636 ms"]);
  assert.equal(await rails.first().inputValue(),"1208");
  for(const [key,ms,load] of [["Before",2364,"139.728"],["Start",2366,"140.011"],["Peak",2416,"146.491"],["Recovery",2418,"65.416"],["Divergence",2434,"0.000"]]){
    await activate("#over"+key);
    assert.equal(await rails.first().inputValue(),String(ms/2));
    assert.equal(await rails.last().inputValue(),String(ms/2));
    assert.ok((await rails.first().getAttribute("aria-valuetext")).endsWith(load+" N"));
    assert.equal(await page.locator("#over"+key).getAttribute("aria-current"),"true");
  }
  assert.equal(await page.locator("#overDelta").textContent(),"|Δx| 0.826 mm");
  assert.ok((await rails.last().getAttribute("aria-valuetext")).endsWith("148.683 N"));
  const totals=page.locator(".excess");
  for(const [i,total,index] of [[0,"0.173","1201"],[1,"22.916","1670"]]){
    const button=totals.nth(i);
    assert.ok((await button.innerText()).includes(total+" N·s"));
    if(width<1000)await button.tap();else await button.press("Enter");
    assert.equal(await button.getAttribute("aria-current"),"true");
    assert.equal(await rails.first().inputValue(),index);
    assert.equal(await rails.last().inputValue(),index);
    assert.equal(await intervals.evaluate(el=>el.selectedIndex),i);
  }
  await intervals.selectOption({index:1});
  assert.ok(await page.locator("#overRecovery").isHidden());
  assert.equal(await rails.last().inputValue(),"1183");
  await activate("#overEnd");
  assert.equal(await rails.first().inputValue(),"2000");
  assert.equal(await rails.last().inputValue(),"2000");
  await activate("#overStart");
  assert.equal(await rails.first().inputValue(),"1183");
  await page.locator("#overDuration").selectOption("20");
  assert.equal(await intervals.evaluate(el=>el.selectedIndex),1);
  assert.equal(await rails.first().inputValue(),"1183");
  assert.ok((await intervals.locator("option").first().textContent()).includes(({en:"Sustained",ja:"継続",ko:"지속"})[lang]));
  if(width===390){
    await page.reload();
    await ready(page);
    await page.locator("#overPanel").waitFor({timeout:5000});
    assert.equal(await intervals.evaluate(el=>el.selectedIndex),1);
    assert.equal(await rails.first().inputValue(),"1183");
    assert.equal(await page.locator("#overDuration").inputValue(),"20");
    assert.ok(await page.locator("#overRecovery").isHidden());
  }
  await page.locator("#overLimit").selectOption("20");
  assert.match(await totals.first().innerText(),/45\.316 N·s.*796 ms.*29/s);
  assert.match(await totals.last().innerText(),/254\.118 N·s.*2138 ms.*0/s);
  assert.ok(await totals.evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth)));
  await page.locator("#overLimit").selectOption("200");
  assert.ok(await totals.first().isDisabled());
  assert.ok(await totals.last().isDisabled());
  assert.ok(await intervals.isDisabled());
  assert.ok(await page.locator("#overPeak").isDisabled());
  await activate("#overToggle");
  const gapButton=page.locator("#loadGap");
  if(width<1000)await gapButton.tap();else await gapButton.press("Enter");
  assert.equal(await gapButton.getAttribute("aria-current"),"true");
  assert.equal(await page.locator("#signal").inputValue(),"load");
  assert.equal(await page.locator("#span").inputValue(),"40");
  assert.equal(await rails.first().getAttribute("aria-valuetext"),"2.490 s, 9.34 mm, 0.0 N");
  assert.equal(await rails.last().getAttribute("aria-valuetext"),"2.490 s, 0.62 mm, 153.7 N");
  assert.match(await page.locator("#splitValue").textContent(),/153\.7 N$/);
  await page.locator("#splitNext").click();
  assert.equal(await gapButton.getAttribute("aria-current"),"false");
  const anchors=page.locator(".anchors button");
  for(const [i,time,a,b] of [
    [0,"1.864","21.4","21.4"],[1,"2.416","146.5","146.5"],
    [2,"1.864","21.4","21.4"],[3,"4.000","16.0","160.1"]
  ]){
    const button=anchors.nth(i);
    if(width<1000)await button.tap();else await button.press("Enter");
    assert.equal(await button.getAttribute("aria-current"),"true");
    assert.equal(await page.locator("#signal").inputValue(),"load");
    assert.equal(await page.locator("#sync").inputValue(),"elapsed");
    assert.equal(await page.locator("#span").inputValue(),"40");
    assert.equal(await page.locator("#clock").textContent(),time+" s");
    for(const [j,load] of [a,b].entries()){
      const values=(await rails.nth(j).getAttribute("aria-valuetext")).split(", ");
      assert.deepEqual([values[0],values[2]],[time+" s",load+" N"]);
    }
  }
  await page.locator("#splitBack").click();
  assert.equal(await anchors.last().getAttribute("aria-current"),"false");
  if(width===390){
    await page.locator("#split-contact").tap();
    await page.setViewportSize({width:height,height:width});
    await inView();
    assert.equal(await rails.first().inputValue(),"1217");
    await page.locator("#split-depth").tap();
    await page.setViewportSize({width,height});
    await inView();
    await page.locator("#focusClose").tap();
  }else{
    await page.locator("#split-depth").click();
    await page.keyboard.press("Escape");
  }
  await page.waitForFunction(()=>!document.querySelector("#focusView #compare"));
  assert.equal(await rails.first().inputValue(),"1585");
  assert.deepEqual(await offsets(),initial);
  assert.equal(await page.evaluate(()=>document.activeElement.id),"focusOpen");
  console.log(width,lang,"split frames verified, height",before[0]);
  await page.close();
}
async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:width===1440?1100:860},
    ...mobile(width===390),acceptDownloads:true});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const find=selector=>page.locator(selector);
  const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const start=Date.now();
  await page.goto(base+"lab/?lang=en");
  await ready(page);
  console.log(width,"px, ready after",Date.now()-start,"ms");
  await noOverflow();
  assert.equal(await find(".row button").count(),303);
  assert.equal(await find(".viewport canvas").count(),2);
  assert.deepEqual(await find("dd").allTextContents(),["24.80 mm","2.329 mm","16.0 N","0.54 mm","3.186 mm","160.1 N"]);
  if(output&&width===1440){
    const boxes=await find(".stage").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    const [a,b]=boxes;
    await capture(page,"boundary",{clip:{x:a.x,y:a.y,width:b.right-a.x,height:a.height}});
    await capture(page,"microscope",{clip:b});
    // Capture neutral thumbnails from the rendered scene, without baked-in UI text.
    const hide=await page.addStyleTag({content:".stage span{visibility:hidden}"});
    await capture(page,"pair",{clip:{x:a.x,y:a.y,width:b.right-a.x,height:a.height}});
    await capture(page,"preview-a",{clip:a});
    await capture(page,"preview-b",{clip:b});
    await hide.evaluate(el=>el.remove());
    const box=await find("#map").boundingBox();
    await capture(page,"fr3-lab",{clip:{x:0,y:0,width,height:box.y-4}});
  }
  if(width===390) await capture(page,"fr3-phone",{fullPage:true});
  await page.keyboard.press("ArrowLeft");
  assert.equal(await find("#clock").innerText(),"3.998 s");
  await page.keyboard.press("Shift+ArrowLeft");
  assert.equal(await find("#clock").innerText(),"3.898 s");
  await find("#trade").click();await ready(page);
  assert.deepEqual(await find(".peak").allTextContents(),["Peak · 21.4 N","Peak · 56.1 N"]);
  await find("#zoom").click();
  assert.equal(await find(".row button").count(),33);
  const cell=find(".row button[tabindex='0']");
  await cell.focus();await page.keyboard.press("ArrowRight");await page.keyboard.press("Enter");
  await ready(page);
  assert.equal(await find(".offset").last().inputValue(),"2.2");
  await find("#retry").click();await ready(page);
  assert.match(await find(".result").last().innerText(),/Seated/);
  await find(".peak").last().click();
  const box=await find(".viewport").first().boundingBox();
  if(width===1440){
    await page.mouse.move(box.x+200,box.y+100);
    await page.mouse.down();await page.mouse.move(box.x+240,box.y+117,{steps:5});await page.mouse.up();
  }
  await find("#cut").click();
  await find("#share").click();
  await page.waitForURL(/frame=/);
  if(width===1440) assert.ok(new URL(page.url()).searchParams.has("camera"));
  const clock=await find("#clock").innerText();
  await page.reload();await ready(page);
  assert.equal(await find("#clock").innerText(),clock);
  assert.equal(await find("#cut").getAttribute("aria-pressed"),"false");
  for(const action of ["export","figure"]){
    const [file]=await Promise.all([page.waitForEvent("download"),find("#"+action).click()]);
    if(action==="export"){
      const obj=JSON.parse(await fs.readFile(await file.path(),"utf8"));
      assert.equal(obj.runs[1].trace.length,2001);
      const peak=obj.runs[1].trace.find(sample=>sample.load===obj.runs[1].summary.peak);
      assert.ok(peak.point.every(Number.isFinite));
      assert.equal(obj.runs[1].summary.seated,true);
    }else assert.equal((await fs.readFile(await file.path())).readUInt32BE(16),1800);
  }
  await page.goto(base+"lab/?study=policy");
  await ready(page);await noOverflow();
  assert.equal(await find(".band button").count(),150);
  assert.deepEqual(await find("dd").allTextContents(),["0.72 mm","3.113 mm","158.1 N","25.98 mm","0.245 mm","0.0 N"]);
  if(width===1440)await capture(page,"fr3-policy",{fullPage:true});
  await find("#trade").click();await ready(page);
  assert.equal(await find(".decision").last().innerText(),"No trigger");
  await find("#retry").click();await ready(page);
  await find("#share").click();await page.waitForURL(/frame=/);
  await page.reload();await ready(page);
  assert.equal(await find("#bias").inputValue(),"0.75");
  await find(".band button").first().click();await ready(page);
  assert.equal(await find("#shift").inputValue(),"-6.85");
  await page.goto(base+"lab/?study=stress");await ready(page);await noOverflow();
  assert.equal(await find("#matrix button").count(),355);
  assert.deepEqual(await find(".result").allTextContents(),["Final · Seated","Final · Outside tolerance"]);
  assert.equal(await find("#tiltDeg").inputValue(),"-4");
  if(width===1440)await capture(page,"fr3-stress",{fullPage:true});
  await find("#edge").click();await ready(page);
  assert.deepEqual(await find(".result").allTextContents(),["Final · Blocked","Final · Seated"]);
  await find("#metric").selectOption("impulseNs");
  await find("#matrix button").first().click();await ready(page);
  assert.equal(await find("#offset").inputValue(),"-6.85");
  await find("#friction").selectOption("0.15");await ready(page);
  await find("#share").click();await page.waitForURL(/frame=/);await page.reload();await ready(page);
  assert.equal(await find("#metric").inputValue(),"impulseNs");
  assert.equal(await find("#friction").inputValue(),"0.15");
  assert.equal(await find("#tiltDeg").inputValue(),"-4");
  await find("#trade").click();await ready(page);
  if(width===1440){
    await page.goto(base+"lab/?a=0&b=7&bt=15&ac=bad&frame=-1&camera=1,2");
    await ready(page);
    assert.equal(await find(".first").first().isDisabled(),true);
    assert.equal(await find(".first").first().innerText(),"No contact");
    assert.equal(await find(".offset").last().inputValue(),"3.3");
    assert.equal(await find("#clock").innerText(),"4.000 s");
    await page.route("**/fr3-socket.mjb",r=>r.abort());
    await page.reload();await find("#note").filter({hasText:"Unable"}).waitFor();
    assert.equal(await find(".row button").count(),303);
    assert.match(await find("dd").first().innerText(),/25.97/);
    assert.ok(await find("#export").isDisabled());
  }
  await page.unroute("**/fr3-socket.mjb");
  await page.goto(base+"lab/?study=stress&replicas=1");
  await ready(page);await noOverflow();
  assert.equal(await find(".votes div").count(),6);
  assert.equal(await find(".replication tbody tr").count(),5);
  await find(".policy").last().selectOption("Flow 37");
  await ready(page);
  await find("#share").click();await page.waitForURL(/frame=/);
  await page.reload();await ready(page);
  assert.equal(await find(".policy").last().inputValue(),"Flow 37");
  await page.goto(base+"lab/data/");
  await find("#files article").first().waitFor();await noOverflow();
  assert.equal(await find("#total").innerText(),"16,605");
  assert.equal(await find("#files article").count(),17);
  if(width===1440){
    await capture(page,"fr3-data");
    const [bundle]=await Promise.all([page.waitForEvent("download"),find("#download").click()]);
    const digest=require("node:crypto").createHash("sha256").update(await fs.readFile(await bundle.path())).digest("hex");
    const expected=await (await page.request.get(base+"lab/data/SHA256SUMS")).text();
    assert.equal(digest,expected.split(" ")[0]);
  }
  await find("#filters button").last().click();
  assert.equal(await find("#files article").count(),5);
  await find("#files summary").first().click();
  await noOverflow();
  await page.goto(base+"explore/");
  await find("#cards article").first().waitFor({state:"attached"});
  assert.equal(await find("#cards article").count(),45);
  await noOverflow();
  await page.evaluate(async()=>{
    for(const img of document.images){
      img.loading="eager";
      try{await img.decode();}
      catch{throw new Error("Cannot decode "+img.src);}
    }
  });
  await capture(page,"catalog-"+width);
  await find("#filters button").last().click();
  assert.equal(await find("#cards article").count(),5);
  assert.equal(await find("#cards article dl").count(),5);
  await noOverflow();
  if(width===1440)await capture(page,"fr3-challenges",{fullPage:true});
  await find("#catalog input").fill("Go2");
  assert.equal(await find("#cards article").count(),2);
  await page.reload();await find("#cards article").first().waitFor();
  assert.equal(await find("#cards article").count(),2);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  if(output) await fs.mkdir(output,{recursive:true});
  const browser=await launch();
  try{
    for(const args of [[1440,900,"en"],[820,1180,"ja"],[390,844,"ko"]])await checkSplits(browser,...args);
    for(const width of [1440,390,768])await check(browser,width);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
