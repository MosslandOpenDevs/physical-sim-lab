// Exercise actual browser predictions, single-sample changes and local grading.
// Captures are taken from the rendered panels with their current theme.
const {launch,mobile}=require("./check-browser.cjs");
const fs=require("node:fs/promises");
const path=require("node:path");
const assert=require("node:assert/strict");
const root=new URL("lab/wrist/",process.argv[2]||"http://127.0.0.1:8997/").href;
const output=process.argv[3],checks=[];
const data=path.join(__dirname,"public/lab/wrist/data");
const read=async file=>JSON.parse(await fs.readFile(path.join(data,file),"utf8"));

async function visit(browser,width,lang,theme){
  const page=await browser.newPage({viewport:{width,height:1160},...mobile(width===390),acceptDownloads:true});
  const errors=[],transmissions=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("request",r=>{if(!["GET","HEAD"].includes(r.method()))transmissions.push([r.method(),r.url()]);});
  page.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status());});
  const $=s=>page.locator(s);
  const value=k=>$("#"+k).inputValue();
  const set=(k,v)=>$("#"+k).selectOption(String(v));
  const click=async selector=>{
    const node=typeof selector==="string"?$(selector):selector;
    if(width===390)await node.tap();else await node.click();
  };
  const url=()=>new URL(page.url()).searchParams;
  const ready=async(state="ready")=>{
    await $("#play:enabled").waitFor({timeout:45000});
    assert.equal(await $("#state").getAttribute("data-state"),state,await $("#state").innerText());
  };
  const measure=async()=>{
    assert.deepEqual(await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,
      document.documentElement.lang,document.documentElement.dataset.theme]),[width,width,lang,theme]);
  };
  const download=async id=>{
    const [event]=await Promise.all([page.waitForEvent("download"),click("#"+id)]);
    assert.equal(await event.failure(),null);
    return fs.readFile(await event.path());
  };
  const write=async(name,bytes)=>{if(output)await fs.writeFile(path.join(output,name),bytes);};
  const shot=async(name,start,end)=>{
    if(!output)return;
    const y=async node=>await $(node).first().evaluate(el=>Math.round(el.getBoundingClientRect().top+scrollY));
    const top=start?Math.max(0,await y(start)-14):0;
    await page.screenshot({path:path.join(output,"fr3-wrist-"+name+"-"+lang+".png"),
      fullPage:true,clip:{x:0,y:top,width,height:(await y(end))-top-7}});
  };
  const range=async(id,v)=>{
    await $("#"+id).evaluate((n,value)=>{n.value=value;n.dispatchEvent(new Event("input",{bubbles:true}));},v);
  };
  const holds=()=>$(".outcome").evaluateAll(nodes=>nodes.map(el=>el.dataset.held==="true"));
  const savedPair=async(name)=>{
    const {verify}=await import("./verify-fr3-wrist.js");
    const json=await download("json"),csv=await download("csv");
    const saved=JSON.parse(json),audit=await verify(saved,csv);
    assert.ok(audit.maxAbs<1e-5);
    assert.deepEqual(audit.held,await holds());
    checks.push({name,lang,...audit});
    await write(name+"-"+lang+".json",json);await write(name+"-"+lang+".csv",csv);
    return saved;
  };
  try{
    await page.goto(root+"?lang="+lang+"&theme="+theme);
    await ready();await measure();await page.waitForTimeout(350);
    assert.equal(await value("sample"),"23");
    assert.deepEqual(await holds(),[false,true]);
    assert.deepEqual(await $(".depth").allInnerTexts(),["0.32 mm","25.98 mm"]);
    assert.deepEqual(await $("#counts b").allInnerTexts(),["479","21","367","157"]);
    assert.equal(await $(".robot canvas").count(),2);
    assert.equal(await $("#scores button").count(),20);
    assert.equal(await $("#maps canvas").count(),4);
    assert.equal(await $("#ribbon button").count(),13);
    assert.equal(await $(".shiftLine").count(),5);
    await shot("main",null,"#outcomes");
    await shot("signal","#outcomes","#duration");
    await shot("duration","#duration","#repair");
    await shot("restore","#repair","#gridTitle");
    await shot("map","#gridTitle","#leaderboard");
    const png=await download("figure");
    assert.equal(png.readUInt32BE(16),2100);
    assert.equal(png.readUInt32BE(20),1296);
    assert.ok(png.length>85000);
    await write("fr3-wrist-figure-"+lang+".png",png);
    const heading=await $("h1").innerText();
    await set("lab-language",lang==="ko"?"ja":"ko");await click("#lab-theme");
    assert.notEqual(await $("h1").innerText(),heading);
    await set("lab-language",lang);await click("#lab-theme");
    assert.equal(await $("h1").innerText(),heading);
    await measure();
    await click("#restore");await ready();
    assert.equal(url().get("restore"),"23");
    assert.deepEqual(await holds(),[true,true]);
    await click("#restore");await ready();
    assert.deepEqual(await holds(),[false,true]);
    await click($(".shiftLine").nth(3).locator("button").first());await ready();
    assert.equal(url().get("pair"),"1");
    assert.deepEqual(await holds(),[false,true]);
    assert.equal(await $(".policy").last().inputValue(),"Attention");
    await page.reload();await ready();await measure();
    assert.deepEqual(await holds(),[false,true]);
    const pair=await savedPair("wrist-repair");
    assert.deepEqual(pair.entries.map(r=>r.restoredIndex),[-1,23]);
    assert.equal(pair.matched,true);
    assert.deepEqual(pair.entries.map(r=>r.summary.depthMm.toFixed(2)),["0.32","25.98"]);
    assert.deepEqual(pair.entries.map(r=>r.summary.marginMm.toFixed(3)),["-0.886","0.163"]);
    await write("fr3-wrist-pair-"+lang+".png",await download("figure"));
    await click($(".shiftLine .lost:enabled").first());await ready();
    assert.deepEqual(await holds(),[true,false]);
    await click($(".shiftLine .gained:enabled").first());await ready();
    assert.deepEqual(await holds(),[false,true]);
    await set("repairModel","AttentionBurst");await ready();
    await set("repairSeed",17);await ready();
    await click("#largest");await ready();
    const repair=await read("restore.json");
    assert.equal(Number(url().get("restore")),20+Number(repair.strategies["AttentionBurst-17"].choice[Number(url().get("i"))]));
    assert.equal((await download("repairCSV")).toString().trim().split("\n").length,55);
    await click("#opening");await ready();
    await click("#play");
    await page.waitForFunction(()=>{const i=+document.querySelector("#scrub").value;return i>5&&i<1980;});
    await click("#play");await click("#probe");assert.equal(await value("scrub"),"940");
    await click("#decision");assert.equal(await value("sample"),"24");
    await click("#zoom");assert.equal(await $("#scrub").getAttribute("min"),"924");
    await range("sample",19);assert.equal(await value("scrub"),"1035");
    assert.ok(await $("#restore").isDisabled());
    await range("sample",21);assert.ok(await $("#restore").isEnabled());
    await click("#show");assert.equal(await value("scrub"),"1045");
    await click("#insert");assert.equal(await value("scrub"),"1230");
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
      assert.ok(!url().has("camera"));
    }
    await click("#opening");await ready();
    await $("#maps canvas").first().press("ArrowLeft");await ready();
    assert.equal(url().get("i"),"205");
    await click("#onlyA");await ready();assert.deepEqual(await holds(),[true,false]);
    await click("#onlyB");await ready();assert.deepEqual(await holds(),[false,true]);
    await click("#opening");await ready();
    await set("scanMeasure","error");
    await range("durationValue",60);
    await click("#loadDelay");await ready();await measure();
    assert.equal(url().get("s"),"end60");
    assert.equal(url().get("stat"),"error");
    assert.equal(url().get("i"),"206");
    assert.equal(await $("#scores button").count(),10);
    assert.equal(await $(".policy").first().inputValue(),"DenseBurst");
    assert.equal(await $(".policy").last().inputValue(),"AttentionBurst");
    await page.reload();await ready();
    assert.equal(await value("durationValue"),"60");
    assert.equal((await download("scanCSV")).toString().trim().split("\n").length,79);
    await click("#otherDelay");await ready();
    const split=await holds();assert.notEqual(split[0],split[1]);
    await click($("[data-case=full]"));await ready();
    assert.ok(await $("#restore").isDisabled());
    await click($("[data-case=middle]"));await ready();
    await set("tableSeed",37);await ready();
    assert.equal(url().get("seed"),"37");
    await click("#restore");await ready("extra");
    await click("#opening");await ready();
    await $("#file").setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from("{}")});
    await $("#fileState[data-state=error]").waitFor();
    assert.ok(await $("#all").isDisabled());
    await $("#file").setInputFiles(path.join(data,"ridge.json"));
    await $("#one:enabled").waitFor();
    await click("#one");await ready();
    assert.equal(await $(".policy").last().inputValue(),"Local");
    assert.ok(await $("#link").isDisabled());
    assert.ok(!page.url().includes("Local"));
    assert.ok(await $("#mapPending").isVisible());
    if(width===1440)assert.equal((await savedPair("wrist-local")).query,null);
    await click("#all");await $("#progress:visible").waitFor();await click("#cancel");
    assert.ok(await $("#local").isHidden());
    await click("#preview");await $("#progress:visible").waitFor();
    await $("#progress").waitFor({state:"hidden",timeout:90000});
    assert.equal(await $("#localTable tbody tr").count(),14);
    const report=await read("report.json");
    const mine=$("#localTable tr.mine td");
    assert.equal(Number(await mine.nth(3).innerText()),report.layers.tail.Ridge.preview.held);
    const rows=(await download("localCSV")).toString().trim().split("\n");
    assert.deepEqual(rows.slice(1).map(v=>Number(v.split(",")[0])),report.preview);
    await measure();await shot("practice","#practice","#method");
    await click("#discard");await ready();
    assert.ok(await $("#local").isHidden());
    assert.equal(await $(".policy").last().inputValue(),"Ridge");
    assert.deepEqual(transmissions,[]);assert.deepEqual(errors,[]);
    console.log("OK",width,lang,theme,"replacement, weights, duration, maps, traces, 64 local replays");
  }catch(error){
    if(output)await page.screenshot({path:path.join(output,"error-"+lang+".png")});
    console.error(page.url(),errors,await $("#state").innerText().catch(()=>""));
    throw error;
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
    if(kind==="worker")await page.addInitScript(()=>{window.Worker=function(){throw new Error("No worker")};});
    if(kind==="model")await page.route("**/fr3-probe.mjb",r=>r.abort());
    if(kind==="record")await page.route("**/slices/*.json",r=>r.abort());
    await page.goto(root+"?i=99x&a=unknown&frame=9999&restore=3&pair=1&lang=ja&theme=light");
    const error=["model","record"].includes(kind);
    await page.locator('#state[data-state="'+(error?"error":"ready")+'"]').waitFor({timeout:42000});
    assert.equal(await page.inputValue("#sample"),"23");
    assert.equal(await page.locator("#play").isEnabled(),kind!=="model");
    if(kind==="webgl")assert.equal(await page.inputValue("#view"),"section");
    if(kind==="model"){
      assert.equal(await page.locator("#scores tbody tr").count(),5);
      assert.deepEqual(await page.locator(".depth").allInnerTexts(),["0.32 mm","25.98 mm"]);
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
