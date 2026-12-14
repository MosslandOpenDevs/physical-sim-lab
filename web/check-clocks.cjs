// Run with a built site and Playwright. The optional output includes real
// browser captures and one recording per language for independent replay.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {launch,mobile}=require("./check-browser.cjs");
const {verifyInBrowser}=require("./verify-clocks-browser.cjs");
const root=new URL("robots/foothold/clocks/",process.argv[2]||"http://127.0.0.1:8997/").href;
const output=process.argv[3];
const summary=[];
async function exercise(browser,width,lang,theme){
  const page=await browser.newPage({viewport:{width,height:1095},...mobile(width===390),acceptDownloads:true});
  const errors=[],uploads=[];
  page.setDefaultTimeout(45000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400)errors.push([r.url(),r.status()]);});
  page.on("request",r=>{if(!["GET","HEAD"].includes(r.method()))uploads.push(r.method());});
  const $=q=>page.locator(q);
  const value=k=>$("#"+k).inputValue();
  const select=(k,v)=>$("#"+k).selectOption(String(v));
  const text=k=>$("#"+k).innerText();
  const click=async s=>{
    const node=$(s);
    if(width===390)await node.tap();else await node.click();
  };
  const data=k=>new URL(page.url()).searchParams.get(k);
  const ready=async(mismatch=false)=>{
    await $("#stage[data-loaded]").waitFor();
    await $("#play:enabled").waitFor();
    await $('#state[data-state="'+(mismatch?"mismatch":"ready")+'"]').waitFor();
    await $("#compare:not(.pending)").waitFor();
    await $("#ulpChart").waitFor();
  };
  const noOverflow=()=>page.evaluate(()=>{
    if(document.documentElement.scrollWidth>innerWidth+1)throw new Error("Page overflow "+document.documentElement.scrollWidth);
    for(const id of ["matrix","loads","tiles","margins","weightRows","weightCuts","planes","ulpPairs","ulpControls"]){
      const box=document.getElementById(id);
      if(box.scrollWidth>box.clientWidth+3)throw new Error("Overflow in "+id);
    }
  });
  const shot=async(key,start,end)=>{
    if(!output)return;
    const top=selector=>$(selector).evaluate(el=>el.getBoundingClientRect().top+scrollY);
    const y=start?Math.max(0,Math.round(await top(start))-12):0;
    const height=Math.ceil((await top(end))-y-10);
    await page.screenshot({path:path.join(output,"g1-"+key+"-"+lang+".png"),fullPage:true,
      clip:{x:0,y,width,height}});
  };
  const save=async(k,ext)=>{
    const [file]=await Promise.all([page.waitForEvent("download"),click("#"+k)]);
    assert.equal(await file.failure(),null);
    const bytes=await fs.readFile(await file.path());
    if(k==="json"&&data("site")==="1947")k="runtime";
    if(output)await fs.writeFile(path.join(output,"g1-clock-"+k+"-"+lang+"."+ext),bytes);
    return bytes;
  };
  try{
    const {verify}=await import("./verify-clocks.js");
    await page.goto(root+(lang==="en"?"":"?lang="+lang+"&theme="+theme));
    await ready();await noOverflow();
    assert.deepEqual(await page.evaluate(()=>[document.documentElement.lang,document.documentElement.dataset.theme]),[lang,theme]);
    assert.equal(await value("view"),"motion");
    assert.equal(await $(".robot:visible").count(),2);
    const labels=await $(".pointsLabel").allInnerTexts();
    assert.ok(labels[0].endsWith("1")&&labels[1].endsWith("5"));
    assert.equal(await text("changes"),"1,740");
    assert.equal(await text("na"),"828");assert.equal(await text("nb"),"912");
    assert.equal(await $("#tiles button").count(),21);
    assert.equal(await $("#matrix button").count(),42);
    assert.equal(await $("#loads button").count(),336);
    assert.equal(await $("#loads button[aria-pressed=true]").count(),7);
    assert.equal(await $("#margins button").count(),42);
    assert.equal(await $('#margins button[data-value="598"]').getAttribute("data-net"),"-50");
    assert.equal(await $('#margins button[data-value="600"]').getAttribute("data-net"),"84");
    assert.ok(await $("#loads button").evaluateAll(nodes=>new Set(nodes.map(n=>getComputedStyle(n).backgroundColor)).size>3));
    await shot("clocks",null,"#grid");
    await shot("timing","#grid","#weights");
    assert.equal(await $("#weightCuts button").count(),48);
    assert.equal(await $('#weightCuts [data-flip="true"]').count(),1);
    assert.match(await text("bySite"),/B\s+\+0\.0676/);
    assert.match(await text("byTerrain"),/A\s+−0\.1017/);
    await click("#weightFlip");
    assert.equal(data("omitDraw"),"45");
    assert.equal(await text("weightSize"),"121,636");
    assert.match(await text("byTerrain"),/B\s+\+0\.0429/);
    assert.equal(await $('#weightCuts button[aria-pressed="true"]').getAttribute("data-draw"),"45");
    assert.equal(await text("changes"),"1,740");
    await noOverflow();
    await shot("weights","#weights","#exception");
    const weights=(await save("saveWeights","csv")).toString().trimEnd().split("\n");
    assert.equal(weights.length,344);
    assert.ok(weights.find(line=>line.startsWith("6,5,time,600,45,ramp,4,188,2,1,")));
    await click("#weightReplay");await ready();
    assert.equal(await value("site"),"2584");assert.equal(await value("draw"),"45");
    await page.reload();await ready();
    assert.match(await text("byTerrain"),/B\s+\+0\.0429/);
    assert.equal(await value("site"),"2584");
    await click("#weightReset");
    assert.equal(data("omitDraw"),null);
    await click("#intro");await ready();
    await shot("exception","#exception","#precision");
    await shot("precision","#precision","#check");
    await shot("loads","#check","#reproduce");
    const json=JSON.parse(await save("json","json")),csv=await save("csv","csv");
    const result=await verify(json,csv);
    summary.push({width,lang,theme,result});
    assert.deepEqual(result.frames,[2401,2401]);
    assert.deepEqual(result.allFlagsMatched,[true,true]);
    const png=await save("figure","png");
    assert.equal(png.readUInt32BE(16),2048);assert.equal(png.readUInt32BE(20),1512);
    await click("#penultimate");
    assert.equal(await text("changes"),"1,720");
    assert.equal(await value("scrub"),"598");
    assert.equal(await $('.outcome[data-code="0"]').count(),2);
    await click("#majority");assert.equal(await text("changes"),"301");
    assert.equal(await $('#weightCuts [data-flip="true"]').getAttribute("data-draw"),"43");
    await click("#all");assert.equal(await text("changes"),"4,554");
    await click('#tiles button[data-ms="584"]');
    assert.equal(await value("scrub"),"584");assert.equal(await value("rule"),"time");
    await click("#next");assert.equal(await value("scrub"),"584.25");
    await click("#back");assert.equal(await value("scrub"),"584");
    await click("#commands");assert.equal(await value("metric"),"command");
    await click("#quick");
    await $('#quick[data-playing=true]').waitFor();
    await click("#play");
    await $('#quick[data-playing=false]').waitFor();
    await select("span","whole");
    await select("rate","1");
    await click("#history");
    const seek=Number(await value("scrub"));
    assert.ok(seek>215&&seek<325,"Unexpected selected point "+seek);
    await select("span","touch");
    assert.equal(+await $("#scrub").getAttribute("max")-Number(await $("#scrub").getAttribute("min")),40);
    await select("view","contact");assert.equal(await $(".diagram:visible").count(),2);
    await select("view","motion");
    await click("#reverse");await ready();
    assert.equal(await value("site"),"343");
    assert.deepEqual(await $(".outcome").evaluateAll(nodes=>nodes.map(n=>n.dataset.code)),["0","1"]);
    await click("#slip");await ready();
    const travel=(await $(".travel").allInnerTexts()).map(s=>parseFloat(s));
    assert.ok(travel[0]>40&&travel[1]<40);
    await click("#intro");await ready();
    await click('#matrix button[data-a="2"][data-b="1"]');await ready();
    assert.equal(await text("changes"),"2,676");
    await select("terrain","flat");await ready();
    assert.equal(await text("changes"),"0");assert.ok(await $("#viewChange").isDisabled());
    await select("terrain","all");await ready();
    await click("#onlyA");await ready();
    assert.deepEqual(await $(".outcome").evaluateAll(nodes=>nodes.map(n=>n.dataset.code)),["0","1"]);
    await click("#onlyB");await ready();
    assert.deepEqual(await $(".outcome").evaluateAll(nodes=>nodes.map(n=>n.dataset.code)),["1","0"]);
    await click("#lastPair");await ready();
    await click('#margins button[data-value="11"]');
    assert.equal(await text("changes"),"301");
    await click("#goPair");await ready();
    assert.equal((await $('.outcome[data-code="0"]').count()),1);
    await click("#mostMixed");await ready();
    assert.equal(await value("site"),"415");
    assert.match(await text("mixed"),/300 \/ 336/);
    await click('#loads button[data-mode="5"][data-draw="47"]');await ready();
    assert.equal(await value("draw"),"47");
    assert.equal(await value("detailDraw"),"47");
    await click("#original");await ready();
    if(width===1440){
      await click("#verify");await $("#saveCheck:enabled").waitFor({timeout:120000});
      const report=JSON.parse(await save("saveCheck","json"));
      assert.equal(report.site,1879);
      assert.equal(report.checked,336);assert.equal(report.conditions,7056);
      for(const row of report.observations)assert.deepEqual(row.native,row.web);
      assert.equal(report.differences,0);
      await click("#verify");await click("#verify");
      assert.ok(await $("#progress").isHidden());
    }
    assert.match(await text("exceptionStatus"),/38 \/ 1,201/);
    assert.deepEqual((await $("#planes .count").allInnerTexts()).map(s=>s.slice(-1)),["2","4"]);
    await click("#firstDiff");assert.equal(data("auditMs"),"515.5");
    await click("#maxGap");assert.equal(data("auditMs"),"567.5");
    assert.match(await text("separation"),/0\.69496/);
    await select("auditRange","whole");
    await click("#leftAudit");assert.equal(data("auditMs"),"567");
    await click("#rightAudit");assert.equal(data("auditMs"),"567.5");
    await click("#lastDiff");
    const values=()=>$("#ulpPairs .resultCount").allTextContents();
    assert.deepEqual(await values(),["4 → 4","2 → 4"]);
    await click("#plusUlp");assert.deepEqual(await values(),["4 → 4","2 → 2"]);
    assert.equal(data("neighbour"),"1");
    const step=await text("ulpNow");
    await click("#nextUlp");assert.equal(data("probeMs"),"36");
    await click("#prevUlp");assert.equal(await text("ulpNow"),step);
    await click("#flipUlp");
    const changed=await $('#ulpPairs article[data-changed=true]').count();
    assert.ok(changed>0);
    await click("#minusUlp");await click("#lastUlp");
    assert.equal(data("probeMs"),"312");
    await click("#firstUlp");assert.equal(data("probeMs"),"34");
    await $("#ulpChart").click({position:{x:158,y:65}});
    assert.ok(+data("probeMs")>34);
    assert.equal(data("neighbour"),"1");
    if(width===1440){
      const rows=(await save("ulpCsv","csv")).toString().trimEnd().split("\n");
      assert.equal(rows.length,1133);
      assert.equal(rows.filter(s=>s.split(",")[23]==="1").length,206);
    }
    await click("#myEngine");
    const browserCounts=await text("exceptionStatus");
    const localDisagrees=browserCounts.includes("38 / 1,201");
    assert.ok(localDisagrees||browserCounts.includes("0 / 1,201"),browserCounts);
    assert.deepEqual((await $("#planes .count").allInnerTexts()).map(s=>s.slice(-1)),["2",localDisagrees?"4":"2"]);
    await click("#loadCase");await ready(localDisagrees);
    assert.equal(await value("site"),"1947");
    assert.equal(await $("p.warning:visible").count(),localDisagrees?1:0);
    const runtime=await save("auditCsv","csv");
    assert.equal(runtime.toString().trimEnd().split("\n").length,1202);
    const result1947=JSON.parse(await save("json","json"));
    assert.deepEqual((await verifyInBrowser(page,result1947)).allFlagsMatched,[!localDisagrees,true]);
    if(localDisagrees)assert.deepEqual((await verify(result1947)).allFlagsMatched,[false,true]);
    if(output)await fs.writeFile(path.join(output,"g1-clock-opening-"+lang+".json"),JSON.stringify(json));
    await click("#home");
    await $(".robot").first().focus();await page.keyboard.press("ArrowLeft");
    assert.ok(data("camera"));
    await select("lab-language",lang==="ja"?"ko":"ja");await click("#lab-theme");
    const saved=page.url(),params=await page.locator("main select").evaluateAll(nodes=>nodes.map(n=>n.value));
    await noOverflow();
    const restored=await browser.newPage({viewport:{width,height:860},...mobile(width===390)});
    try{
      await restored.goto(saved);
      await restored.locator("#compare:not(.pending)").waitFor();
      assert.equal(await restored.locator("#state").getAttribute("data-state"),localDisagrees?"mismatch":"ready");
      assert.deepEqual(await restored.locator("main select").evaluateAll(nodes=>nodes.map(n=>n.value)),params);
      assert.equal(new URL(restored.url()).searchParams.get("camera"),data("camera"));
      assert.equal(await restored.locator("html").getAttribute("lang"),lang==="ja"?"ko":"ja");
    }finally{await restored.close();}
    assert.deepEqual(errors,[]);
    assert.deepEqual(uploads,[]);
    console.log("OK",width,lang,theme,"charts, controls, 1,201 native frames, 4,802 exported frames, local replay and share");
  }finally{await page.close();}
}
async function fallback(browser,kind){
  const page=await browser.newPage({viewport:{width:375,height:800}});
  try{
    if(kind==="webgl")await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(k,...rest){return /webgl/.test(k)?null:get.call(this,k,...rest);};
    });
    if(kind==="worker")await page.addInitScript(()=>{window.Worker=function(){throw Error("No worker");};});
    if(kind==="model")await page.route("**/tiles-ankle.mjb",r=>r.abort());
    if(kind==="record")await page.route("**/windows.bin.gz",r=>r.abort());
    if(kind==="ulp")await page.route("**/clocks/data/rounding-webkit.json",r=>r.abort());
    if(kind==="trace")await page.route("**/clocks/data/trace.json",r=>r.abort());
    await page.goto(root+"?site=-1&a=1&b=1&value=601&d=82&lang=ko&view=bogus");
    const error=["record","model"].includes(kind);
    await page.locator('#state[data-state="'+(error?"error":"ready")+'"]').waitFor({timeout:50000});
    if(kind!=="record"){
      // Workers can finish before the optional WebGL rig has settled.
      await page.locator("#stage[data-loaded]").waitFor({timeout:50000});
      assert.equal(await page.inputValue("#site"),"1879");
      assert.equal(await page.inputValue("#draw"),"13");
      assert.equal(await page.inputValue("#value"),"600");
      assert.notEqual(await page.inputValue("#a"),await page.inputValue("#b"));
      if(kind==="webgl")assert.equal(await page.inputValue("#view"),"contact");
      if(kind==="model"){
        assert.ok(await page.locator("#play").isDisabled());
        assert.equal(await page.locator("#matrix button").count(),42);
        await page.locator("#majority").click();
        assert.equal(await page.inputValue("#rule"),"votes");
      }
      if(kind==="ulp"){
        await page.waitForFunction(()=>document.querySelector("#ulpMessage").textContent.includes("못했습니다"));
        assert.ok(await page.locator("#ulpReport").isHidden());
        assert.ok(await page.locator("#copyUlp").isDisabled());
        await page.locator("#compare:not(.pending)").waitFor();
      }
      if(kind==="trace")await page.locator("#compare[hidden]").waitFor({state:"attached"});
    }
    if(error)assert.ok(await page.locator("#reload").isVisible());
    console.log("OK",kind,"fallback");
  }finally{await page.close();}
}
(async()=>{
  if(output)await fs.mkdir(output,{recursive:true});
  const browser=await launch();
  try{
    for(const row of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"]])await exercise(browser,...row);
    for(const kind of ["worker","webgl","model","record","trace","ulp"])await fallback(browser,kind);
    if(output)await fs.writeFile(path.join(output,"checks.json"),JSON.stringify(summary,null,2)+"\n");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
