// Optional browser regression check. Use the Playwright setup in docs/insertion.md.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const root=(process.argv[2]||"http://127.0.0.1:8997/")+"lab/transfer/";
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
    acceptDownloads:true,...mobile(width===390)});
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
  await find(".bar-pair").first().waitFor();
  assert.equal(await find("#cells button").count(),256);
  assert.equal(await find("#board tr").count(),8);
  assert.equal(await find(".read").count(),500);
  assert.equal(await find("#field .a").count(),21);
  assert.equal(await find("#channel option").count(),21);
  assert.equal(await find(".bar-pair").count(),12);
  assert.equal(await find("#aim .seed").count(),6);
  assert.equal(await find("#step").inputValue(),"250");
  assert.equal(await find("#trigger").isEnabled(),true);
  assert.deepEqual(await values(".policy"),["Fusion","FusionMix"]);
  await png(p,"transfer-"+lang,"top");
  await png(p,"transfer-counts-"+lang,"#generalization");
  await click("#trigger");
  assert.equal(await find("#clock").innerText(),"1.880 s");
  await click('[data-inputs="Joints"]');
  assert.equal(await find("#field .a").count(),15);
  assert.equal(await find("#field .b").count(),15);
  assert.deepEqual(await values(".policy"),["Joints","JointsMix"]);
  const cell=find(".read").nth(193);
  if(width===390)await cell.tap();else await cell.click();
  assert.equal(await find("#clock").innerText(),"2.060 s");
  assert.equal(await value("#channel"),"8");
  assert.equal(await find("#inspect").getAttribute("aria-pressed"),"true");
  assert.equal(await cell.getAttribute("aria-pressed"),"true");
  assert.match(await find("#sensor-value").innerText(),/Δq2 · 2.060 s/);
  await noOverflow();
  await png(p,"transfer-inputs-"+lang,"#observations");
  if(width===1440)await png(p,"transfer-field","#field");
  await cell.press("ArrowRight");
  await p.keyboard.press("Enter");
  assert.equal(await find("#clock").innerText(),"2.070 s");
  await cell.click();
  await find("#speed").selectOption("0.25");
  await click('[data-mode="gap"]');
  await click('[data-mode="cut"]');
  const figure=await download("#figure");
  assert.equal(figure.readUInt32BE(16),1800);
  assert.equal(figure.readUInt32BE(20),1250);
  if(captures)await fs.writeFile(path.join(captures,"transfer-figure-"+lang+".png"),figure);
  await click("#share");
  await p.waitForURL(/frame=1030/);
  const urlCopy=new URL(p.url());
  assert.equal(urlCopy.searchParams.get("lang"),lang);
  assert.equal(urlCopy.searchParams.get("theme"),theme);
  assert.equal(urlCopy.searchParams.get("a"),"Joints");
  assert.equal(urlCopy.searchParams.get("x"),"3.75");
  assert.equal(urlCopy.searchParams.get("us"),"250");
  await p.reload();await ready();await noOverflow();
  assert.equal(await find("#clock").innerText(),"2.060 s");
  assert.equal(await value("#speed"),"0.25");
  assert.equal(await value("#channel"),"8");
  assert.equal(await find(".highlight").getAttribute("aria-pressed"),"true");
  assert.equal(await find("#inspect").getAttribute("aria-pressed"),"true");
  const json=JSON.parse(await download("#json"));
  assert.equal(json.study,"timed-probe-v1");
  assert.equal(json.windowChannels.length,20);
  assert.equal(json.runs.length,2);
  assert.equal(json.sensingStartSeconds,1.88);
  assert.equal(json.triggerN,undefined);
  assert.equal(json.solverStepUs,250);
  assert.deepEqual(json.runs[0].window,json.runs[1].window);
  for(const r of json.runs){
    assert.equal(r.modelHashes.length,3);
    assert.equal(r.predictions.length,3);
    assert.equal(r.trace.length,2001);
    assert.equal(r.window.length,25);
    assert.equal(r.window[0].length,20);
    assert.equal(r.trace.slice(1900).every(x=>x.seated),r.summary.held);
    for(const [i,row] of r.window.entries()){
      const sample=r.trace[940+5*i];
      assert.deepEqual(row,sample.wrench.concat(sample.joints));
    }
  }
  const csv=String(await download("#csv")).trim().split(/\r?\n/);
  const header=csv[0].split(",");
  assert.equal(csv.length,4003);
  assert.equal(header.length,47);
  assert.ok(csv.every(row=>row.split(",").length===header.length));
  assert.ok(header.includes("error2_mrad"));
  assert.equal(Number(csv[1031].split(",")[header.indexOf("error2_mrad")]),json.runs[0].window[18][7]);
  assert.equal(Number(csv.at(-1).split(",")[header.indexOf("velocity7_rad_s")]),json.runs[1].trace.at(-1).joints[13]);
  const bothSteps=find('.bar-pair[data-us="250"][data-input="Fusion"]');
  assert.deepEqual(await bothSteps.locator("b").allInnerTexts(),["6","512"]);
  const barSizes=await find(".bar-pair b").evaluateAll(items=>items.map(x=>[x.clientWidth,x.scrollWidth,x.clientHeight]));
  for(const [box,content,height] of barSizes){assert.ok(content<=box+1);assert.ok(height<27);}
  await click("#end");
  await click('.bar-pair[data-us="2000"][data-input="Fusion"]');
  assert.equal(await value("#step"),"2000");
  assert.deepEqual(await values(".policy"),["Fusion","FusionMix"]);
  assert.equal(await value("#dx"),"3.75");
  assert.equal(await value("#dy"),"-0.25");
  assert.deepEqual(await find(".badge").evaluateAll(items=>items.map(x=>x.dataset.held)),["true","true"]);
  await click("#resolutions button:last-child");
  assert.equal(await value("#step"),"250");
  assert.deepEqual(await find(".badge").evaluateAll(items=>items.map(x=>x.dataset.held)),["false","true"]);
  await click('[data-inputs="Wrench"]');
  assert.equal(await find("#field .a").count(),7);
  assert.equal(await find("#field .b").count(),7);
  await find(".policy").last().selectOption("Oracle");await ready();
  assert.equal(await find("#field .b").count(),1);
  assert.equal(await find("#aim .seed").count(),3);
  await find(".policy").first().selectOption("Repeat");await ready();
  assert.equal(await find("#field .a").count(),1);
  assert.equal(await find("#aim .seed").count(),0);
  if(width===390)await click("#edit");
  await click("#flip");
  assert.equal(await value("#tau"),"23");
  await find("#clearance").selectOption("0.375");await ready();
  await find("#cells button").first().press("ArrowDown");
  await p.keyboard.press("Enter");await ready();
  assert.equal(await value("#dx"),"-3.75");
  assert.equal(await value("#dy"),"-3.25");
  if(width===390){
    await find("#cells button").nth(238).tap();await ready();
    assert.equal(await value("#dx"),"3.25");
    assert.equal(await value("#dy"),"3.25");
  }
  await find("#lab-language").selectOption(lang==="ko"?"ja":"ko");
  await find("#lab-theme").click();
  await noOverflow();
  assert.equal(await value("#clearance"),"0.375");
  assert.deepEqual(await values(".policy"),["Repeat","Oracle"]);
  assert.deepEqual(errors,[]);
  await p.close();
  console.log("OK",width,lang,theme,"20 channels, synchronized clock, controls, 4 settings, 4 steps, comparison and exports");
}

