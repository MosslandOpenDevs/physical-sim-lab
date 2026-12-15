// Optional browser audit. Use the same Playwright and axe-core setup as check-accessibility.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {launch,mobile} = require("./check-browser.cjs");
const axe = require("axe-core");

const base = new URL(process.argv[2] || "http://127.0.0.1:9240/");
const out = process.argv[3];
const widths = process.argv.length > 4 ? process.argv.slice(4).map(Number) : [320,390,768,1440];
const engines = process.env.LAB_BROWSER || "chromium";
const states = [], errors = [];
const wait = page => page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
const address = (page,id) => page.locator(id).evaluate(el=>el.href);
const query = page => new URL(page.url()).searchParams;
function watch(p) {
  p.on("pageerror",err=>errors.push(err.message));
  p.on("response",r=>{if(r.status()>=400)errors.push([r.status(),r.url()]);});
}
async function setup(browser, width) {
  const p=await browser.newPage({viewport:{width,height:950},...mobile(width<800)});
  p.setDefaultTimeout(25000);
  watch(p);
  await p.addInitScript(()=>{
    Object.defineProperty(window,"localStorage",{get(){throw new Error("No storage");}});
    Object.defineProperty(navigator,"clipboard",{value:undefined});
  });
  return p;
}
async function ready(p) {
  await p.waitForSelector("#entries details",{state:"attached"});
  await p.waitForSelector("#compare:visible");
  await p.waitForSelector("#viewport canvas:visible");
  const bounds=await p.locator("#viewport canvas").boundingBox();
  assert.ok(bounds.width>250 && bounds.height>160,"G1 stage must have room to see the model");
  assert.equal(await p.locator("#problem").isVisible(),false);
}
async function inspect(p,experiment,width) {
  await wait(p);
  const result=await p.evaluate(async()=>{
    const target=document.documentElement;
    const {violations}=await window.axe.run(document,{
      runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]},resultTypes:["violations"]
    });
    return {lang:target.lang,theme:target.dataset.theme,overflow:target.scrollWidth-innerWidth,
      violations:violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>[n.target,n.failureSummary])]),
      metrics:[...document.querySelectorAll("#metrics strong")].map(el=>el.innerText)};
  });
  states.push({experiment,width,...result});
  if(result.violations.length || result.overflow>0) console.log("Review",experiment,width,JSON.stringify(result));
  const url=new URL(await address(p,"#replay"));
  assert.equal(url.searchParams.get("lang"),result.lang);
  assert.equal(url.searchParams.get("theme"),result.theme);
}
async function matrix(browser, width) {
  const p=await setup(browser,width);
  try {
    await p.goto(new URL("research/?case=g1&ms=4500",base).href);
    await ready(p);
    assert.equal(await p.locator(".entry").count(),15);
    assert.equal(await p.locator("#proposals details").count(),4);
    await p.addScriptTag({content:axe.source});
    for(const lang of ["en","ko","ja"]){
      await p.selectOption("#lab-language",lang);
      assert.equal(await p.getAttribute("html","lang"),lang);
      assert.match(await address(p,"#report"),new RegExp("README"+(lang==="en"?"":"[.]"+lang)+"[.]md$"));
      for(const theme of ["dark","light"]){
        if(await p.getAttribute("html","data-theme")!==theme)await p.click("#lab-theme");
        await p.locator(".entry summary").first().evaluate(e=>e.parentElement.open=true);
        await p.locator("#proposals details").last().evaluate(e=>e.open=true);
        for (const id of ["g1","go2","fr3"]) {
          await p.click('[data-case="'+id+'"]');
          if(id!=="g1")await p.locator("#still").evaluate(el=>el.decode());
          await inspect(p,id,width);
        }
      }
    }
    console.log("Checked",width,"px");
  } finally {await p.close();}
}
async function actions(browser) {
  const p=await setup(browser,390);
  try {
    await p.goto(new URL("research/?case=g1&ms=4500&theme=light&lang=ko",base).href);
    await ready(p);
    assert.equal(await p.innerText("#valueB"),"+3.77 mm");
    await p.click("#rotateR");await p.click("#home");
    await p.click("#next");
    assert.equal(await p.innerText("#valueB"),"−0.13 mm");
    assert.equal(query(p).get("ms"),"4502");
    await p.click("#copy");
    assert.equal(await p.inputValue("#link"),p.url());
    await p.reload();await ready(p);
    assert.equal(await p.innerText("#valueA"),"4.502 s");
    assert.equal(await p.innerText("#tag"),"낙상 판정");
    for (const [id,time,level] of [["slick","4250","−2.69 mm"],["fast","4314","−2.84 mm"],["reference","4502","−0.13 mm"]]){
      await p.click('[data-option="'+id+'"]');await p.click("#next");
      assert.equal(await p.innerText("#valueB"),level);
      const u=new URL(await address(p,"#replay"));
      assert.equal(u.searchParams.get("ms"),time);
      assert.equal(u.searchParams.get("course"),id);
    }
    await p.click('[data-option="slick"]');
    await p.click("#highlight");
    await p.waitForFunction(()=>document.querySelector("#next").disabled);
    assert.equal(query(p).get("ms"),"4250");
    await p.click('[data-case="go2"]');
    for (const [n,a,b] of [[500,413,405],[700,696,696],[2600,752,754]]){
      await p.click('[data-option="'+n+'"]');
      assert.equal(await p.innerText("#valueA"),a+" / 780");
      assert.equal(await p.innerText("#valueB"),b+" / 780");
      assert.equal(new URL(await address(p,"#replay")).searchParams.get("deadline"),String(n));
    }
    await p.click('[data-case="fr3"]');
    await p.click("#back");
    for(let i=0;i<8;i++){
      if(i>0)await p.click("#next");
      await p.locator("#still").evaluate(el=>el.decode());
      const url=new URL(await address(p,"#replay"));
      assert.equal(+url.searchParams.get("frame"),i?3998000+250*i:3240000);
      assert.equal(+url.searchParams.get("phase"),250*i);
      assert.equal(new URL(await address(p,"#source")).hash,"#L"+(2+Number(url.searchParams.get("frame"))/250));
      assert.equal(query(p).get("phase"),String(250*i));
    }
    await p.selectOption("#model","G1");
    assert.equal(await p.locator(".entry:visible").count(),8);
    await p.selectOption("#kind","explore");
    assert.equal(await p.locator(".entry:visible").count(),5);
    await p.locator(".entry:visible summary").first().click();
    await p.selectOption("#lab-language","ja");
    assert.equal(await p.locator(".entry[open]:visible").count(),1);
    assert.match(await p.locator(".entry[open]:visible .result").innerText(),/[ぁ-ヿ]/);
    const zipURL=await address(p,"#zip");
    const response=await p.request.get(zipURL);
    assert.equal(response.status(),200);
    const zip=await response.body();
    const hash=createHash("sha256").update(zip).digest("hex");
    assert.equal(hash,await p.textContent("#digest"));
    let outgoing=0;
    p.on("request",()=>outgoing++);
    for(const correct of [true,false]){
      if(!correct)zip[119]^=1;
      await p.setInputFiles("#file",{name:"evidence.zip",mimeType:"application/zip",buffer:zip});
      await p.waitForFunction(text=>document.querySelector("#checked").textContent===text,
        correct?"公開版と一致しました":"一致しません。版を確認してください。");
    }
    assert.equal(outgoing,0,"Checking a ZIP should stay offline");
    console.log("Interactions and local hash comparison passed");
  } finally {await p.close();}
}
async function fallback(browser) {
  const p=await setup(browser,320);
  try {
    await p.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(id,...args){return id==="webgl2"?null:get.call(this,id,...args);};
    });
    await p.goto(new URL("research/?lang=ko#note-13-feedback",base).href);
    await p.waitForSelector("#note-13-feedback[open]");
    await p.waitForFunction(()=>document.querySelector("#caption").textContent.includes("3D"));
    await p.click("#next");
    assert.equal(await p.innerText("#meter strong"),"499.87 mm");
    await p.click('[data-case="go2"]');
    assert.equal(await p.innerText("#valueB"),"405 / 780");
  } finally {await p.close();}
}
(async()=>{
  const browser=await launch();
  const version=browser.version();
  try {
    for(const width of widths)await matrix(browser,width);
    await actions(browser);
    await fallback(browser);
    assert.equal(states.length,widths.length*18);
    assert.equal(states.filter(x=>x.violations.length||x.overflow>0).length,0);
    assert.deepEqual(errors,[]);
  } finally {
    if(out){
      await fs.mkdir(out,{recursive:true});
      await fs.writeFile(path.join(out,"research-"+engines+".json"),
        JSON.stringify({browser:engines,version,axe:axe.version,states,errors},null,2)+"\n");
    }
    await browser.close();
  }
})().catch(err=>{console.error(err);process.exitCode=1});
