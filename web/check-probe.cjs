// Optional browser regression check. Use the Playwright setup in docs/insertion.md.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const crypto=require("node:crypto");
const root=(process.argv[2]||"http://127.0.0.1:8997/")+"lab/probe/";
const captures=process.argv[3];
const png=async(page,name,target)=>{
  if(!captures)return;
  const file=path.join(captures,name+".png");
  if(!target)return page.screenshot({path:file,fullPage:true});
  if(target==="top"){
    const bottom=await page.locator(".hint").boundingBox();
    await page.screenshot({path:file,fullPage:true,clip:{x:0,y:0,width:page.viewportSize().width,height:bottom.y-2}});
  }else await page.locator(target).screenshot({path:file});
};
async function exercise(browser,width,lang,theme){
  const p=await browser.newPage({viewport:{width,height:width===1440?1230:920},
    acceptDownloads:true,isMobile:width===390,hasTouch:width===390});
  const errors=[];
  p.on("pageerror",error=>errors.push(error.message));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status());});
  const find=css=>p.locator(css);
  const value=css=>find(css).inputValue();
  const ready=()=>find("#play:enabled").waitFor({timeout:45000});
  const values=selector=>find(selector).evaluateAll(nodes=>nodes.map(n=>n.value));
  const noOverflow=async()=>{
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const positions=await find(".scene").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
    assert.equal(positions[0],positions[1]);
    assert.ok(await find(".key b").evaluateAll(nodes=>nodes.every(n=>n.offsetHeight<32)));
  };
  const click=async selector=>{await find(selector).click();await ready();};
  const download=async selector=>{
    const [file]=await Promise.all([p.waitForEvent("download"),find(selector).click()]);
    return fs.readFile(await file.path());
  };
  const url=root+"?lang="+lang+"&theme="+theme;
  await p.goto(url);await ready();await noOverflow();
  assert.equal(await find("#cells button").count(),289);
  assert.equal(await find("#board tr").count(),7);
  assert.equal(await find("#resolutions button").count(),4);
  assert.equal(await find(".viewport canvas").count(),2);
  assert.deepEqual(await values(".policy"),["Dwell","Sweep"]);
  assert.deepEqual(await find("dd").allInnerTexts(),["25.98 mm","0.369 mm","0.0 N","0.35 mm","-0.597 mm","150.7 N"]);
  assert.deepEqual(await find(".badge").evaluateAll(n=>n.map(e=>e.dataset.held)),["true","false"]);
  assert.match(await find("#countA").innerText(),/141\/289/);
  if(lang!=="en"){
    assert.doesNotMatch(await find("main").innerText(),/hold|Dwell|Lateral|Sensor|time|fit|Straight|Ridge|Offset/i);
  }
  await png(p,"probe-"+lang,"top");
  if(width===1440){
    await png(p,"probe-board","#table");
    await png(p,"probe-overview",".workspace");
    const frame=await find(".scene").first().boundingBox();
    await p.screenshot({path:path.join(captures||require("node:os").tmpdir(),"probe-card.png"),clip:frame});
  }
  await click("#flip");
  assert.equal(await value("#tau"),"25");
  assert.deepEqual(await find(".badge").evaluateAll(n=>n.map(e=>e.dataset.held)),["false","true"]);
  assert.equal(await find("dd").nth(1).innerText(),"-0.009 mm");
  await click('[data-mode="gap"]');
  await png(p,"probe-gap-"+lang,".workspace");
  const figure=await download("#figure");
  assert.equal(figure.readUInt32BE(16),1800);
  assert.equal(figure.readUInt32BE(20),1250);
  if(captures)await fs.writeFile(path.join(captures,"probe-figure-"+lang+".png"),figure);
  await click('[data-mode="arm"]');
  if(width===1440)await png(p,"probe-arm",".workspace");
  await click('[data-mode="cut"]');
  await find(".insert").first().click();
  assert.equal(await find('[data-mode="top"]').getAttribute("aria-pressed"),"true");
  await click('[data-mode="cut"]');
  await click("#inspect");
  assert.equal(await find("#clock").innerText(),"1.864 s");
  await find("#scrub").press("ArrowRight");
  assert.equal(await find("#clock").innerText(),"1.866 s");
  await find("#channel").selectOption("5");
  await find("#speed").selectOption("0.1");
  await find("#play").click();
  await p.waitForFunction(()=>Number(document.getElementById("scrub").value)>965);
  await find("#play").click();
  await find("#scrub").fill("981");
  const frame=await value("#scrub");
  assert.equal(frame,"981");
  if(width===1440){
    await png(p,"probe-window",".workspace");
    const box=await find(".viewport").first().boundingBox();
    await p.mouse.move(box.x+90,box.y+130);await p.mouse.down();
    await p.mouse.move(box.x+132,box.y+144,{steps:4});await p.mouse.up();
  }
  await find("#lab-language").selectOption(lang==="ko"?"ja":"ko");
  await find("#lab-theme").click();
  assert.equal(await value("#scrub"),frame);
  assert.equal(await value("#channel"),"5");
  await click("#share");
  await p.waitForURL(/frame=/);
  const link=new URL(p.url());
  if(width===1440)assert.ok(link.searchParams.has("camera"));
  await p.reload();await ready();await noOverflow();
  assert.equal(await value("#scrub"),frame);
  assert.equal(await value("#speed"),"0.1");
  assert.equal(await find("#inspect").getAttribute("aria-pressed"),"true");
  const json=JSON.parse(await download("#json"));
  assert.equal(json.runs.length,2);
  assert.equal(json.runs[0].window.length,25);
  assert.equal(json.runs[0].trace.length,2001);
  assert.equal(json.runs[1].trace.at(-1).margin,json.runs[1].summary.marginMm);
  assert.equal(json.runs[0].modelHashes.length,3);
  assert.equal(json.runs[0].summary.held,false);
  assert.equal(json.runs[1].summary.held,true);
  const csv=String(await download("#csv")).trim().split(/\r?\n/);
  assert.equal(csv.length,4003);
  const columns=csv[0].split(",");
  assert.ok(csv.every(row=>row.split(",").length===columns.length));
  assert.equal(Number(csv[2001].split(",")[columns.indexOf("depthMm")]),json.runs[0].summary.depthMm);
  assert.equal(Number(csv.at(-1).split(",")[columns.indexOf("marginMm")]),json.runs[1].summary.marginMm);
  await click("#end");
  await click("#resolutions button:last-child");
  assert.equal(await value("#step"),"250");
  assert.deepEqual(await find(".badge").evaluateAll(n=>n.map(e=>e.dataset.held)),["false","false"]);
  await click("#tight");
  assert.equal(await value("#clearance"),"0.25");
  await click("#axial");
  assert.deepEqual(await values(".policy"),["Axial","Sweep"]);
  await click("#next");
  await find("#cells button").first().press("ArrowRight");
  await p.keyboard.press("Enter");await ready();
  assert.equal(await value("#dx"),"-3.5");
  assert.equal(await value("#dy"),"-4");
  const middle=find("#cells button").nth(144);
  if(width===390)await middle.tap();else await middle.click();
  await ready();
  assert.equal(await value("#dx"),"0");
  assert.ok(await find("#trigger").isDisabled());
  assert.ok(await find("#inspect").isDisabled());
  await find("#board tr").last().locator("button").last().click();await ready();
  assert.equal(await find(".policy").last().inputValue(),"Oracle");
  if(width===390)await find("#edit").tap();
  await find("#step").selectOption("500");await ready();
  assert.ok(await find("#trigger").isDisabled());
  await noOverflow();
  if(width===1440){
    const zip=await download("nav a[download]");
    const sha=(await (await p.request.get(root+"data/SHA256SUMS")).text()).split(" ")[0];
    assert.equal(crypto.createHash("sha256").update(zip).digest("hex"),sha);
  }
  assert.deepEqual(errors,[]);
  await p.close();
  console.log("OK",width,lang,theme,"probe, 4 views, timestep, sensing, share and exports");
}
async function degrade(browser){
  const p=await browser.newPage();
  await p.addInitScript(()=>{window.Worker=undefined;
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...rest){
      return name.startsWith("webgl")?null:get.call(this,name,...rest);
    };
  });
  await p.goto(root+"?x=bad&y=11&us=0&view=arm&c=NaN&frame=-1&a=noop");
  await p.waitForSelector("#play:enabled",{timeout:45000});
  assert.equal(await p.locator("#clock").innerText(),"4.000 s");
  assert.ok(await p.locator('[data-mode="top"]').getAttribute("aria-pressed")==="true");
  assert.equal(await p.locator("#step").inputValue(),"2000");
  await p.route("**/fr3-probe.mjb",route=>route.abort());
  await p.reload();
  await p.locator("#note").filter({hasText:/Replay unavailable/}).waitFor();
  assert.equal(await p.locator("#cells button").count(),289);
  assert.equal(await p.locator("dd").first().innerText(),"25.98 mm");
  assert.ok(await p.locator("#json").isDisabled());
  await p.close();
  console.log("OK worker fallback, WebGL fallback, invalid URL, missing model");
}
(async()=>{
  if(captures)await fs.mkdir(captures,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--enable-unsafe-swiftshader"]});
  try{
    for(const options of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"]])await exercise(browser,...options);
    await degrade(browser);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