async function degrade(browser){
  const p=await browser.newPage();
  await p.addInitScript(()=>{window.Worker=undefined;
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){
      return name.startsWith("webgl")?null:get.call(this,name,...args);
    };
  });
  await p.goto(root+"?x=bad&y=0&us=1&view=arm&c=NaN&frame=-1&a=Dwell");
  await p.waitForSelector("#play:enabled",{timeout:45000});
  assert.equal(await p.locator("#clock").innerText(),"4.000 s");
  assert.equal(await p.locator('[data-mode="top"]').getAttribute("aria-pressed"),"true");
  assert.equal(await p.locator("#step").inputValue(),"250");
  assert.equal(await p.locator("#dx").inputValue(),"3.75");
  await p.route("**/fr3-probe.mjb",route=>route.abort());
  await p.reload();
  await p.locator("#note").filter({hasText:/Replay unavailable/}).waitFor();
  assert.equal(await p.locator("#cells button").count(),256);
  assert.equal(await p.locator("#board tr").count(),8);
  assert.equal(await p.locator(".read").count(),0);
  assert.ok(await p.locator("#json").isDisabled());
  await p.unroute("**/fr3-probe.mjb");
  await p.route("**/slices/*.csv",route=>route.abort());
  await p.reload();
  await p.locator("#note").filter({hasText:/Trial table unavailable/}).waitFor();
  assert.equal(await p.locator("#cells button").count(),0);
  assert.ok(await p.locator("#csv").isDisabled());
  assert.ok(await p.locator('a[href="data/fr3-transfer.zip"]').first().isVisible());
  await p.close();
  console.log("OK worker fallback, no WebGL, malformed URL, missing model, missing table");
}
(async()=>{
  if(captures)await fs.mkdir(captures,{recursive:true});
  const browser=await launch();
  try{
    for(const options of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"]])await exercise(browser,...options);
    await degrade(browser);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
