// Run against a built site in Chromium or WebKit. See docs/display.md.
const {launch,mobile}=require("./check-browser.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const base=(process.argv[2]||"http://127.0.0.1:8997/")+"robots/balance/";
const output=process.argv[3];

function controls(page,width,lang,theme){
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status());});
  const $=s=>page.locator(s);
  const text=s=>$(s).innerText();
  const set=(id,value)=>$("#"+id).selectOption(String(value));
  const ready=async check=>{
    await $("#play:enabled").waitFor({timeout:50000});
    if(check)await $("#resolution tbody tr").first().waitFor();
    await page.waitForFunction(()=>document.querySelector("#state").dataset.state==="match",null,{timeout:10000})
      .catch(async()=>{throw new Error(await text("#state"));});
    assert.equal(await $(".robot canvas").count(),2);
  };
  const measure=async()=>{
    const metrics=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.documentElement.lang,document.documentElement.dataset.theme]);
    assert.deepEqual(metrics,[width,width,lang,theme]);
  };
  const file=async id=>{
    const [event]=await Promise.all([page.waitForEvent("download"),$("#"+id).click()]);
    assert.equal(await event.failure(),null);
    return fs.readFile(await event.path());
  };
  const png=async(height,name)=>{
    const data=await file("figure");
    assert.equal(data.readUInt32BE(16),1840);
    assert.equal(data.readUInt32BE(20),height);
    assert.ok(data.length>85000);
    if(output)await fs.writeFile(path.join(output,name+"-"+lang+".png"),data);
  };
  const shot=async(name,until)=>{
    if(!output)return;
    const y=await $(until).evaluate(node=>Math.ceil(node.getBoundingClientRect().top+scrollY)-6);
    await page.screenshot({path:path.join(output,name+"-"+lang+".png"),fullPage:true,
      clip:{x:0,y:0,width,height:y}});
  };
  const click=async node=>width===390?node.tap():node.click();
  const advance=async()=>{
    const start=Number(await $("#scrub").inputValue());
    await click($("#play"));
    await page.waitForFunction(ms=>Math.abs(+document.querySelector("#scrub").value-ms)>10,start);
    await click($("#play"));
    assert.notEqual(Number(await $("#scrub").inputValue()),start);
  };
  const display=async()=>{
    const next=lang==="ko"?"ja":"ko";
    const before=await $("#scrub").inputValue();
    const original=await text("h1");
    await set("lab-language",next);await click($("#lab-theme"));
    assert.notEqual(await text("h1"),original);
    assert.equal(await $("#scrub").inputValue(),before);
    await set("lab-language",lang);await click($("#lab-theme"));
    assert.equal(await text("h1"),original);
    assert.equal(await $("#scrub").inputValue(),before);
    await measure();
  };
  return {$,text,set,ready,measure,file,png,shot,click,advance,display,errors};
}
async function balance(browser,width,lang,theme){
  const page=await browser.newPage({viewport:{width,height:1180},...mobile(width===390),acceptDownloads:true});
  const {$,text,set,ready,measure,file,png,shot,click,advance,display,errors}=controls(page,width,lang,theme);
  await page.goto(base+"?lang="+lang+"&theme="+theme);
  await ready(true);await measure();
  assert.equal(await $("#dial [data-case]").count(),128);
  assert.equal(await $("#rails button").count(),32);
  assert.equal(await $("#resolution tbody tr").count(),5);
  assert.equal(await $("#feedback tbody tr").count(),3);
  assert.deepEqual(await $("#twins time").allInnerTexts(),["3.262 s","3.312 s"]);
  assert.deepEqual(await $("#twins .height").allInnerTexts(),["0.498 m","0.767 m"]);
  assert.equal(await $("#scrub").inputValue(),"862");
  await shot("g1-balance","#phase-map");
  await png(1430,"g1-balance-figure");
  const csv=await file("csv"),json=await file("json");
  const {toCSV,validate}=await import("./public/robots/balance/exports.js");
  const meta=JSON.parse(await fs.readFile(path.join(__dirname,"public/robots/balance/protocol.json")));
  const data=JSON.parse(json);
  assert.equal(validate(data,meta.sha256).ms,862);
  assert.ok(csv.toString()===toCSV(data));
  assert.equal(csv.toString().trimEnd().split("\n").length,8003);
  if(output&&lang==="en"){
    await fs.writeFile(path.join(output,"g1-pair.json"),json);
    await fs.writeFile(path.join(output,"g1-traces.csv"),csv);
  }
  if(output)await $("#phase-map").screenshot({path:path.join(output,"g1-phase-"+lang+".png")});
  assert.equal(await $("#route-scrub").inputValue(),"862");
  await $("#route-scrub").focus();
  await page.keyboard.press("End");
  assert.equal(await $("#window").inputValue(),"all");
  assert.deepEqual(await $("#twins time").allInnerTexts(),["7.950 s","8.000 s"]);
  await click($("#route"));
  assert.equal(await $("#route-scrub").inputValue(),await $("#scrub").inputValue());
  assert.notEqual(await $("#route-scrub").inputValue(),"5550");
  await click($("#timing"));await ready(true);
  await advance();
  await click($("#start"));
  assert.deepEqual(await $("#twins time").allInnerTexts(),["2.400 s","2.450 s"]);
  assert.equal(await $(".force:visible").count(),2);
  await $("#scrub").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await $("#scrub").inputValue(),"2");
  await click($("#ghost"));await click($("#geoms"));
  await set("camera","feet");await display();
  await click($("#ghost"));await click($("#geoms"));await click($("#home"));
  await click($("#duration"));await ready(true);
  assert.equal(await $("#mode").inputValue(),"duration");
  await click($("#start"));
  assert.deepEqual(await $(".force").allInnerTexts(),["240 N","120 N"]);
  await click($("#reversal"));await ready(true);
  assert.equal(await $("#phase").inputValue(),"600");
  assert.equal(await $(".verdict[data-fall=true]").count(),1);
  assert.equal(await $(".verdict").last().getAttribute("data-fall"),"true");
  assert.equal(await $("#scrub").inputValue(),"772");
  await click($("#timing"));await ready(true);
  await click($("#focus"));
  assert.equal(await $("#window").inputValue(),"push");
  assert.equal(await $("#scrub").inputValue(),"40");
  assert.equal(await $("#rate").inputValue(),"0.1");
  assert.equal(await $(".force:visible").count(),2);
  await set("estimate","raw");
  assert.match(await text("#forces article:first-child dd:first-of-type >> nth=0"),/N·s/);
  if(output)await page.screenshot({path:path.join(output,"g1-push-"+lang+".png")});
  await set("metric","rightN");
  await set("window","all");
  const dial=$("#dial [data-angle='112.5'][data-j='28']");
  // Test a real point inside the wedge instead of its rectangular bounding box.
  const point=await dial.evaluate(path=>{
    const p=path.getPointAtLength(.11*path.getTotalLength());
    const xy=new DOMPoint(p.x*.96,p.y*.96).matrixTransform(path.getScreenCTM());
    return [xy.x,xy.y];
  });
  if(width===390){
    await dial.scrollIntoViewIfNeeded();
    const pos=await dial.evaluate(path=>{
      const p=path.getPointAtLength(.11*path.getTotalLength());
      const xy=new DOMPoint(p.x*.96,p.y*.96).matrixTransform(path.getScreenCTM());
      return [xy.x,xy.y];
    });
    await page.touchscreen.tap(...pos);
  }else await page.mouse.click(...point);
  await ready(true);
  assert.equal(await $("#direction").inputValue(),"112.5");
  assert.equal(await $("#impulse").inputValue(),"28");
  await $("#dial [aria-pressed=true]").focus();
  await page.keyboard.press("ArrowRight");
  await ready(true);
  assert.equal(await $("#direction").inputValue(),"90");
  await page.keyboard.press("ArrowDown");await ready(true);
  assert.equal(await $("#impulse").inputValue(),"24");
  await click($("#rails .a [data-phase='750']"));await ready(true);
  assert.equal(await $("#phaseA").inputValue(),"750");
  await set("phaseB","0");await ready(true);
  assert.equal(await $("#scrub").getAttribute("max"),"4850");
  await $("#scrub").focus();await page.keyboard.press("End");
  assert.deepEqual(await $("#twins time").allInnerTexts(),["8.000 s","7.250 s"]);
  await page.waitForFunction(()=>new URL(location.href).searchParams.get("ms")==="4850");
  const url=page.url();
  await page.goto(url);await ready(true);await measure();
  assert.equal(await $("#phaseA").inputValue(),"750");
  assert.equal(await $("#metric").inputValue(),"rightN");
  assert.equal(await $("#estimate").inputValue(),"raw");
  assert.deepEqual(await $("#twins time").allInnerTexts(),["8.000 s","7.250 s"]);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("OK",width,lang,"balance, 128 sectors, 32 phases, time, CSV/JSON/PNG and restored pair");
}
async function feedback(browser,width,lang,theme){
  const page=await browser.newPage({viewport:{width,height:1100},...mobile(width===390),acceptDownloads:true});
  const {$,text,set,ready,measure,file,png,shot,click,advance,display,errors}=controls(page,width,lang,theme);
  await page.goto(base+"feedback/?lang="+lang+"&theme="+theme);
  await ready(false);await measure();
  assert.equal(await $("#scrub").inputValue(),"4398");
  assert.equal(await $(".error").first().innerText(),"0.311 m");
  assert.equal(await $("#report tbody tr").count(),4);
  await shot("g1-feedback","#method");
  await png(1450,"g1-feedback-figure");
  const csv=await file("csv");
  const lines=csv.toString().trimEnd().split("\n");
  assert.equal(lines.length,8003);
  assert.ok(lines[2200].startsWith("A,torque,4.398,"));
  assert.ok(lines[4002].startsWith("B,target,0.000,"));
  if(output&&lang==="en")await fs.writeFile(path.join(output,"g1-recordings.csv"),csv);
  await advance();
  await click($("button[data-ms='3662']"));
  assert.equal(await $("#scrub").inputValue(),"3662");
  await click($("#ghost"));
  await set("window","fall");
  await set("metric","pelvisZ");
  await display();
  await click($("#closed"));
  assert.deepEqual(await $(".method").evaluateAll(nodes=>nodes.map(item=>item.value)),["target","policy"]);
  await click($("button[data-ms='8000']"));
  assert.equal(await $("#window").inputValue(),"all");
  assert.equal(await $(".torque").first().innerText(),"—");
  await click($("#reference"));
  await page.waitForFunction(()=>new URL(location.href).searchParams.get("a")==="browser");
  await page.reload();await ready(false);
  assert.equal(await $("#ghost").getAttribute("aria-pressed"),"true");
  assert.equal(await $("#scrub").inputValue(),"8000");
  assert.equal(await text("#clock"),"8.000 s");
  assert.equal(await $(".error").first().innerText(),"0 mm");
  await measure();
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("OK",width,lang,"feedback, four motion streams, event navigation, paired CSV and PNG");
}
async function degraded(browser){
  const open=async(path,pattern,prepare)=>{
    const page=await browser.newPage();
    if(prepare)await page.addInitScript(prepare);
    if(pattern)await page.route(pattern,r=>r.abort());
    await page.goto(base+path+"?a=bad&j=-1&lang=ja");
    await page.locator("#state[data-state=issue]").waitFor({timeout:35000});
    return page;
  };
  const table=await open("","**/g1.mjb.gz");
  assert.equal(await table.locator("#dial [data-case]").count(),128);
  assert.equal(await table.locator("#impulse").inputValue(),"24");
  assert.ok(await table.locator("#csv").isDisabled());
  await table.close();
  const missing=await open("","**/sweep.csv");
  assert.equal(await missing.locator("#dial [data-case]").count(),0);
  await missing.close();
  const graphics=await open("",null,()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.startsWith("webgl")?null:original.call(this,type,...args);
    };
    window.Worker=undefined;
  });
  assert.equal(await graphics.locator("#csv").isEnabled(),true);
  assert.equal(await graphics.locator("#figure").isDisabled(),true);
  await graphics.close();
  const motion=await open("feedback/","**/motion.bin.gz");
  assert.ok(await motion.locator("#play").isDisabled());
  await motion.close();
  console.log("OK invalid links, missing data/model, blocked worker and WebGL");
}

(async()=>{
  if(output)await fs.mkdir(output,{recursive:true});
  const browser=await launch();
  try{
    for(const [width,lang,theme] of [[1440,"en","dark"],[390,"ko","light"],[768,"ja","dark"]]){
      await feedback(browser,width,lang,theme);
      await balance(browser,width,lang,theme);
    }
    await degraded(browser);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
