// Optional browser check. See docs/insertion.md for setup and artifact paths.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const base=process.argv[2]||"http://127.0.0.1:8995/";
const output=process.argv[3];
const ready=page=>page.locator("#play:enabled").waitFor({timeout:35000});
const capture=async (page,name,options={})=>{
  if(output) await page.screenshot({path:path.join(output,name+".png"),...options});
};
async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:width===1440?1100:860},
    isMobile:width===390,hasTouch:width===390,acceptDownloads:true});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const find=selector=>page.locator(selector);
  const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const start=Date.now();
  await page.goto(base+"lab/");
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
    const [bundle]=await Promise.all([page.waitForEvent("download"),find(".primary").click()]);
    const digest=require("node:crypto").createHash("sha256").update(await fs.readFile(await bundle.path())).digest("hex");
    const expected=await (await page.request.get(base+"lab/data/SHA256SUMS")).text();
    assert.equal(digest,expected.split(" ")[0]);
  }
  await find("#filters button").last().click();
  assert.equal(await find("#files article").count(),5);
  await find("#files summary").first().click();
  await noOverflow();
  await page.goto(base+"explore/");
  await find("#cards a").first().waitFor();
  assert.equal(await find("#cards a").count(),32);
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
  assert.equal(await find("#cards article").count(),4);
  assert.equal(await find("#cards article dl").count(),4);
  await noOverflow();
  if(width===1440)await capture(page,"fr3-challenges",{fullPage:true});
  await find("input").fill("Go2");
  assert.equal(await find("#cards article").count(),1);
  await page.reload();await find("#cards a").first().waitFor();
  assert.equal(await find("#cards article").count(),1);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  if(output) await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--enable-unsafe-swiftshader"]});
  try{
    for(const width of [1440,390,768])await check(browser,width);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
