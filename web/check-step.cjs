// Interactive regression and real captures. See docs/display.md.
const {launch,mobile}=require("./check-browser.cjs");
const fs=require("node:fs/promises");
const assert=require("node:assert/strict");
const path=require("node:path");
const root=(process.argv[2]||"http://127.0.0.1:8997/")+"lab/step/";
const output=process.argv[3];
const checks=[];
async function visit(browser,width,lang,theme){
  const page=await browser.newPage({viewport:{width,height:1160},...mobile(width===390),acceptDownloads:true});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status());});
  const $=s=>page.locator(s);
  const value=k=>$("#"+k).inputValue();
  const set=(k,v)=>$("#"+k).selectOption(String(v));
  const click=async selector=>{
    const node=typeof selector==="string"?$(selector):selector;
    if(width===390)await node.tap();else await node.click();
  };
  const status=()=>$("#state").getAttribute("data-state");
  const ready=async()=>{
    await $("#play:enabled").waitFor({timeout:45000});
    assert.equal(await status(),"ready",await $("#state").innerText());
  };
  const measure=async()=>{
    assert.deepEqual(await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,
      document.documentElement.lang,document.documentElement.dataset.theme]),[width,width,lang,theme]);
    assert.ok(await page.evaluate(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)));
  };
  const download=async id=>{
    const [event]=await Promise.all([page.waitForEvent("download"),click("#"+id)]);
    assert.equal(await event.failure(),null);
    return fs.readFile(await event.path());
  };
  const write=async(name,blob)=>{if(output)await fs.writeFile(path.join(output,name),blob);};
  const shot=async(name,start,end)=>{
    if(!output)return;
    const y=async node=>await $(node).first().evaluate(el=>Math.round(el.getBoundingClientRect().top+scrollY));
    const top=start?Math.max(0,await y(start)-14):0;
    await page.screenshot({path:path.join(output,"fr3-"+name+"-"+lang+".png"),
      fullPage:true,clip:{x:0,y:top,width,height:(await y(end))-top-7}});
  };
  const range=async(id,v)=>{
    await $("#"+id).evaluate((n,value)=>{n.value=value;n.dispatchEvent(new Event("input",{bubbles:true}));},v);
  };
  try{
    await page.goto(root+"?lang="+lang+"&theme="+theme);
    await ready();await measure();await page.waitForTimeout(300);
    assert.deepEqual(await $(".depth").allInnerTexts(),["0.31 mm","25.98 mm"]);
    assert.deepEqual(await $("#counts b").allInnerTexts(),["447","30","144","403"]);
    assert.deepEqual(await $("#legend b").allInnerTexts(),["169","8","34","45"]);
    assert.equal(await $(".robot canvas").count(),2);
    assert.equal(await $("#matrix button").count(),17);
    assert.equal(await $("#runtime tbody tr").count(),6);
    await shot("step",null,width===390?"#grid":".sectionline");
    await shot("action",".sectionline","#results");
    await shot("cross","#boundary","#sensitivity");
    const png=await download("figure");
    assert.equal(png.readUInt32BE(16),1920);
    assert.equal(png.readUInt32BE(20),1460);
    assert.ok(png.length>85000);
    await write("fr3-step-figure-"+lang+".png",png);
    const heading=await $("h1").innerText();
    await set("lab-language",lang==="ko"?"ja":"ko");await click("#lab-theme");
    assert.notEqual(await $("h1").innerText(),heading);
    await set("lab-language",lang);await click("#lab-theme");
    assert.equal(await $("h1").innerText(),heading);
    assert.equal(await value("scrub"),"2000");
    await measure();
    await click("#play");
    await page.waitForFunction(()=>{const i=+document.querySelector("#scrub").value;return i>5&&i<1980});
    await click("#play");
    await click("#probe");assert.equal(await value("scrub"),"940");
    await click("#decision");assert.equal(await value("sample"),"24");
    await click("#zoom");assert.equal(await $("#scrub").getAttribute("min"),"924");
    await range("sample",19);assert.equal(await value("scrub"),"1035");
    await click("#insert");assert.equal(await value("scrub"),"1230");
    assert.equal(await $("#scrub").getAttribute("min"),"0");
    await click("#peakA");assert.ok(Number(await value("scrub"))>=1200);
    await click("#peakB");assert.ok(Number(await value("scrub"))<=1060);
    await set("metric","margin");await set("view","section");
    assert.equal(await $(".section:visible").count(),2);
    await set("view","arm");await ready();
    assert.equal(await $(".robot:visible").count(),2);
    if(width===1440){
      const box=await $(".robot").first().boundingBox();
      await page.mouse.move(box.x+90,box.y+70);await page.mouse.down();
      await page.mouse.move(box.x+150,box.y+75,{steps:5});await page.mouse.up();
      await page.waitForFunction(()=>new URL(location.href).searchParams.has("camera"));
      await click("#home");
      assert.equal(new URL(page.url()).searchParams.has("camera"),false);
    }
    await click("#frozen");await ready();
    assert.equal(await $(".scenario").last().inputValue(),"frozen");
    assert.equal(await $(".policy").first().inputValue(),"Regressor");
    await click("#decision");await set("channel",0);await set("speed",.25);
    await range("sample",23);await click("#zoom");
    await shot("freeze",".sectionline","#results");
    assert.equal(await value("scrub"),"1055");
    const original=new URL(page.url());
    await page.reload();await ready();await measure();
    for(const key of ["x","y","c","t","a","b","ra","rb","sa","sb","zoom","channel","frame","theme","lang","speed"]){
      assert.equal(new URL(page.url()).searchParams.get(key),original.searchParams.get(key),key);
    }
    const json=await download("json"),csv=await download("csv");
    const bundle=JSON.parse(json);
    assert.equal(bundle.matched,true);assert.equal(bundle.gridIndex,592);
    assert.equal(bundle.entries[0].trace.length,2001);
    assert.deepEqual(bundle.entries[0].samples,bundle.entries[1].samples);
    assert.notDeepEqual(bundle.entries[0].received,bundle.entries[1].received);
    const {verify}=await import("./verify-fr3-step.js");
    const audit=await verify(bundle,csv);checks.push(audit);
    if(width===1440){
      await write("fr3-step.json",json);await write("fr3-step.csv",csv);
    }
    await click("#passes");await ready();
    await range("iteration",4);assert.equal(await value("iteration"),"4");
    await set("align","tip");await range("iteration",300);
    assert.equal(await value("scrub"),"1450");
    await click("#next");await ready();
    const prev=await value("x");
    if(prev!=="3.6")await $("#map").press("ArrowRight");else await $("#map").press("ArrowLeft");
    await ready();assert.notEqual(await value("x"),prev);
    await $("#map").click({position:{x:34,y:12}});await ready();
    assert.equal(await value("x"),"-3.6");assert.equal(await value("y"),"3.6");
    await set("c",.7);await set("t",24);await ready();
    await $(".policy").first().selectOption("Oracle");await ready();
    assert.equal(await $(".seed").first().isEnabled(),false);
    await $(".scenario").first().selectOption("frozen");await ready();
    assert.equal(await $(".outcome").first().getAttribute("data-held"),"true");
    await set("summary","coarse");await click($("#matrix tbody tr").nth(1).locator("button").nth(2));await ready();
    assert.equal(await $(".seed").last().inputValue(),"37");
    assert.equal(await $(".scenario").last().inputValue(),"coarse");
    for(const id of ["simple","direction","integrator"]){
      await click("#"+id);await ready();
      const labels=await $(".outcome").allInnerTexts();
      assert.notEqual(labels[0],labels[1]);await measure();
    }
    assert.equal(await $("#case option").count(),7);
    await set("case",6);await range("at",81);await click("#first");
    assert.equal(await value("at"),"0");
    await click("#loadCase");await ready();
    assert.equal(await value("scrub"),"1900");assert.equal(await value("view"),"section");
    assert.equal(await $(".policy").first().inputValue(),"Flow1");
    assert.equal(await $(".scenario").first().inputValue(),"coarse");
    assert.equal(await $("#exchange tbody tr").count(),4);
    await click("#passes");await ready();
    await $("#sensitivity").scrollIntoViewIfNeeded();
    await $("#limit:enabled").waitFor();
    assert.equal(await $("#scoreBars button").count(),10);
    await set("limit",50);
    assert.ok(await $("#nearA").isEnabled());
    const baseCount=await $("#criteria tbody tr").first().locator("td").nth(2).innerText();
    const changed=await $("#criteria tbody tr").first().locator("td").nth(3).innerText();
    assert.equal(baseCount,"433");assert.ok(Number(changed)<433);
    assert.equal(new URL(page.url()).searchParams.get("um"),"50");
    await shot("threshold","#sensitivity","#results + .sectionline");
    await click("#nearA");await ready();
    assert.deepEqual(await $("#counts b").allInnerTexts(),["447","30","144","403"]);
    await click("#standard");assert.equal(await value("limit"),"0");
    await click("#bench");await $("#timingData:visible").waitFor({timeout:40000});
    const timing=await download("timingData"),run=JSON.parse(timing);
    assert.equal(run.plan.rounds,31);
    assert.equal(run.results.Mean.samples.length,31);
    assert.ok(run.results.Flow16.median>run.results.Flow1.median);
    await write("timing-"+lang+".json",timing);
    await measure();assert.deepEqual(errors,[]);
    console.log("OK",width,lang,theme,"controls, traces, exchange, benchmark",audit.maxAbs);
  }finally{await page.close();}
}
async function fallback(browser,kind){
  const page=await browser.newPage();
  try{
    if(kind==="webgl")await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name.startsWith("webgl")?null:get.call(this,name,...args);
      };
    });
    if(kind==="worker")await page.addInitScript(()=>{window.Worker=function(){throw new Error("Worker unavailable")};});
    if(kind==="model")await page.route("**/fr3-probe.mjb",r=>r.abort());
    if(kind==="record")await page.route("**/slices/*.json",r=>r.abort());
    await page.goto(root+"?x=99&y=42&a=unknown&frame=9999&lang=ja&theme=light");
    const error=["model","record"].includes(kind);
    await page.locator('#state[data-state="'+(error?"error":"ready")+'"]').waitFor({timeout:35000});
    assert.equal(await page.inputValue("#x"),"2.64");
    assert.equal(await page.inputValue("#y"),"0.24");
    assert.equal(await page.locator("#play").isEnabled(),kind!=="model");
    if(kind==="webgl")assert.equal(await page.inputValue("#view"),"section");
    if(kind==="model"){
      assert.equal(await page.locator("#runtime tbody tr").count(),4);
      assert.deepEqual(await page.locator(".depth").allInnerTexts(),["0.31 mm","25.98 mm"]);
    }
    console.log("OK",kind,"fallback");
  }finally{await page.close();}
}
(async()=>{
  if(output)await fs.mkdir(output,{recursive:true});
  const browser=await launch();
  try{
    for(const row of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"]])await visit(browser,...row);
    for(const kind of ["worker","webgl","model","record"])await fallback(browser,kind);
    if(output)await fs.writeFile(path.join(output,"checks.json"),JSON.stringify(checks,null,2));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
