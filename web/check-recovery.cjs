const {chromium}=require("playwright");
const fs=require("node:fs/promises");
const assert=require("node:assert/strict");
const root=process.argv[2]||"http://127.0.0.1:8997/";
const output=process.argv[3];
const errors=[];
async function check(browser,width,lang,theme){
  const page=await browser.newPage({viewport:{width,height:width===1440?1070:880},isMobile:width<500,hasTouch:width<500});
  const find=css=>page.locator(css);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,180));});
  const ready=async()=>find("#play:enabled").waitFor({timeout:18000});
  const capture=async(name,options={fullPage:true})=>{if(output)await page.screenshot({path:output+"/"+name+".png",...options});};
  await page.goto(root+"robots/recovery/?lang="+lang+"&theme="+theme);
  await ready();
  assert.equal(await find(".viewport canvas").count(),2);
  assert.equal(await find(".track canvas").count(),8);
  assert.equal(await find("#clock").innerText(),"1.800 s");
  assert.equal(await find("#grid button").count(),width<1050?132:780);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await capture("go2-"+lang);
  if(width===1440){
    const left=await find(".viewport").first().boundingBox();
    const right=await find(".viewport").last().boundingBox();
    await capture("go2-pair",{clip:{...left,width:right.x+right.width-left.x}});
    await capture("go2-card",{clip:left});
    const download=page.waitForEvent("download");
    await find("#trace").click();
    const file=await download;
    const rows=(await fs.readFile(await file.path(),"utf8")).trim().split("\n");
    assert.equal(rows.length,3003);
    assert.equal(rows[1+900].split(",").slice(6).join(","),"1,1,1,1,0");
    assert.equal(rows[1502+900].split(",").at(-1),"1");
    await find("#collision").click();
    assert.equal(await find("#collision").getAttribute("aria-pressed"),"true");
    await find("#front").click();
    await find("#link").click();
    await page.reload();
    await ready();
    assert.equal(await find("#collision").getAttribute("aria-pressed"),"true");
    assert.equal(new URL(page.url()).searchParams.get("front"),"1");
    await find("#collision").click();
    await find("#orbit").click();
  }
  await find("#baseline").click();await ready();
  assert.equal(await find("#clock").innerText(),"0.166 s");
  assert.match(await find(".verdict").first().innerText(),/0.330/);
  assert.match(await find(".verdict").last().innerText(),/0.310/);
  await find("#reverse").click();await ready();
  assert.match(await find("#difference").innerText(),/38 ms/);
  await find(".settle").first().click();
  assert.equal(await find("#clock").innerText(),"0.610 s");
  await find(".first").last().click();
  assert.equal(await find("#clock").innerText(),"0.124 s");
  await find("#grid .cell[aria-pressed=true]").press("ArrowLeft");await ready();
  assert.equal(await find("#roll").inputValue(),"27");
  await find("#height").selectOption("80");await ready();
  await find("#play").click();await page.waitForTimeout(350);
  await find("#play").click();
  assert.notEqual(await find("#clock").innerText(),"0.124 s");
  await find("#tip").click();await ready();
  await find(".settle").last().click();
  assert.equal(await find("#clock").innerText(),"1.606 s");
  await find("#link").click();await page.reload();await ready();
  assert.equal(await find("#clock").innerText(),"1.606 s");
  await page.close();
  console.log(width,lang,theme,"OK");
}
(async()=>{
  if(output)await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--enable-unsafe-swiftshader"]});
  try{
    await check(browser,1440,"en","dark");
    await check(browser,390,"ko","light");
    await check(browser,768,"ja","dark");
    assert.deepEqual(errors,[]);
  }finally{if(errors.length)console.error(errors);await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
