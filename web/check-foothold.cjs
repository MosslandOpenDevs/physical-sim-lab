// Real browser checks for the seven terrains, paired drops and trained networks.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {launch,mobile}=require("./check-browser.cjs");
const {verifyInBrowser}=require("./verify-foothold-browser.cjs");
const root=new URL("robots/foothold/",process.argv[2]||"http://127.0.0.1:8997/").href;
const output=process.argv[3],checks=[];

async function visit(browser,width,lang,theme){
  const page=await browser.newPage({viewport:{width,height:1120},...mobile(width===390),acceptDownloads:true});
  const errors=[],uploads=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",req=>{if(!["GET","HEAD"].includes(req.method()))uploads.push(req.method());});
  page.on("response",r=>{if(r.status()>=400)errors.push([r.status(),r.url()]);});
  const $=s=>page.locator(s);
  const set=(id,v)=>$("#"+id).selectOption(String(v));
  const current=id=>$("#"+id).inputValue();
  const param=name=>new URL(page.url()).searchParams.get(name);
  const click=async s=>{
    const node=typeof s==="string"?$(s):s;
    if(width===390)await node.tap();else await node.click();
  };
  const ready=async()=>{
    await $("#stage[data-loaded=true]").waitFor({timeout:45000});
    await $("#play:enabled").waitFor({timeout:30000});
    assert.equal(await $("#state").getAttribute("data-state"),"ready");
    await $("#shiftStatus[data-state=ready]").waitFor();
  };
  const setTime=n=>$("#scrub").evaluate((el,n)=>{
    el.value=String(n);el.dispatchEvent(new Event("input",{bubbles:true}));
  },n);
  const download=async id=>{
    const [event]=await Promise.all([page.waitForEvent("download"),click("#"+id)]);
    assert.equal(await event.failure(),null);
    return fs.readFile(await event.path());
  };
  const write=async(name,bytes)=>{if(output)await fs.writeFile(path.join(output,"g1-"+name+"-"+lang+"."+bytes[0]),bytes[1]);};
  const shot=async(name,start,end)=>{
    if(!output)return;
    const topOf=selector=>$(selector).evaluate(el=>Math.round(el.getBoundingClientRect().top+scrollY));
    const y=start?Math.max(0,await topOf(start)-15):0;
    const bottom=(await topOf(end))-8;
    await page.screenshot({path:path.join(output,"g1-"+name+"-"+lang+".png"),fullPage:true,
      clip:{x:0,y,width,height:bottom-y}});
  };
  const measure=async()=>{
    assert.deepEqual(await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,
      document.documentElement.lang,document.documentElement.dataset.theme]),[width,width,lang,theme]);
    const positions=await $(".picture").evaluateAll(nodes=>nodes.map(e=>e.getBoundingClientRect().top));
    assert.ok(Math.abs(positions[0]-positions[1])<1);
    const mid=await page.evaluate(()=>{
      const el=id=>document.querySelector(id).getBoundingClientRect();
      const button=el("#quick"),view=el(".picture");
      return button.top+button.height/2-view.top-view.height/2;
    });
    assert.ok(Math.abs(mid)<=1,"Playback button is "+mid+" px off centre");
  };
  const pair=async(name,compareNode)=>{
    const json=await download("json"),csv=await download("csv");
    const saved=JSON.parse(json);
    await write(name,["json",json]);await write(name,["csv",csv]);
    const audit=await verifyInBrowser(page,saved,csv);
    assert.ok(audit.maxAbs<=1e-5);
    if(compareNode){
      const {verify}=await import("./verify-foothold.js");
      const check=await verify(saved,csv);
      assert.deepEqual(check.sites,audit.sites);
    }
    checks.push({name,lang,...audit});
    return saved;
  };
  const counts=async(a,b)=>assert.deepEqual((await $(".supported").allInnerTexts()).map(t=>parseInt(t)),[a,b]);
  try{
    await page.goto(root+(lang==="en"?"":"?lang="+lang+"&theme="+theme));
    await ready();await page.waitForTimeout(200);await measure();
    assert.equal(await $(".robot:visible").count(),2);
    assert.equal(await $("#dots button").count(),48);
    assert.equal(await $("#matrices button").count(),75);
    assert.equal(await $("#performance tr").count(),8);
    assert.equal(await current("scrub"),"510");
    assert.equal(param("d"),"29");
    await counts(3,48);
    assert.deepEqual(await $(".guess").allInnerTexts(),["24.7%","24.7%"]);
    assert.match(await $("#evidence").innerText(),/28 \/ 28/);
    await shot("drops",null,"#scan");
    await shot("coarse","#scan","#alignment");
    await shot("map","#placements","#models");
    const fig=await download("figure");
    assert.equal(fig.readUInt32BE(16),2100);assert.equal(fig.readUInt32BE(20),1420);
    assert.ok(fig.length>90000);
    await write("figure",["png",fig]);
    const landing=await pair("landing",true);
    assert.deepEqual(landing.entries.map(e=>e.nativeFlags),[113,0]);
    const title=await $("h1").innerText();
    await set("lab-language",lang==="ko"?"ja":"ko");await click("#lab-theme");
    assert.notEqual(await $("h1").innerText(),title);
    await set("lab-language",lang);await click("#lab-theme");await ready();
    assert.equal(await $("h1").innerText(),title);await measure();
    await click("#quick");
    await $("#quick[data-playing=true]").waitFor();
    await page.waitForFunction(()=>document.querySelector("#scrub").valueAsNumber<450);
    await click("#quick");await $("#quick[data-playing=false]").waitFor();
    await set("rate",1);await click("#play");
    await page.waitForFunction(()=>document.querySelector("#scrub").value==="600");
    await click("#contact");assert.ok(+await current("scrub")<100);
    await click("#maximum");assert.ok(+await current("scrub")>0);
    await setTime(304);assert.equal(param("ms"),"304");
    await click("#plus");const initial=param("camera");assert.ok(initial);
    await $(".robot").first().press("ArrowLeft");assert.notEqual(param("camera"),initial);
    await click("#home");assert.equal(param("camera"),null);
    await set("view","sensor");assert.equal(await $(".diagram:visible").count(),2);
    await click('[data-pitch="20"]');await ready();
    assert.deepEqual(await $(".guess").allInnerTexts(),["0.3%","83.0%"]);
    await click('[data-pitch="10"]');await ready();
    assert.deepEqual(await $(".guess").allInnerTexts(),["6.0%","95.4%"]);
    assert.match(await $("#evidence").innerText(),/36 \/ 325/);
    await counts(3,48);await shot("fine","#scan","#alignment");
    await click($("#matrices button").nth(54));await ready();
    assert.deepEqual([param("pitch"),param("dx"),param("dy")],["10","20","20"]);
    assert.equal(await $("#matrices button[data-coord=selected]").count(),3);
    assert.equal(await $('#matrices button[aria-pressed=true]').count(),1);
    await shot("offset","#alignment","#mix");
    await click('[data-mix="uniform"]');
    await $("#mixCSV:enabled").waitFor();
    assert.deepEqual(await $("#mixScores b").allInnerTexts(),["0.078684","0.075960","0.077452"]);
    const mixWinner=()=>$("#mixScores div[data-best=true] span").first().innerText();
    await click('[data-mix="far"]');
    assert.equal(await mixWinner(),"40 mm");
    await click("#flip");assert.equal(await mixWinner(),"20 mm");
    assert.equal(param("region"),"terrains");
    await set("mixSeed",37);assert.match(await $("#consistent").innerText(),/34 \/ 48/);
    await measure();await shot("weighting","#mix","#placements");
    const difference=await download("mixCSV");
    assert.equal(difference.toString().trim().split("\n").length,50);
    await write("weighting",["csv",difference]);
    await set("basis",1000);
    assert.equal(await mixWinner(),"10 mm");
    assert.match(await $("#consistent").innerText(),/22 \/ 48/);
    await set("weighting","ramp");await click("#triangle");await $("#triangle").press("ArrowUp");
    assert.ok(+param("center")>22&&+param("center")<77);
    await $("#outer").press("End");assert.equal(param("outer"),"100");assert.equal(param("center"),"0");
    await set("mixSeed",1731);await set("basis",2000);await set("weighting","sites");
    await click('[data-mix="near"]');
    assert.match(await $("#consistent").innerText(),/41 \/ 48/);
    await click("#decisive");await ready();
    assert.match(await $("#omitted").innerText(),/Δ -0\./);
    assert.equal(await $("#jackknife").getAttribute("aria-valuenow"),param("d"));
    await shot("mixture","#mix","#placements");
    await $("#jackknife").press("End");await ready();assert.equal(param("d"),"47");
    await click("#jackknife");await ready();
    assert.ok(+param("d")>8&&+param("d")<26);
    const raw=await download("shiftJSON"),scan=JSON.parse(raw);
    await write("scans",["json",raw]);
    const {verify}=await import("./verify-foothold.js");
    const proof=await verify(scan);assert.deepEqual(proof.shift,[20,20]);
    checks.push({name:"scans",lang,...proof});
    await set("shiftSeed",17);await ready();
    assert.equal(await current("modelSeed"),"17");
    await click("#maxShift");await ready();
    const href=page.url(),values=await $(".shifted").allInnerTexts();
    await page.reload();await ready();
    assert.equal(page.url(),href);assert.deepEqual(await $(".shifted").allInnerTexts(),values);
    await $("#mix").scrollIntoViewIfNeeded();await $("#mixCSV:enabled").waitFor();
    assert.equal(await current("mixSeed"),"17");assert.equal(param("outer"),"0");assert.equal(param("center"),"0");
    await click("#shiftError");await ready();assert.equal(param("a"),param("b"));
    await click("#aligned");await ready();assert.equal(param("dx"),"0");
    assert.deepEqual(await $(".original").allInnerTexts(),await $(".shifted").allInnerTexts());
    await click("#example");await ready();
    assert.notEqual(param("a"),param("b"));
    await click("#reset");await ready();
    await click("#split");await ready();assert.notEqual(param("d"),"29");
    await click($("#dots button").nth(18));await ready();assert.equal(param("d"),"18");
    await click("#mapA");await set("site",489);await $("#leftMap").press("ArrowRight");await ready();
    assert.equal(param("a"),"490");
    await click("#mapB");await click("#best");await ready();
    assert.equal((await $(".supported").last().innerText()).split(" ")[0],"48");
    await click("#worst");await ready();
    await set("mapYaw",60);await ready();assert.equal(await current("yaw"),"60");
    for(const g of ["flat","rail","edge","gap","ramp","tiles","island"]){
      await set("terrain",g);await ready();
      assert.equal(await current("mapTerrain"),g);
    }
    await set("dt",1000);await set("controller",0);await ready();
    await setTime(405);assert.equal(param("ms"),"405");
    await set("mode","upright");await ready();assert.equal(await $("#controllerLabel").isHidden(),true);
    await click("#torque");await ready();await counts(0,39);await measure();
    await shot("torque",null,"#scan");
    await click("#different");await ready();await counts(25,37);
    await click("#reset");await set("scale","all");
    await click($("#performance button").last());await ready();
    assert.equal(param("method"),"Pitch10");
    const rows=(await download("metricsCSV")).toString().trim().split("\n");
    assert.equal(rows.length,1+8*2*18);
    await shot("scores","#models","#audit");
    await click("#showError");await ready();
    await click("#impact");await ready();
    assert.equal(param("a"),"1740");assert.equal(param("d"),"17");
    assert.equal(await current("scrub"),"592");assert.equal(await current("metric"),"normal");
    assert.ok(parseFloat(await $(".force").first().innerText())>193000);
    await shot("impact",null,"#scan");
    await click("#inspect");await ready();await counts(48,48);
    assert.equal(await current("view"),"contact");assert.equal(param("a"),"1585");
    assert.equal(await current("metric"),"support");
    await shot("contact",null,"#scan");
    const contacts=await pair("detail",false);
    assert.deepEqual(contacts.entries.map(e=>e.trace.length),[301,601]);
    await click("#auditRun");await click("#auditStop");
    assert.equal(await $("#auditState").getAttribute("data-state"),"cancelled");
    await click("#auditRun");await $("#auditState[data-state=match]").waitFor({timeout:90000});
    await measure();await shot("audit","#audit","#repeat");
    const full=await download("auditJSON"),report=JSON.parse(full);
    await write("audit",["json",full]);
    assert.equal(report.site,1585);assert.equal(report.details.length,384);
    assert.equal(report.totals.frames,173184);assert.equal(report.totals.flagChanges,0);
    assert.equal(report.totals.nativeHeld,252);
    await click("#auditShow");await ready();
    assert.equal(param("d"),String(report.totals.worst.triangleM2.draw));
    await click("#reset");await ready();
    assert.ok(await $("#auditResult").isHidden());
    assert.equal(await $("#auditJSON").isDisabled(),true);
    assert.deepEqual(uploads,[]);assert.deepEqual(errors,[]);
    console.log("OK",width,lang,theme,"paired recordings, seven terrains, scans, shifts, scores and 384 drops",
      "max area delta",report.totals.maxAbs.triangleM2*1e6,"mm²");
  }catch(error){
    if(output)await page.screenshot({path:path.join(output,"error-"+lang+".png")}).catch(()=>{});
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
    if(kind==="worker")await page.addInitScript(()=>{window.Worker=function(){throw Error("No worker");};});
    if(kind==="model")await page.route("**/island-ankle.mjb",r=>r.abort());
    if(kind==="record")await page.route("**/report.json",r=>r.abort());
    if(kind==="offset")await page.route("**/registration.json",r=>r.abort());
    if(kind==="sensitivity")await page.route("**/registration.bin",r=>r.abort());
    if(kind==="audit")await page.route("**/records/*.bin",r=>r.abort());
    await page.goto(root+"?a= -3&mode=any&b=NaN&pitch=1&d=888&k=-1&dx=1&camera=0,0,-1&lang=ko&theme=light");
    const error=["model","record"].includes(kind);
    await page.locator('#state[data-state="'+(error?"error":"ready")+'"]').waitFor({timeout:50000});
    if(kind!=="record"){
      await page.waitForSelector("#stage[data-loaded=true]");
      assert.equal(new URL(page.url()).searchParams.get("a"),"489");
      assert.equal(await page.locator("#play").isEnabled(),kind!=="model");
      assert.equal(await page.locator("#dots button").count(),48);
      if(kind==="webgl")assert.equal(await page.inputValue("#view"),"contact");
      if(kind==="model")assert.equal(await page.inputValue("#view"),"sensor");
      if(kind==="offset")assert.equal(await page.locator("#shiftStatus").getAttribute("data-state"),"error");
      if(kind==="sensitivity"){
        await page.click('[data-mix="near"]');await page.waitForSelector("#mixInfo[data-state=error]");
        await page.unroute("**/registration.bin");
        await page.click('[data-mix="exact"]');await page.waitForSelector("#mixCSV:enabled");
      }
      if(["audit","worker"].includes(kind)){
        await page.click("#auditRun");
        await page.waitForSelector("#auditState[data-state=error]");
        assert.equal(await page.locator("#auditJSON").isDisabled(),true);
      }
    }
    if(error)assert.ok(await page.locator("#reload").isVisible());
    console.log("OK",kind,"fallback");
  }finally{await page.close();}
}
(async()=>{
  if(output)await fs.mkdir(output,{recursive:true});
  const browser=await launch();
  try{
    for(const row of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"]])await visit(browser,...row);
    for(const kind of ["worker","webgl","model","record","offset","audit","sensitivity"])await fallback(browser,kind);
    if(output)await fs.writeFile(path.join(output,"checks.json"),JSON.stringify(checks,null,2)+"\n");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
